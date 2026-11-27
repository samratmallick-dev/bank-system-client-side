import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { io, type Socket } from "socket.io-client";

import { refreshAccessToken } from "@/api/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  ADMIN_ACCOUNT_EVENT,
  ADMIN_DATA_EVENT,
  ADMIN_KYC_EVENT,
  ADMIN_RECONCILIATION_EVENT,
  ADMIN_TRANSACTION_EVENT,
  ADMIN_WEBHOOK_EVENT,
  FINANCIAL_UPDATE_EVENT,
  KYC_UPDATE_EVENT,
} from "@/hooks/useFinancialUpdate";
import { notificationsApi } from "@/services/notifications.api";
import { AUTH_EVENTS, tokenStore } from "@/lib/tokenStore";
import type { NotificationView } from "@/types/notification";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL?.trim() || "http://localhost:4000";
const SOCKET_PATH =
  import.meta.env.VITE_SOCKET_PATH?.trim() || "/socket.io";
const REFRESH_RETRY_COOLDOWN_MS = 5000;

const NOTIFICATION_EVENT = "notification";
const TRANSACTION_COMPLETED = "transaction:completed";
const BALANCE_UPDATE = "balance:update";
const DEPOSIT_UPDATED = "deposit:updated";
const WITHDRAWAL_UPDATED = "withdrawal:updated";
const ACCOUNT_UPDATED = "account:updated";
const ACCOUNT_ACTIVATED = "account:activated";
const KYC_STATUS = "kyc:status";
const ADMIN_DATA_CHANGED = "admin:data-changed";
const ADMIN_KYC_UPDATED = "admin:kyc-updated";
const ADMIN_TRANSACTION_UPDATED = "admin:transaction-updated";
const ADMIN_ACCOUNT_UPDATED = "admin:account-updated";
const ADMIN_RECONCILIATION_UPDATED = "admin:reconciliation-updated";
const ADMIN_WEBHOOK_UPDATED = "admin:webhook-updated";

const SERVER_EVENTS = [
  NOTIFICATION_EVENT,
  TRANSACTION_COMPLETED,
  BALANCE_UPDATE,
  DEPOSIT_UPDATED,
  WITHDRAWAL_UPDATED,
  ACCOUNT_UPDATED,
  ACCOUNT_ACTIVATED,
  KYC_STATUS,
  ADMIN_DATA_CHANGED,
  ADMIN_KYC_UPDATED,
  ADMIN_TRANSACTION_UPDATED,
  ADMIN_ACCOUNT_UPDATED,
  ADMIN_RECONCILIATION_UPDATED,
  ADMIN_WEBHOOK_UPDATED,
] as const;

type ServerEvent = (typeof SERVER_EVENTS)[number];

const ADMIN_EVENT_MAP: Partial<Record<ServerEvent, string>> = {
  [ADMIN_KYC_UPDATED]: ADMIN_KYC_EVENT,
  [ADMIN_TRANSACTION_UPDATED]: ADMIN_TRANSACTION_EVENT,
  [ADMIN_ACCOUNT_UPDATED]: ADMIN_ACCOUNT_EVENT,
  [ADMIN_RECONCILIATION_UPDATED]: ADMIN_RECONCILIATION_EVENT,
  [ADMIN_WEBHOOK_UPDATED]: ADMIN_WEBHOOK_EVENT,
};

const ALL_REFRESH_EVENTS = [
  FINANCIAL_UPDATE_EVENT,
  KYC_UPDATE_EVENT,
  ADMIN_KYC_EVENT,
  ADMIN_TRANSACTION_EVENT,
  ADMIN_ACCOUNT_EVENT,
  ADMIN_RECONCILIATION_EVENT,
  ADMIN_WEBHOOK_EVENT,
  ADMIN_DATA_EVENT,
];

const dispatchRefresh = (event: ServerEvent): void => {
  switch (event) {
    case TRANSACTION_COMPLETED:
    case BALANCE_UPDATE:
    case DEPOSIT_UPDATED:
    case WITHDRAWAL_UPDATED:
      window.dispatchEvent(new Event(FINANCIAL_UPDATE_EVENT));
      return;
    case ACCOUNT_UPDATED:
    case ACCOUNT_ACTIVATED:
      window.dispatchEvent(new Event(FINANCIAL_UPDATE_EVENT));
      window.dispatchEvent(new Event(KYC_UPDATE_EVENT));
      return;
    case KYC_STATUS:
      window.dispatchEvent(new Event(KYC_UPDATE_EVENT));
      return;
    case ADMIN_DATA_CHANGED:
      window.dispatchEvent(new Event(ADMIN_DATA_EVENT));
      return;
    default: {
      const adminEvent = ADMIN_EVENT_MAP[event];
      if (adminEvent) {
        window.dispatchEvent(new Event(adminEvent));
        window.dispatchEvent(new Event(ADMIN_DATA_EVENT));
      }
    }
  }
};

interface SocketContextValue {
  connected: boolean;
  notifications: NotificationView[];
  loading: boolean;
  error: string | null;
  unreadCount: number;
  reload: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  subscribe: (handler: (notification: NotificationView) => void) => () => void;
}

