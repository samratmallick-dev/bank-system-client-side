import { useNotifications } from "@/contexts/socket-context";
import { useFeedback } from "@/contexts/feedback-context";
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
              : "No new messages."}
          </p>
          <p className="small muted">
            Live updates:{" "}
            {connected
              ? "On — new notifications arrive automatically."
              : "Off — use Refresh to check for new messages."}
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void reload()}
            disabled={loading}
            aria-disabled={loading}
          >
            Refresh
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onMarkAll}
            disabled={!unreadCount || loading}
            aria-disabled={!unreadCount || loading}
          >
            Mark all as read
          </button>
        </div>
      </div>

      <section className="section">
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
            <p className="empty-title">No new notifications.</p>
            <p>
              Account activity, KYC decisions and balance updates will arrive
              here.
            </p>
          </div>
        ) : (
          <ul className="link-list">
            {notifications.map((item) => (
              <li key={item.id}>
                <div
                  className="stack"
                  style={{ paddingBlock: "var(--space-sm)" }}
                >
                  <div className="row-between">
                    <strong>{item.title}</strong>
                    {item.readAt ? (
                      <span className="small muted">Read</span>
                    ) : (
                      <StatusBadge tone="info">Unread</StatusBadge>
                    )}
                  </div>
                  <p className="small muted">{item.body}</p>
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
