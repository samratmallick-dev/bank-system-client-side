import axios, {
  AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";

import { ApiClientError } from "@/lib/errors";
import { AUTH_EVENTS, tokenStore } from "@/lib/tokenStore";
import type { ApiEnvelope } from "@/types/api";
import type { AuthResponse } from "@/types/auth";

interface RequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _isRefreshRequest?: boolean;
  _sentAccessToken?: string | null;
  _rateRetry?: boolean;
}

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || "http://localhost:4000/api/v1";

export const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  timeout: 15_000,
  validateStatus: (status) => status >= 200 && status < 300,
});

function emitSessionEnded(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(AUTH_EVENTS.sessionEnded));
}

function emitTokenChanged(token: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<string>(AUTH_EVENTS.tokenChanged, { detail: token }),
  );
}

api.interceptors.request.use((config) => {
  const request = config as RequestConfig;
  const token = tokenStore.get();

  if (token && !request._isRefreshRequest) {
    request.headers.set("Authorization", `Bearer ${token}`);
    request._sentAccessToken = token;
  } else {
    request.headers.delete("Authorization");
    request._sentAccessToken = null;
  }

  return request;
});

function parseRetryAfter(value: unknown): number | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;

  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds);

  const until = new Date(value).getTime();
  if (Number.isNaN(until)) return undefined;

  return Math.max(0, Math.ceil((until - Date.now()) / 1000));
}

function normalizeError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) return error;

  if (error instanceof AxiosError) {
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      return new ApiClientError({
        message: "The request timed out. Please try again.",
        status: 0,
        code: "TIMEOUT",
      });
    }

    if (!error.response) {
      return new ApiClientError({
        message:
          "Unable to reach the bank. Check your connection and try again.",
        status: 0,
        code: "NETWORK_ERROR",
      });
    }

    const envelope = error.response.data as ApiEnvelope<unknown> | undefined;

    return new ApiClientError({
      message: envelope?.message || error.message || "Request failed.",
      status: error.response.status,
      code: envelope?.code || `HTTP_${error.response.status}`,
      fieldErrors: envelope?.errors,
      requestId: envelope?.requestId,
      retryAfterSeconds: parseRetryAfter(
        error.response.headers?.["retry-after"],
      ),
    });
  }

  return new ApiClientError({
    message: "Something went wrong. Please try again.",
    status: 0,
    code: "UNKNOWN_ERROR",
  });
}

const REFRESH_PATH = "/auth/refresh";
const PUBLIC_AUTH_PATHS = ["/auth/login", "/auth/register"];

function isPublicAuthPath(url?: string): boolean {
  if (!url) return false;
  return PUBLIC_AUTH_PATHS.some((path) => url.includes(path));
}

function isRefreshPath(url?: string): boolean {
  if (!url) return false;
  return url.split("?")[0].endsWith(REFRESH_PATH);
}

const TERMINAL_REFRESH_CODES = new Set([
  "MISSING_REFRESH_TOKEN",
  "INVALID_REFRESH_TOKEN",
  "REFRESH_TOKEN_INVALID",
  "REFRESH_TOKEN_EXPIRED",
  "REFRESH_TOKEN_REVOKED",
  "SESSION_EXPIRED",
  "SESSION_REVOKED",
  "TOKEN_REUSE_DETECTED",
  "REFRESH_TOKEN_REUSE",
  "INVALID_TOKEN",
  "UNAUTHENTICATED",
]);

const NON_TERMINAL_REFRESH_CODES = new Set([
  "REFRESH_RACE",
  "REFRESH_RETRY_EXHAUSTED",
  "INVALID_REFRESH_RESPONSE",
  "NETWORK_ERROR",
  "TIMEOUT",
]);

function isTerminalRefreshError(error: ApiClientError): boolean {
  if (NON_TERMINAL_REFRESH_CODES.has(error.code)) return false;
  return TERMINAL_REFRESH_CODES.has(error.code) || error.status === 401;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

let refreshInFlight: Promise<string> | null = null;

function performRefresh(): Promise<string> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const maxAttempts = 3;
    let lastRace: ApiClientError | undefined;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const response = await api.post<ApiEnvelope<AuthResponse>>(
          REFRESH_PATH,
          {},
          { _isRefreshRequest: true } as RequestConfig,
        );

        const token = response.data.data?.accessToken;
        if (!token) {
          throw new ApiClientError({
            message: "Refresh response did not include an access token.",
            status: 502,
            code: "INVALID_REFRESH_RESPONSE",
          });
        }

        tokenStore.set(token);
        emitTokenChanged(token);
        return token;
      } catch (refreshError) {
        const normalized = normalizeError(refreshError);

        if (normalized.code === "REFRESH_RACE" && attempt < maxAttempts - 1) {
          lastRace = normalized;
          await delay(200 * (attempt + 1));
          continue;
        }

        if (isTerminalRefreshError(normalized)) {
          tokenStore.clear();
          emitSessionEnded();
        }

        throw normalized;
      }
    }

    throw (
      lastRace ??
      new ApiClientError({
        message:
          "Refresh token rotation is temporarily unavailable. Please try again.",
        status: 503,
        code: "REFRESH_RETRY_EXHAUSTED",
      })
    );
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

api.interceptors.response.use(
  (response) => response,

  async (error: unknown) => {
    const normalized = normalizeError(error);
    const config = (error as AxiosError)?.config as RequestConfig | undefined;

    if (
      normalized.status === 429 &&
      config &&
      !config._rateRetry &&
      normalized.retryAfterSeconds !== undefined &&
      normalized.retryAfterSeconds > 0 &&
      normalized.retryAfterSeconds <= 5
    ) {
      config._rateRetry = true;
      await delay(normalized.retryAfterSeconds * 1000);
      return api.request(config);
    }

    const currentToken = tokenStore.get();
    const tokenChangedExternally =
      !!currentToken && !!config && currentToken !== config._sentAccessToken;

    const shouldRetryWithExistingToken =
      tokenChangedExternally &&
      !!config &&
      !config._retry &&
      !config._isRefreshRequest;

    const shouldRefresh =
      normalized.status === 401 &&
      !!config &&
      !config._retry &&
      !config._isRefreshRequest &&
      !isRefreshPath(config.url) &&
      !isPublicAuthPath(config.url);

    if (!config || (!shouldRetryWithExistingToken && !shouldRefresh)) {
      return Promise.reject(normalized);
    }

    try {
      const token = shouldRetryWithExistingToken
        ? currentToken
        : await performRefresh();

      config._retry = true;
      config.headers.set("Authorization", `Bearer ${token}`);
      return api.request(config);
    } catch (refreshError) {
      return Promise.reject(
        refreshError instanceof ApiClientError
          ? refreshError
          : normalizeError(refreshError),
      );
    }
  },
);

export function refreshAccessToken(): Promise<string> {
  return performRefresh();
}

export async function requestData<T>(
  promise: Promise<{ data: ApiEnvelope<T> }>,
): Promise<T> {
  const response = await promise;

  if (response.data.data === undefined) {
    throw new ApiClientError({
      message: response.data.message || "Request failed.",
      status: response.data.statusCode,
      code: response.data.code || "NO_DATA",
    });
  }

  return response.data.data;
}
