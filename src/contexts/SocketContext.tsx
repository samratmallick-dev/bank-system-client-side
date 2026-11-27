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
import { notificationsApi } from "@/services/notifications.api";
import { tokenStore, AUTH_EVENTS } from "@/lib/tokenStore";
import type { NotificationView } from "@/types/notification";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL?.trim() || "http://localhost:4000";
const SOCKET_PATH = import.meta.env.VITE_SOCKET_PATH?.trim() || "/socket.io";

const SERVER_EVENTS = [
  "notification",
  "transaction:completed",
  "balance:update",
  "kyc:status",
  "account:activated",
] as const;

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
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState<NotificationView[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const subscribers = useRef(
    new Set<(notification: NotificationView) => void>(),
  );
  const seenEvents = useRef(new Set<string>());

  const reload = useCallback(async () => {
    if (status !== "authenticated") {
      setNotifications([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await notificationsApi.list();
      setNotifications(data.notifications);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Notifications could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    if (status !== "authenticated" || !user) {
      setSocket(null);
      setConnected(false);
      return;
    }

    const client = io(SOCKET_URL, {
      path: SOCKET_PATH,
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      auth: () => ({ token: `Bearer ${tokenStore.get() ?? ""}` }),
    });

    let refreshAttempted = false;

    const onNotification = (notification: NotificationView) => {
      const eventId = notification?.eventId;
      if (typeof eventId === "string") {
        if (seenEvents.current.has(eventId)) return;
        seenEvents.current.add(eventId);
      }
      setNotifications((current) =>
        [
          notification,
          ...current.filter((item) => item.id !== notification.id),
        ].slice(0, 50),
      );
      subscribers.current.forEach((handler) => handler(notification));
      void reload();
      const data = notification?.data ?? {};
      if (
        typeof data.transactionId === "string" ||
        data.channel === "balance:update"
      ) {
        window.dispatchEvent(new CustomEvent("bank:financial-update"));
      }
      if (
        notification?.type === "KYC_STATUS" ||
        notification?.type === "ACCOUNT_ACTIVATED" ||
        data.channel === "kyc:status" ||
        data.channel === "account:activated"
      ) {
        window.dispatchEvent(new CustomEvent("bank:kyc-update"));
      }
    };

    SERVER_EVENTS.forEach((event) => client.on(event, onNotification));
    client.on("connect", () => {
      refreshAttempted = false;
      setConnected(true);
      void reload();
      window.dispatchEvent(new CustomEvent("bank:financial-update"));
      window.dispatchEvent(new CustomEvent("bank:kyc-update"));
    });
    client.on("disconnect", (reason) => {
      setConnected(false);
      if (reason === "io server disconnect") {
        window.dispatchEvent(new Event(AUTH_EVENTS.sessionEnded));
      }
    });
    client.on("connect_error", async (err: Error) => {
      setConnected(false);
      console.error("Socket connection error:", err.message);
      // Only attempt a token refresh once per connection cycle. The
      // refreshAccessToken() call updates tokenStore, which the function-based
      // `auth` already reads on every reconnection attempt — no need to replace
      // `client.auth` with a static token object.
      if (err.message === "Invalid socket credentials." && !refreshAttempted) {
        refreshAttempted = true;
        try {
          await refreshAccessToken();
          client.connect();
        } catch {
          window.dispatchEvent(new Event(AUTH_EVENTS.sessionEnded));
        }
      }
    });

    setSocket(client);
    return () => {
      SERVER_EVENTS.forEach((event) => client.off(event, onNotification));
      client.removeAllListeners();
      client.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [status, user?.id, reload]);

  const markRead = useCallback(async (id: string) => {
    const data = await notificationsApi.markRead(id);
    setNotifications((current) =>
      current.map((item) => (item.id === id ? data.notification : item)),
    );
  }, []);

  const markAllRead = useCallback(async () => {
    await notificationsApi.markAllRead();
    setNotifications((current) =>
      current.map((item) =>
        item.readAt ? item : { ...item, readAt: new Date().toISOString() },
      ),
    );
  }, []);

  const subscribe = useCallback(
    (handler: (notification: NotificationView) => void) => {
      subscribers.current.add(handler);
      return () => subscribers.current.delete(handler);
    },
    [],
  );

  const unreadCount = notifications.filter((item) => !item.readAt).length;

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
      socket,
    ],
  );

  return (
    <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
  );
}

export function useNotifications(): SocketContextValue {
  const context = useContext(SocketContext);
  if (!context)
    throw new Error("useNotifications must be used inside SocketProvider");
  return context;
}
