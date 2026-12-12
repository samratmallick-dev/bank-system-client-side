import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useApiData } from "@/hooks/useApiData";
import { useAdminWebhookUpdate } from "@/hooks/useFinancialUpdate";
import { useFeedback } from "@/contexts/feedback-context";
import { adminApi } from "@/services/admin.api";
import { toClientError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";

export function AdminWebhooksPage() {
  const { success, failure } = useFeedback();
  const events = useApiData(
    () => adminApi.deadLetters().then((data) => data.events),
    [],
  );
  useAdminWebhookUpdate(events.reload);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function recover() {
    setBusy(true);
    try {
      const data = await adminApi.recoverWebhooks();
      success(`${data.processed} webhook event(s) processed.`);
      setConfirming(false);
      await events.reload();
    } catch (cause) {
      failure(toClientError(cause).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Webhook dead letters</h1>
          <p className="page-sub">
            Provider events that could not be delivered. Recovery reprocesses
            events that are due.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={events.reload}
            disabled={events.loading}
          >
            Refresh
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setConfirming(true)}
          >
            Run recovery job
          </button>
        </div>
      </div>

      {events.loading ? (
        <span className="skeleton" style={{ width: "100%" }} />
      ) : null}
      {events.error ? (
        <div className="empty" role="alert">
          <p className="empty-title">Dead letters could not be loaded</p>
          <p>{toClientError(events.error).message}</p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={events.reload}
          >
            Try again
          </button>
        </div>
      ) : null}
      {events.data && !events.data.length ? (
        <div className="empty">
          <p className="empty-title">No dead-letter events</p>
          <p>
            Failed provider events will appear here with their error and attempt
            count.
          </p>
        </div>
      ) : null}
      {events.data && events.data.length ? (
        <ul className="link-list">
          {events.data.map((event) => (
            <li key={event.id}>
              <div style={{ padding: "12px 0", display: "grid", gap: "4px" }}>
                <div className="row-between">
                  <strong>{event.type}</strong>
                  <span className="small muted">{event.status}</span>
                </div>
                <span className="small muted">
                  {event.eventId}, {event.provider}
                </span>
                <span className="small">
                  {event.error ?? "No error recorded"}
                </span>
                <span className="small muted">
                  Attempts: {event.attempts}. Updated{" "}
                  {formatDateTime(event.updatedAt)}
                </span>
                <details>
                  <summary className="small">View raw payload</summary>
                  <pre
                    className="small mono-id"
                    style={{ overflowX: "auto", whiteSpace: "pre-wrap" }}
                  >
                    {event.payload}
                  </pre>
                </details>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <ConfirmDialog
        open={confirming}
        title="Run webhook recovery?"
        description="The server claims recoverable events and processes them. The count returned includes failures."
        confirmLabel="Run recovery"
        tone="primary"
        busy={busy}
        onConfirm={() => void recover()}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
