// The access token lives ONLY in this JavaScript variable (never in cookies,
// localStorage, sessionStorage or IndexedDB). The refresh token is an httpOnly
// cookie that JavaScript cannot read.
let accessToken: string | null = null;
const listeners = new Set<(token: string | null) => void>();

export const tokenStore = {
  get(): string | null {
    return accessToken;
  },

  set(token: string): void {
    accessToken = token;
    listeners.forEach((listener) => listener(token));
  },

  clear(): void {
    accessToken = null;
    listeners.forEach((listener) => listener(null));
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
