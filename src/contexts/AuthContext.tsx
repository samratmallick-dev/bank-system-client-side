import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { refreshAccessToken } from "@/api/client";
import { authApi } from "@/services/auth.api";
import { adminApi } from "@/services/admin.api";
import { AUTH_EVENTS, tokenStore } from "@/lib/tokenStore";
import { ApiClientError } from "@/lib/errors";
import type {
  AuthResponse,
  RegisterResponse,
  UserResponse,
  UserRole,
} from "@/types/auth";

type AuthStatus = "loading" | "authenticated" | "anonymous";

interface AuthContextValue {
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

const AuthContext = createContext<AuthContextValue | null>(null);

const ROLE_CACHE_KEY = "bank-role-cache";
const ROLE_CACHE_TTL = 5 * 60 * 1000;

async function detectRole(): Promise<UserRole> {
  // A short-lived UI hint only. Every request is still authorized by the backend.
  try {
    const cached = JSON.parse(sessionStorage.getItem(ROLE_CACHE_KEY) ?? "null") as
      | { role: UserRole; at: number }
      | null;
    if (cached && Date.now() - cached.at < ROLE_CACHE_TTL) return cached.role;
  } catch {
    /* ignore unavailable or malformed cache */
  }
  let role: UserRole;
  try {
    await adminApi.reconcile();
    role = "ADMIN";
  } catch (error) {
    if (error instanceof ApiClientError && error.isForbidden) role = "CUSTOMER";
    else throw error;
  }
  try {
    sessionStorage.setItem(ROLE_CACHE_KEY, JSON.stringify({ role, at: Date.now() }));
  } catch {
    /* no-op */
  }
  return role;
}

function clearRoleCache(): void {
  try {
    sessionStorage.removeItem(ROLE_CACHE_KEY);
  } catch {
    /* no-op */
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<UserResponse | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);

  const hydrate = useCallback(async () => {
    const me = await authApi.me();
    setUser(me.user);
    try {
      setRole(await detectRole());
    } catch {
      setRole(null);
    }
    setStatus("authenticated");
  }, []);

  useEffect(() => {
    let active = true;

    async function restore() {
      if (!tokenStore.hadSession()) {
        setStatus("anonymous");
        return;
      }
      try {
        await refreshAccessToken();
        if (!active) return;
        await hydrate();
      } catch {
        tokenStore.clear();
        if (active) setStatus("anonymous");
      }
    }

    void restore();

    const onSessionEnded = () => {
      clearRoleCache();
      setUser(null);
      setRole(null);
      setStatus("anonymous");
    };
    window.addEventListener(AUTH_EVENTS.sessionEnded, onSessionEnded);
    return () => {
      active = false;
      window.removeEventListener(AUTH_EVENTS.sessionEnded, onSessionEnded);
    };
  }, [hydrate]);

  const applyAuth = useCallback(
    async (session: AuthResponse) => {
      clearRoleCache();
      tokenStore.set(session.accessToken);
      setUser(session.user);
      setRole(null);
      setStatus("authenticated");
      await hydrate();
    },
    [hydrate],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await authApi.login({ email, password });
      await applyAuth(session);
    },
    [applyAuth],
  );

  const register = useCallback(
    async (input: { email: string; name: string; password: string }) => {
      const result = await authApi.register(input);
      if (result.accessToken) {
        await applyAuth({
          user: result.user,
          accessToken: result.accessToken,
          tokenType: result.tokenType ?? "Bearer",
          expiresIn: result.expiresIn ?? 900,
        });
      }
      return result;
    },
    [applyAuth],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      /* local logout still completes if the session already expired */
    }
    clearRoleCache();
    tokenStore.clear();
    setUser(null);
    setRole(null);
    setStatus("anonymous");
  }, []);

  const logoutAll = useCallback(async () => {
    const revoked = await authApi.logoutAll();
    clearRoleCache();
    tokenStore.clear();
    setUser(null);
    setRole(null);
    setStatus("anonymous");
    return revoked;
  }, []);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      await authApi.changePassword({ currentPassword, newPassword });
      clearRoleCache();
      tokenStore.clear();
      setUser(null);
      setRole(null);
      setStatus("anonymous");
    },
    [],
  );

  const refreshIdentity = useCallback(async () => {
    if (status !== "authenticated") return;
    await hydrate();
  }, [hydrate, status]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      role,
      login,
      register,
      logout,
      logoutAll,
      changePassword,
      refreshIdentity,
    }),
    [
      status,
      user,
      role,
      login,
      register,
      logout,
      logoutAll,
      changePassword,
      refreshIdentity,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
