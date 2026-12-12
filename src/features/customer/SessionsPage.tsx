import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useApiData } from "@/hooks/useApiData";
import { authApi } from "@/services/auth.api";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LoadingRows } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useFeedback } from "@/contexts/feedback-context";
import { useAuth } from "@/contexts/auth-context";
import { broadcastLogout } from "@/api/client";
import { AUTH_EVENTS, tokenStore } from "@/lib/tokenStore";
import { toClientError } from "@/lib/errors";
import { formatIp, formatSessionDateTime, parseUserAgent } from "@/lib/format";
import type { SessionView } from "@/types/auth";

export function SessionsPage() {
  const { success, failure } = useFeedback();
  const { logoutAll } = useAuth();
  const navigate = useNavigate();
  const sessions = useApiData(
    () => authApi.sessions().then((data) => data.sessions),
    [],
  );
  const [target, setTarget] = useState<SessionView | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);

  async function revokeAll() {
    setBusy(true);
    try {
      const revoked = await logoutAll();
      success(`${revoked} session(s) revoked.`);
      navigate("/login", { replace: true });
    } catch (cause) {
      failure(toClientError(cause).message);
      setConfirmAll(false);
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    if (!target) return;
    setBusy(true);
    try {
      await authApi.revokeSession(target.id);
      success("Session revoked.");
      if (target.isCurrent) {
        tokenStore.clear();
        window.dispatchEvent(new Event(AUTH_EVENTS.sessionEnded));
        broadcastLogout();
        navigate("/login", { replace: true });
        return;
      }
      await sessions.reload();
      setTarget(null);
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
          <h1 className="page-title">Active sessions</h1>
          <p className="page-sub">
            Devices with a current refresh session. Revoking one ends it
            immediately.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setConfirmAll(true)}
          >
            Sign out everywhere
          </button>
        </div>
      </div>

      {sessions.loading ? <LoadingRows rows={3} /> : null}
      {sessions.error ? (
        <div className="empty" role="alert">
          <p className="empty-title">Sessions could not be loaded</p>
          <p>{toClientError(sessions.error).message}</p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={sessions.reload}
          >
            Try again
          </button>
        </div>
      ) : null}
      {sessions.data && !sessions.data.length ? (
        <div className="empty">
          <p className="empty-title">No active sessions</p>
          <p>Sign in to create a session.</p>
        </div>
      ) : null}
      {sessions.data && sessions.data.length ? (
        <div className="table-wrap">
          <table className="data-table" data-cards="true">
            <thead>
              <tr>
                <th scope="col">Device</th>
                <th scope="col">IP address</th>
                <th scope="col">Started</th>
                <th scope="col">Last used</th>
                <th scope="col">Expires</th>
                <th scope="col">
                  <span className="visually-hidden">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {sessions.data.map((session) => (
                <tr key={session.id}>
                  <td data-label="Device">
                    <span title={session.userAgent}>
                      {parseUserAgent(session.userAgent)}
                    </span>
                    {session.isCurrent ? (
                      <StatusBadge tone="success">This device</StatusBadge>
                    ) : null}
                  </td>
                  <td data-label="IP address">{formatIp(session.ipAddress)}</td>
                  <td data-label="Started">
                    <span className="nowrap">
                      {formatSessionDateTime(session.createdAt)}
                    </span>
                  </td>
                  <td data-label="Last used">
                    <span className="nowrap">
                      {session.lastUsedAt
                        ? formatSessionDateTime(session.lastUsedAt)
                        : "—"}
                    </span>
                  </td>
                  <td data-label="Expires">
                    <span className="nowrap">
                      {formatSessionDateTime(session.expiresAt)}
                    </span>
                  </td>
                  <td className="num" data-label="Action">
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => setTarget(session)}
                    >
                      {session.isCurrent ? "Sign out" : "Revoke"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <ConfirmDialog
        open={!!target}
        title={
          target?.isCurrent
            ? "Sign out of this device?"
            : "Revoke this session?"
        }
        description={
          target?.isCurrent
            ? "You will be signed out here."
            : "The device will lose access when it next makes a request."
        }
        confirmLabel={target?.isCurrent ? "Sign out" : "Revoke session"}
        busy={busy}
        onConfirm={revoke}
        onCancel={() => setTarget(null)}
      />

      <ConfirmDialog
        open={confirmAll}
        title="Sign out of every session?"
        description="All refresh sessions for your account are revoked and every connected device is disconnected. You will be signed out here too."
        confirmLabel="Sign out everywhere"
        busy={busy}
        requireText="EVERYWHERE"
        onConfirm={() => void revokeAll()}
        onCancel={() => setConfirmAll(false)}
      />
    </>
  );
}
