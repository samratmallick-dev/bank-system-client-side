import { api, requestData } from "@/api/client";
import type { ApiEnvelope } from "@/types/api";
import type { NotificationView } from "@/types/notification";

export const notificationsApi = {
  list() {
    return requestData(
      api.get<ApiEnvelope<{ notifications: NotificationView[] }>>(
        "/notifications",
      ),
    );
  },

  markAllRead() {
    return requestData(
      api.patch<ApiEnvelope<{ updated: number }>>("/notifications/read-all"),
    );
  },

  markRead(notificationId: string) {
    return requestData(
      api.patch<ApiEnvelope<{ notification: NotificationView }>>(
        `/notifications/${notificationId}/read`,
      ),
    );
  },
};
