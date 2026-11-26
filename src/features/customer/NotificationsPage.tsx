import { useNotifications } from "@/contexts/SocketContext";
import { useFeedback } from "@/contexts/FeedbackContext";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDateTime, titleCaseEnum } from "@/lib/format";

export function NotificationsPage() {
  const {
    notifications,
    loading,
    error,
    unreadCount,
    reload,
    markRead,
    markAllRead,
    connected,
  } = useNotifications();
  const { success, failure } = useFeedback();

  async function onMarkAll() {
    try {
      const result = await markAllRead();
      success(`${result} notifications marked as read.`);
    } catch (cause) {
      failure(
        cause instanceof Error
          ? cause.message
          : "Could not update notifications.",
      );
    }
  }

  async function onMark(id: string) {
    try {
      await markRead(id);
    } catch (cause) {
      failure(
        cause instanceof Error
          ? cause.message
          : "Could not update this notification.",
      );
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-sub">
            {unreadCount > 0
              ? `${unreadCount} unread messages`
              : "You are up to date"}
            . Live updates are {connected ? "on" : "off"}.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void reload()}
            disabled={loading}
          >
            Refresh
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onMarkAll}
            disabled={!unreadCount}
          >
            Mark all as read
          </button>
        </div>
      </div>

      <section className="section" style={{ marginTop: 0 }}>
        {loading ? (
          <div aria-busy="true">
            <span className="skeleton" style={{ width: "100%" }} />
          </div>
        ) : error ? (
          <div className="empty" role="alert">
            <p className="empty-title">Notifications could not be loaded</p>
            <p>{error}</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void reload()}
            >
              Try again
            </button>
          </div>
        ) : !notifications.length ? (
          <div className="empty">
            <p className="empty-title">No notifications yet</p>
            <p>
              Account activity, KYC decisions and balance updates will arrive
              here.
            </p>
          </div>
        ) : (
          <ul className="link-list">
            {notifications.map((item) => (
              <li key={item.id}>
                <div style={{ padding: "12px 0", display: "grid", gap: "4px" }}>
                  <div className="row-between">
                    <strong>{item.title}</strong>
                    {item.readAt ? (
                      <span className="small muted">Read</span>
                    ) : (
                      <StatusBadge tone="info">Unread</StatusBadge>
                    )}
                  </div>
                  <p className="small muted" style={{ margin: 0 }}>
                    {item.body}
                  </p>
                  <div className="row-between">
                    <span className="small muted">
                      {titleCaseEnum(item.type)} at{" "}
                      {formatDateTime(item.createdAt)}
                    </span>
                    {!item.readAt ? (
                      <button
                        type="button"
                        className="btn btn-quiet btn-sm"
                        onClick={() => void onMark(item.id)}
                      >
                        Mark as read
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
