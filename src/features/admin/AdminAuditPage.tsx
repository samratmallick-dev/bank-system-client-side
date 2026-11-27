import { useSearchParams } from "react-router-dom";
import { useApiData } from "@/hooks/useApiData";
import { useAdminDataUpdate } from "@/hooks/useFinancialUpdate";
import { adminApi } from "@/services/admin.api";
import { toClientError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";

export function AdminAuditPage() {
  const [params, setParams] = useSearchParams();
  const action = params.get("action") ?? "";
  const targetType = params.get("targetType") ?? "";
  const key = `${action}|${targetType}`;
  const logs = useApiData(
    () =>
      adminApi
        .audit({
          ...(action ? { action } : {}),
          ...(targetType ? { targetType } : {}),
        })
        .then((data) => data.auditLogs),
    [key],
  );
  useAdminDataUpdate(logs.reload);

  function setFilter(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Audit log</h1>
          <p className="page-sub">
            Administrative, customer and system actions, newest first. The
            server returns up to 100 entries.
          </p>
        </div>
      </div>

      <section className="panel panel-tight">
        <div className="form-grid">
          <div className="field">
            <label htmlFor="audit-action">Action</label>
            <input
              id="audit-action"
              value={action}
              onChange={(event) => setFilter("action", event.target.value)}
              placeholder="KYC.APPROVED"
            />
            <span className="field-help">
              Exact match, for example ACCOUNT.ACTIVATED.
            </span>
          </div>
          <div className="field">
            <label htmlFor="audit-target">Target type</label>
            <input
              id="audit-target"
              value={targetType}
              onChange={(event) => setFilter("targetType", event.target.value)}
              placeholder="BankAccount"
            />
            <span className="field-help">
              Exact match on the target model name.
            </span>
          </div>
        </div>
      </section>

      <section className="section" style={{ marginTop: 0 }}>
        <div className="section-head">
          <h2 className="section-title">Entries</h2>
          <span className="section-note">
            {logs.data?.length ?? 0} returned
          </span>
        </div>
        {logs.loading ? (
          <span className="skeleton" style={{ width: "100%" }} />
        ) : null}
        {logs.error ? (
          <div className="empty" role="alert">
            <p className="empty-title">Audit log could not be loaded</p>
            <p>{toClientError(logs.error).message}</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={logs.reload}
            >
              Try again
            </button>
          </div>
        ) : null}
        {logs.data && !logs.data.length ? (
          <div className="empty">
            <p className="empty-title">No matching entries</p>
            <p>Clear a filter to see more of the log.</p>
          </div>
        ) : null}
        {logs.data && logs.data.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Time</th>
                  <th scope="col">Action</th>
                  <th scope="col">Target</th>
                  <th scope="col">Actor</th>
                  <th scope="col">Outcome</th>
                  <th scope="col">Request id</th>
                </tr>
              </thead>
              <tbody>
                {logs.data.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatDateTime(entry.createdAt)}</td>
                    <td>{entry.action}</td>
                    <td>
                      {entry.targetType}
                      <span className="row-sub">
                        {entry.targetId?.slice(-8) ?? "—"}
                      </span>
                    </td>
                    <td>{entry.actorRole}</td>
                    <td>{entry.outcome}</td>
                    <td className="mono-id">{entry.requestId ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </>
  );
}