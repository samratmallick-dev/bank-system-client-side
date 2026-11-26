let accessToken: string | null = null;
const listeners = new Set<(token: string | null) => void>();

const SESSION_FLAG = "bank-session-active";

export const tokenStore = {
  get(): string | null {
    return accessToken;
  },

  set(token: string): void {
    accessToken = token;
    try {
      sessionStorage.setItem(SESSION_FLAG, "1");
    } catch {
      /* storage can be disabled; session restoration simply won't be attempted */
    }
    listeners.forEach((listener) => listener(token));
  },

  clear(): void {
    accessToken = null;
    try {
      sessionStorage.removeItem(SESSION_FLAG);
    } catch {
      /* no-op */
    }
    listeners.forEach((listener) => listener(null));
  },

  hadSession(): boolean {
    try {
      return sessionStorage.getItem(SESSION_FLAG) === "1";
    } catch {
      return false;
    }
  },

  subscribe(listener: (token: string | null) => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export const AUTH_EVENTS = {
  sessionEnded: "bank:session-ended",
  tokenChanged: "bank:token-changed",
} as const;
