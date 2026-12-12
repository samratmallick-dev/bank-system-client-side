import { createContext, useContext } from "react";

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
import type { NotificationView } from "@/types/notification";

export const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL?.trim() || "http://localhost:4000";
export const SOCKET_PATH =
  import.meta.env.VITE_SOCKET_PATH?.trim() || "/socket.io";
export const REFRESH_RETRY_COOLDOWN_MS = 5000;

export const NOTIFICATION_EVENT = "notification";
export const TRANSACTION_COMPLETED = "transaction:completed";
export const BALANCE_UPDATE = "balance:update";
export const DEPOSIT_UPDATED = "deposit:updated";
export const WITHDRAWAL_UPDATED = "withdrawal:updated";
export const ACCOUNT_UPDATED = "account:updated";
export const ACCOUNT_ACTIVATED = "account:activated";
export const KYC_STATUS = "kyc:status";
export const ADMIN_DATA_CHANGED = "admin:data-changed";
export const ADMIN_KYC_UPDATED = "admin:kyc-updated";
export const ADMIN_TRANSACTION_UPDATED = "admin:transaction-updated";
export const ADMIN_ACCOUNT_UPDATED = "admin:account-updated";
export const ADMIN_RECONCILIATION_UPDATED = "admin:reconciliation-updated";
export const ADMIN_WEBHOOK_UPDATED = "admin:webhook-updated";

export const SERVER_EVENTS = [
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

export type ServerEvent = (typeof SERVER_EVENTS)[number];

const ADMIN_EVENT_MAP: Partial<Record<ServerEvent, string>> = {
  [ADMIN_KYC_UPDATED]: ADMIN_KYC_EVENT,
  [ADMIN_TRANSACTION_UPDATED]: ADMIN_TRANSACTION_EVENT,
  [ADMIN_ACCOUNT_UPDATED]: ADMIN_ACCOUNT_EVENT,
  [ADMIN_RECONCILIATION_UPDATED]: ADMIN_RECONCILIATION_EVENT,
  [ADMIN_WEBHOOK_UPDATED]: ADMIN_WEBHOOK_EVENT,
};

export const ALL_REFRESH_EVENTS = [
  FINANCIAL_UPDATE_EVENT,
  KYC_UPDATE_EVENT,
  ADMIN_KYC_EVENT,
  ADMIN_TRANSACTION_EVENT,
  ADMIN_ACCOUNT_EVENT,
  ADMIN_RECONCILIATION_EVENT,
  ADMIN_WEBHOOK_EVENT,
  ADMIN_DATA_EVENT,
];

export const dispatchRefresh = (event: ServerEvent): void => {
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

export interface SocketContextValue {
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

export const SocketContext = createContext<SocketContextValue | null>(null);

export function useNotifications(): SocketContextValue {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error("useNotifications must be used inside SocketProvider");
  }
  return context;
}
