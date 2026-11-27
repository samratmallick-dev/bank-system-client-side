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
}

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || "http://localhost:4000/api/v1";

export const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  timeout: 15_000,
  // Do not pin Content-Type here: axios sets application/json for object bodies
  // and multipart/form-data (with boundary) for FormData file uploads.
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
  } else {
    request.headers.delete("Authorization");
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
        message: "Unable to reach the bank. Check your connection and try again.",
        status: 0,
        code: "NETWORK_ERROR",
      });
    }

    const envelope = error.response.data as ApiEnvelope<unknown> | undefined;
    const status = error.response.status;
    const retryHeader = error.response.headers?.["retry-after"];
    const retrySeconds = parseRetryAfter(retryHeader);
    return new ApiClientError({
      message: envelope?.message || error.message || "Request failed.",
      status,
      code: envelope?.code || `HTTP_${status}`,
      fieldErrors: envelope?.errors,
      requestId: envelope?.requestId,
      retryAfterSeconds: retrySeconds,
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

function isPublicAuthPath(url: string | undefined): boolean {
  if (!url) return false;
  return PUBLIC_AUTH_PATHS.some((path) => url.includes(path));
}

let refreshInFlight: Promise<string> | null = null;

function performRefresh(): Promise<string> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await api.post<ApiEnvelope<AuthResponse>>(
          REFRESH_PATH,
          {},
          { _isRefreshRequest: true } as RequestConfig,
        );
        const token = response.data.data?.accessToken;
        if (!token) throw new Error("Refresh response did not include a token");
        tokenStore.set(token);
        emitTokenChanged(token);
        return token;
      } catch (refreshError) {
        const normalized = normalizeError(refreshError);
        if (normalized.code === "REFRESH_RACE" && attempt === 0) continue;
        tokenStore.clear();
        emitSessionEnded();
        throw normalized;
      }
    }
    throw new ApiClientError({
      message: "Your session has expired. Please sign in again.",
      status: 401,
      code: "SESSION_EXPIRED",
    });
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

    const shouldRefresh =
      normalized.status === 401 &&
      !!config &&
      !config._retry &&
      !config._isRefreshRequest &&
      !config.url?.includes(REFRESH_PATH) &&
      !isPublicAuthPath(config.url);

    if (shouldRefresh && config) {
      try {
        const token = await performRefresh();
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
    }

    return Promise.reject(normalized);
  },
);

/**
 * Shared single-flight refresh. Session restore, socket re-auth and the Axios
 * interceptor all use it so two mounts can never rotate the cookie twice.
 */
export function refreshAccessToken(): Promise<string> {
  return performRefresh();
}

export async function requestData<T>(promise: Promise<{ data: ApiEnvelope<T> }>): Promise<T> {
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
