import { useEffect } from "react";

import { useFeedback } from "@/contexts/feedback-context";
import { useNotifications } from "@/contexts/socket-context";
import type { NotificationView } from "@/types/notification";

/** Shows a toast for each live notification received over Socket.IO. */
export function RealtimeToasts() {
  const { subscribe } = useNotifications();
  const { notify } = useFeedback();

  useEffect(
    () =>
      subscribe((notification: NotificationView) => {
        notify("success", `${notification.title}: ${notification.body}`);
      }),
    [subscribe, notify],
  );

  return null;
}
