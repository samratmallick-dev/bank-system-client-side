import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  broadcastLogout,
  refreshAccessToken,
  restoreAccessToken,
} from "@/api/client";
import { authApi } from "@/services/auth.api";
import { AUTH_EVENTS, tokenStore } from "@/lib/tokenStore";
import {
  AuthContext,
  clearRoleCache,
  detectRole,
  isTerminalAuthError,
  type AuthContextValue,
  type AuthStatus,
} from "@/contexts/auth-context";
import type { AuthResponse, UserResponse, UserRole } from "@/types/auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<UserResponse | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);

  const mountedRef = useRef(false);
  const authEpoch = useRef(0);

  const hydrate = useCallback(
    async (epoch: number = authEpoch.current) => {
      const me = await authApi.me();

      if (!mountedRef.current || epoch !== authEpoch.current) return;

      setUser(me.user);

      let detectedRole: UserRole | null;

      try {
        detectedRole = await detectRole(me.user.role);
      } catch {
        detectedRole = null;
      }

      if (!mountedRef.current || epoch !== authEpoch.current) return;

      setRole(detectedRole);
      setStatus("authenticated");
    },
    [],
  );

  useEffect(() => {
    mountedRef.current = true;
    const epoch = ++authEpoch.current;

    const onSessionEnded = () => {
      authEpoch.current += 1;
      clearRoleCache();
      setUser(null);
      setRole(null);
      setStatus("anonymous");
    };

    window.addEventListener(AUTH_EVENTS.sessionEnded, onSessionEnded);

    async function restore(): Promise<void> {
      try {
        // Memory is empty after a reload / new tab: take the token from another
        // open tab, or silently refresh using the httpOnly refresh cookie.
        await restoreAccessToken();

        if (!mountedRef.current || epoch !== authEpoch.current) return;

        await hydrate(epoch);
      } catch (error) {
        if (!mountedRef.current || epoch !== authEpoch.current) return;

        if (isTerminalAuthError(error)) {
          tokenStore.clear();
          clearRoleCache();
          setUser(null);
          setRole(null);
          setStatus("anonymous");
          return;
        }

        // Refresh already retries transient failures internally. If it still
        // failed (offline server, CORS block, etc.), do not leave the SPA stuck
        // on the loading screen forever: clear local state and show the public
        // UI. The refresh cookie is untouched, so a reload can restore again.
        console.error("Session restoration temporarily failed:", error);
        tokenStore.clear();
        clearRoleCache();
        setUser(null);
        setRole(null);
        setStatus("anonymous");
      }
    }

    void restore();

    return () => {
      mountedRef.current = false;
      authEpoch.current += 1;
      window.removeEventListener(AUTH_EVENTS.sessionEnded, onSessionEnded);
    };
  }, [hydrate]);

  useEffect(() => {
    if (status !== "authenticated") return;

    const check = () => {
      void authApi.sessionStatus().catch(() => undefined);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };

    const timer = window.setInterval(check, 15_000);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", check);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", check);
    };
  }, [status]);

  const applyAuth = useCallback(
    async (session: AuthResponse) => {
      const epoch = ++authEpoch.current;
      clearRoleCache();
      tokenStore.set(session.accessToken);
      setUser(session.user);
      setRole(null);
      setStatus("authenticated");
      await hydrate(epoch);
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
    authEpoch.current += 1;

    try {
      await authApi.logout();
    } catch (error) {
      void error;
    }

    clearRoleCache();
    tokenStore.clear();
    setUser(null);
    setRole(null);
    setStatus("anonymous");
    broadcastLogout();
  }, []);

  const logoutAll = useCallback(async () => {
    const revoked = await authApi.logoutAll();
    authEpoch.current += 1;
    clearRoleCache();
    tokenStore.clear();
    setUser(null);
    setRole(null);
    setStatus("anonymous");
    broadcastLogout();
    return revoked;
  }, []);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      await authApi.changePassword({ currentPassword, newPassword });
      authEpoch.current += 1;
      clearRoleCache();
      tokenStore.clear();
      setUser(null);
      setRole(null);
      setStatus("anonymous");
      broadcastLogout();
    },
    [],
  );

  const refreshIdentity = useCallback(async () => {
    const epoch = authEpoch.current;

    try {
      if (status !== "authenticated") {
        await refreshAccessToken();
        if (!mountedRef.current || epoch !== authEpoch.current) return;
      }

      await hydrate(epoch);
    } catch (error) {
      if (!mountedRef.current || epoch !== authEpoch.current) return;

      if (isTerminalAuthError(error)) {
        authEpoch.current += 1;
        tokenStore.clear();
        clearRoleCache();
        setUser(null);
        setRole(null);
        setStatus("anonymous");
      }

      throw error;
    }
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

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}
