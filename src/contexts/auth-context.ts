import { createContext, useContext } from "react";

import { adminApi } from "@/services/admin.api";
import { ApiClientError } from "@/lib/errors";
import type { RegisterResponse, UserResponse, UserRole } from "@/types/auth";

export type AuthStatus = "loading" | "authenticated" | "anonymous";

export interface AuthContextValue {
  status: AuthStatus;
  user: UserResponse | null;
  role: UserRole | null;
  login: (email: string, password: string) => Promise<void>;
  register: (input: {
    email: string;
    name: string;
    password: string;
  }) => Promise<RegisterResponse>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<number>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<void>;
  refreshIdentity: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

const ROLE_CACHE_KEY = "bank-role-cache";
const ROLE_CACHE_TTL = 5 * 60 * 1000;

interface CachedRole {
  role: UserRole;
  at: number;
}

export function clearRoleCache(): void {
  try {
    sessionStorage.removeItem(ROLE_CACHE_KEY);
  } catch {
    return;
  }
}

export async function detectRole(knownRole?: UserRole): Promise<UserRole> {
  if (knownRole === "ADMIN" || knownRole === "CUSTOMER") {
    return knownRole;
  }

  try {
    const cached = JSON.parse(
      sessionStorage.getItem(ROLE_CACHE_KEY) ?? "null",
    ) as CachedRole | null;

    if (
      cached &&
      (cached.role === "ADMIN" || cached.role === "CUSTOMER") &&
      Date.now() >= cached.at &&
      Date.now() - cached.at < ROLE_CACHE_TTL
    ) {
      return cached.role;
    }
  } catch (error) {
    void error;
  }

  let role: UserRole;

  try {
    await adminApi.reconcile();
    role = "ADMIN";
  } catch (error) {
    if (error instanceof ApiClientError && error.isForbidden) {
      role = "CUSTOMER";
    } else {
      throw error;
    }
  }

  try {
    sessionStorage.setItem(
      ROLE_CACHE_KEY,
      JSON.stringify({ role, at: Date.now() } satisfies CachedRole),
    );
  } catch (error) {
    void error;
  }

  return role;
}

const TERMINAL_AUTH_CODES = new Set([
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

const NON_TERMINAL_AUTH_CODES = new Set([
  "REFRESH_RACE",
  "REFRESH_RETRY_EXHAUSTED",
  "INVALID_REFRESH_RESPONSE",
  "NETWORK_ERROR",
  "TIMEOUT",
]);

export function isTerminalAuthError(error: unknown): boolean {
  if (!(error instanceof ApiClientError)) return false;
  if (NON_TERMINAL_AUTH_CODES.has(error.code)) return false;
  return TERMINAL_AUTH_CODES.has(error.code) || error.status === 401;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
