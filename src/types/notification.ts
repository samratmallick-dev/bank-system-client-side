export const NOTIFICATION_TYPES = [
  "ACCOUNT_CREATED",
  "ACCOUNT_UPDATED",
  "KYC_STATUS",
  "ACCOUNT_ACTIVATED",
  "TRANSACTION",
  "BALANCE_UPDATE",
  "SECURITY",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface NotificationView {
  id: string;
  userId: string;
  eventId: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
  updatedAt: string;
}
