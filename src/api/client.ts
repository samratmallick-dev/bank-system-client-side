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
  _startedAt?: number;
  _sentAccessToken?: string | null;
  _rateRetry?: boolean;
}

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || "http://localhost:4000/api/v1";

// Access token: memory only, sent as a Bearer header. Refresh token: httpOnly
// cookie (withCredentials) that JavaScript never sees.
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

  request._startedAt = Date.now();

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

/* ------------------------------------------------------------------ */
/* Cross-tab coordination                                              */
/*                                                                     */
/* All tabs share one cookie jar, hence one rotating refresh token.    */
/* Refreshes must therefore run one at a time across tabs: a Web Lock  */
/* serialises them, and a BroadcastChannel tells waiting tabs that     */
/* somebody already refreshed so they can skip their own call.         */
/* ------------------------------------------------------------------ */

type AuthChannelMessage =
  | { type: "token"; token: string; at: number }
  | { type: "token-request" }
  | { type: "token-reply"; token: string }
  | { type: "logout" };

const REFRESH_LOCK = "bank-auth-refresh";

const channel: BroadcastChannel | null =
  typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("bank-auth")
    : null;

let lastRefreshAt = 0;

function adoptToken(token: string): void {
  tokenStore.set(token);
  emitTokenChanged(token);
}

channel?.addEventListener("message", (event: MessageEvent<AuthChannelMessage>) => {
  const message = event.data;

  switch (message?.type) {
    case "token":
      // Another tab refreshed: take its token instead of rotating again.
      lastRefreshAt = Math.max(lastRefreshAt, message.at);
      adoptToken(message.token);
      break;
    case "token-request": {
      const token = tokenStore.get();
      if (token) {
        channel?.postMessage({ type: "token-reply", token } satisfies AuthChannelMessage);
      }
      break;
    }
    case "logout":
      tokenStore.clear();
      emitSessionEnded();
      break;
    default:
      break;
  }
});

/** Tell every other tab that the session ended (logout, revoke, password change). */
export function broadcastLogout(): void {
  channel?.postMessage({ type: "logout" } satisfies AuthChannelMessage);
}

function requestTokenFromPeers(timeoutMs = 300): Promise<string | null> {
  const bc = channel;
  if (!bc) return Promise.resolve(null);

  return new Promise((resolve) => {
    const onMessage = (event: MessageEvent<AuthChannelMessage>): void => {
      if (event.data?.type === "token-reply" && event.data.token) {
        done(event.data.token);
      }
    };
    const timer = window.setTimeout(() => done(null), timeoutMs);
    function done(token: string | null): void {
      window.clearTimeout(timer);
      bc?.removeEventListener("message", onMessage);
      resolve(token);
    }
    bc.addEventListener("message", onMessage);
    bc.postMessage({ type: "token-request" } satisfies AuthChannelMessage);
  });
}

function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  return locks ? locks.request(REFRESH_LOCK, task) : task();
}

let refreshInFlight: Promise<void> | null = null;

/**
 * Refresh the access token. Refreshes run one at a time across tabs (Web Lock).
 * `since` is when the failing request started: if any tab completed a refresh
 * after that moment, its token was already adopted and nothing more is needed.
 */
function performRefresh(since: number = Date.now()): Promise<void> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = withRefreshLock(async () => {
    if (lastRefreshAt >= since && tokenStore.get()) return;

    const maxAttempts = 3;

    for (let attempt = 1; ; attempt++) {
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

        adoptToken(token);
        lastRefreshAt = Date.now();
        channel?.postMessage({
          type: "token",
          token,
          at: lastRefreshAt,
        } satisfies AuthChannelMessage);
        return;
      } catch (refreshError) {
        const normalized = normalizeError(refreshError);

        if (isTerminalRefreshError(normalized)) {
          tokenStore.clear();
          emitSessionEnded();
          broadcastLogout();
          throw normalized;
        }

        // Timeout / network / 5xx: the request may have reached the server and
        // rotated the token while the response was lost. Retrying is safe (the
        // server answers a duplicate with the current cookie) and a transient
        // failure never ends the session on the client.
        if (attempt >= maxAttempts) throw normalized;
        await delay(500 * attempt);
      }
    }
  }).finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

/** Called on app start: memory is empty after a reload or a new tab. */
export async function restoreAccessToken(): Promise<void> {
  if (tokenStore.get()) return;

  const peerToken = await requestTokenFromPeers();
  if (peerToken) {
    adoptToken(peerToken);
    return;
  }

  await performRefresh();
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
      normalized.status === 401 &&
      !!currentToken &&
      !!config &&
      currentToken !== config._sentAccessToken;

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
      if (!shouldRetryWithExistingToken) {
        await performRefresh(config._startedAt);
      }
      config._retry = true;
      return api.request(config); // request interceptor attaches the current token
    } catch (refreshError) {
      return Promise.reject(
        refreshError instanceof ApiClientError
          ? refreshError
          : normalizeError(refreshError),
      );
    }
  },
);

export function refreshAccessToken(): Promise<void> {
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