const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const userId = user?.id;

  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState<NotificationView[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subscribers = useRef(
    new Set<(notification: NotificationView) => void>(),
  );
  const seenEvents = useRef(new Set<string>());
  const reloadRequestId = useRef(0);

  const reload = useCallback(async () => {
    const requestId = ++reloadRequestId.current;

    if (status !== "authenticated") {
      setNotifications([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const data = await notificationsApi.list();
      if (requestId !== reloadRequestId.current) return;
      setNotifications(data.notifications);
    } catch (cause) {
      if (requestId !== reloadRequestId.current) return;
      setError(
        cause instanceof Error
          ? cause.message
          : "Notifications could not be loaded.",
      );
    } finally {
      if (requestId === reloadRequestId.current) setLoading(false);
    }
  }, [status]);

  const reloadRef = useRef(reload);

  useEffect(() => {
    reloadRef.current = reload;
  }, [reload]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    if (status !== "authenticated" || !userId) {
      setConnected(false);
      seenEvents.current.clear();
      return;
    }

    seenEvents.current.clear();

    let disposed = false;
    let refreshInFlight: Promise<void> | null = null;
    let lastRefreshAttemptAt = 0;

    const client: Socket = io(SOCKET_URL, {
      path: SOCKET_PATH,
      withCredentials: true,
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      timeout: 20000,
      auth: (callback) => {
        callback({ token: `Bearer ${tokenStore.get() ?? ""}` });
      },
    });

    const onNotification = (notification: NotificationView): void => {
      if (disposed || !notification) return;

      const eventId = notification.eventId;

      if (typeof eventId === "string") {
        if (seenEvents.current.has(eventId)) return;
        seenEvents.current.add(eventId);

        if (seenEvents.current.size > 1000) {
          const firstEvent = seenEvents.current.values().next().value;
          if (firstEvent) seenEvents.current.delete(firstEvent);
        }
      }

      setNotifications((current) =>
        [
          notification,
          ...current.filter((item) => item.id !== notification.id),
        ].slice(0, 50),
      );

      subscribers.current.forEach((handler) => {
        try {
          handler(notification);
        } catch (cause) {
          console.error("Notification subscriber failed:", cause);
        }
      });

      void reloadRef.current();
    };

    const onNotificationEvent = (payload: NotificationView): void => {
      onNotification(payload);
    };

    client.on(NOTIFICATION_EVENT, onNotificationEvent);

    const refreshHandlers = new Map<ServerEvent, () => void>();

    SERVER_EVENTS.filter((event) => event !== NOTIFICATION_EVENT).forEach(
      (event) => {
        const handler = (): void => {
          if (disposed) return;
          dispatchRefresh(event);
        };
        refreshHandlers.set(event, handler);
        client.on(event, handler);
      },
    );

    const onConnect = (): void => {
      if (disposed) return;
      setConnected(true);
      lastRefreshAttemptAt = 0;
      void reloadRef.current();
      ALL_REFRESH_EVENTS.forEach((event) =>
        window.dispatchEvent(new Event(event)),
      );
    };

    const onDisconnect = (reason: string): void => {
      if (disposed) return;
      setConnected(false);
      if (reason === "io server disconnect") {
        window.dispatchEvent(new Event(AUTH_EVENTS.sessionEnded));
      }
    };

    const refreshAndReconnect = async (): Promise<void> => {
      if (disposed || refreshInFlight) {
        return refreshInFlight ?? undefined;
      }

      const now = Date.now();
      if (now - lastRefreshAttemptAt < REFRESH_RETRY_COOLDOWN_MS) return;
      lastRefreshAttemptAt = now;

      refreshInFlight = (async () => {
        try {
          await refreshAccessToken();
          if (disposed) return;
          if (!client.connected) client.connect();
        } catch (cause) {
          const message =
            cause instanceof Error ? cause.message : "Unknown refresh error";
          console.error("Socket token refresh failed:", message);
        } finally {
          refreshInFlight = null;
        }
      })();

      return refreshInFlight;
    };

    const onConnectError = (err: Error): void => {
      if (disposed) return;
      setConnected(false);
      console.error("Socket connection error:", err.message);
      if (err.message === "Invalid socket credentials.") {
        void refreshAndReconnect();
      }
    };

    client.on("connect", onConnect);
    client.on("disconnect", onDisconnect);
    client.on("connect_error", onConnectError);

    return () => {
      disposed = true;
      client.off(NOTIFICATION_EVENT, onNotificationEvent);
      refreshHandlers.forEach((handler, event) => client.off(event, handler));
      client.off("connect", onConnect);
      client.off("disconnect", onDisconnect);
      client.off("connect_error", onConnectError);
      client.removeAllListeners();
      client.disconnect();
      setConnected(false);
    };
  }, [status, userId]);

  const markRead = useCallback(async (id: string): Promise<void> => {
    const data = await notificationsApi.markRead(id);
    setNotifications((current) =>
      current.map((item) => (item.id === id ? data.notification : item)),
    );
  }, []);

  const markAllRead = useCallback(async (): Promise<void> => {
    await notificationsApi.markAllRead();
    const readAt = new Date().toISOString();
    setNotifications((current) =>
      current.map((item) => (item.readAt ? item : { ...item, readAt })),
    );
  }, []);

  const subscribe = useCallback(
    (handler: (notification: NotificationView) => void): (() => void) => {
      subscribers.current.add(handler);
      return () => {
        subscribers.current.delete(handler);
      };
    },
    [],
  );

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.readAt).length,
    [notifications],
  );

  const value = useMemo<SocketContextValue>(
    () => ({
      connected,
      notifications,
      loading,
      error,
      unreadCount,
      reload,
      markRead,
      markAllRead,
      subscribe,
    }),
    [
      connected,
      notifications,
      loading,
      error,
      unreadCount,
      reload,
      markRead,
      markAllRead,
      subscribe,
    ],
  );

  return (
    <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
  );
}

export function useNotifications(): SocketContextValue {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error("useNotifications must be used inside SocketProvider");
  }
  return context;
}
