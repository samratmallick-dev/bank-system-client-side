import { Link } from "react-router-dom";
import {
  useAdminReconciliationUpdate,
  useAdminTransactionUpdate,
} from "@/hooks/useFinancialUpdate";
import { useApiData } from "@/hooks/useApiData";
import { adminApi } from "@/services/admin.api";
import { ErrorState } from "@/components/ui/StateViews";
import { formatMoney, formatSignedMoney } from "@/lib/money";

export function AdminReconciliationPage() {
  const reconciliation = useApiData(
    () => adminApi.reconcile().then((data) => data.reconciliation),
    [],
  );
  useAdminReconciliationUpdate(reconciliation.reload);
  useAdminTransactionUpdate(reconciliation.reload);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Reconciliation</h1>
          <p className="page-sub">
            The server compares internal ledger totals against bank-side totals.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={reconciliation.reload}
          disabled={reconciliation.loading}
        >
          Refresh
        </button>
      </div>

      {reconciliation.error ? (
        <ErrorState
          error={reconciliation.error}
          onRetry={reconciliation.reload}
        />
      ) : null}
      {reconciliation.loading ? (
        <span className="skeleton" style={{ width: "100%" }} />
      ) : null}

      {reconciliation.data ? (
        <>
          <div className="stat-row">
            <div className="stat">
              <div className="stat-value">
                {reconciliation.data.balanced ? "Balanced" : "Out of balance"}
              </div>
              <div className="stat-label">Ledger state</div>
            </div>
            <div className="stat">
              <div className="stat-value sm">
                {formatMoney(reconciliation.data.internalBalanceMinor)}
              </div>
              <div className="stat-label">Internal balance</div>
            </div>
            <div className="stat">
              <div className="stat-value sm">
                {formatMoney(reconciliation.data.bankBalanceMinor)}
              </div>
              <div className="stat-label">Bank balance</div>
            </div>
            <div className="stat">
              <div className="stat-value sm">
                {formatSignedMoney(reconciliation.data.differenceMinor)}
              </div>
              <div className="stat-label">Difference</div>
            </div>
          </div>

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">How the difference is computed</h2>
            </div>
            <div className="panel panel-tight">
              <p className="small">
                The API defines <strong>difference</strong> as internal balance
                plus bank balance. A difference of zero means the two sides
                match. Individual accounts can be reconciled from account
                inspection.
              </p>
              <p className="small muted" style={{ marginTop: "8px" }}>
                <Link to="/admin/accounts">Go to account inspection</Link>
              </p>
            </div>
          </section>
        </>
      ) : null}
    </>
  );
}
