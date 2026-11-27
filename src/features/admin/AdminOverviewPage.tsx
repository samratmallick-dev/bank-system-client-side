import { Link } from "react-router-dom";
import { useApiData } from "@/hooks/useApiData";
import {
  useAdminDataUpdate,
  useAdminKycUpdate,
  useAdminReconciliationUpdate,
  useAdminTransactionUpdate,
  useAdminWebhookUpdate,
} from "@/hooks/useFinancialUpdate";
import { adminApi } from "@/services/admin.api";
import { kycApi } from "@/services/kyc.api";
import { ErrorState } from "@/components/ui/StateViews";
import { formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/format";

export function AdminOverviewPage() {
  const reconciliation = useApiData(
    () => adminApi.reconcile().then((data) => data.reconciliation),
    [],
  );
  const pending = useApiData(
    () => kycApi.pending().then((data) => data.applications),
    [],
  );
  const dead = useApiData(
    () => adminApi.deadLetters().then((data) => data.events),
    [],
  );
  const audit = useApiData(
    () => adminApi.audit().then((data) => data.auditLogs),
    [],
  );
  useAdminKycUpdate(pending.reload);
  useAdminTransactionUpdate(reconciliation.reload);
  useAdminReconciliationUpdate(reconciliation.reload);
  useAdminWebhookUpdate(dead.reload);
  useAdminDataUpdate(audit.reload);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Operations overview</h1>
          <p className="page-sub">
            Work waiting on the desk, with the ledger balance check alongside
            it.
          </p>
        </div>
        <Link to="/admin/kyc" className="btn btn-primary">
          Review KYC queue
        </Link>
      </div>

      <div className="stat-row">
        <div className="stat">
          <div className="stat-value">{pending.data?.length ?? "…"}</div>
          <div className="stat-label">KYC applications awaiting review</div>
        </div>
        <div className="stat">
          <div className="stat-value sm">
            {reconciliation.data?.balanced ? "Balanced" : "Needs attention"}
          </div>
          <div className="stat-label">Ledger reconciliation</div>
        </div>
        <div className="stat">
          <div className="stat-value sm">
            {formatMoney(Math.abs(reconciliation.data?.differenceMinor ?? 0))}
          </div>
          <div className="stat-label">Absolute reconciliation difference</div>
        </div>
        <div className="stat">
          <div className="stat-value">{dead.data?.length ?? "…"}</div>
          <div className="stat-label">Webhooks in dead letter</div>
        </div>
      </div>

      <div className="split">
        <section className="section" style={{ marginTop: 0 }}>
          <div className="section-head">
            <h2 className="section-title">Recent audit entries</h2>
            <Link className="section-note" to="/admin/audit">
              All entries
            </Link>
          </div>
          {audit.loading ? (
            <span className="skeleton" style={{ width: "100%" }} />
          ) : null}
          {audit.error ? (
            <ErrorState error={audit.error} onRetry={audit.reload} />
          ) : null}
          {audit.data && !audit.data.length ? (
            <div className="empty">
              <p className="empty-title">No audit entries</p>
              <p>Administrative actions will be recorded here.</p>
            </div>
          ) : null}
          {audit.data && audit.data.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Time</th>
                    <th scope="col">Action</th>
                    <th scope="col">Actor</th>
                    <th scope="col">Outcome</th>
                  </tr>
                </thead>
                <tbody>
                  {audit.data.slice(0, 12).map((entry) => (
                    <tr key={entry.id}>
                      <td>{formatDateTime(entry.createdAt)}</td>
                      <td>
                        {entry.action}
                        <span className="row-sub">{entry.targetType}</span>
                      </td>
                      <td>{entry.actorRole}</td>
                      <td>{entry.outcome}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>

        <section className="section" style={{ marginTop: 0 }}>
          <div className="section-head">
            <h2 className="section-title">Reconciliation figures</h2>
          </div>
          <div className="panel panel-tight">
            <dl className="definition-grid">
              <div>
                <dt>Internal balance</dt>
                <dd>
                  {reconciliation.data
                    ? formatMoney(reconciliation.data.internalBalanceMinor)
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>Bank balance</dt>
                <dd>
                  {reconciliation.data
                    ? formatMoney(reconciliation.data.bankBalanceMinor)
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>Difference</dt>
                <dd>
                  {reconciliation.data
                    ? formatMoney(reconciliation.data.differenceMinor)
                    : "—"}
                </dd>
              </div>
            </dl>
            <p className="small muted" style={{ marginTop: "12px" }}>
              A balanced ledger has a difference of zero. Figures are computed
              by the server from ledger entries.
            </p>
          </div>
          <div className="section">
            <div className="section-head">
              <h2 className="section-title">Pending KYC</h2>
            </div>
            {pending.data?.length ? (
              <ul className="link-list">
                {pending.data.slice(0, 8).map((application) => (
                  <li key={application.id}>
                    <Link to="/admin/kyc">{application.panMasked}</Link>
                    <span>{application.status.replaceAll("_", " ")}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="small muted">No pending applications.</p>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
