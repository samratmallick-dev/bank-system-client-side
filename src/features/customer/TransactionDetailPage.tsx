import { Link, useParams } from "react-router-dom";
import { useApiData } from "@/hooks/useApiData";
import { useFinancialUpdate } from "@/hooks/useFinancialUpdate";
import { transactionsApi } from "@/services/transactions.api";
import { ErrorState } from "@/components/ui/StateViews";
import { TransactionStatus } from "@/components/ui/StatusBadge";
import { formatDateTime, titleCaseEnum } from "@/lib/format";
import { formatMoney, formatSignedMoney } from "@/lib/money";

export function TransactionDetailPage() {
  const { id = "" } = useParams();
  const transaction = useApiData(() => transactionsApi.get(id), [id]);
  const ledger = useApiData(
    () => transactionsApi.ledger(id).then((data) => data.ledgerEntries),
    [id],
  );

  useFinancialUpdate(() => void console.log("Financial update received"));

  if (transaction.error)
    return (
      <ErrorState error={transaction.error} onRetry={transaction.reload} />
    );
  const item = transaction.data?.transaction;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Transaction detail</h1>
          <p className="page-sub">
            {item
              ? `${titleCaseEnum(item.type)} recorded ${formatDateTime(item.createdAt)}`
              : "Loading transaction"}
          </p>
        </div>
        {item ? <TransactionStatus status={item.status} /> : null}
      </div>

      {item ? (
        <>
          <div className="stat-row">
            <div className="stat">
              <div className="stat-value">{formatMoney(item.amountMinor)}</div>
              <div className="stat-label">Amount in {item.currency}</div>
            </div>
            <div className="stat">
              <div className="stat-value sm">{item.description || "—"}</div>
              <div className="stat-label">Description</div>
            </div>
            <div className="stat">
              <div className="stat-value sm">
                {item.reference || item.idempotencyKey}
              </div>
              <div className="stat-label">Reference</div>
            </div>
          </div>

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Record</h2>
            </div>
            <dl className="definition-grid">
              <div>
                <dt>Transaction id</dt>
                <dd className="mono-id">{item.id}</dd>
              </div>
              <div>
                <dt>Type</dt>
                <dd>{titleCaseEnum(item.type)}</dd>
              </div>
              <div>
                <dt>From account</dt>
                <dd className="mono-id">
                  {item.fromAccount} ({item.fromAccountKind})
                </dd>
              </div>
              <div>
                <dt>To account</dt>
                <dd className="mono-id">
                  {item.toAccount} ({item.toAccountKind})
                </dd>
              </div>
              <div>
                <dt>Initiated by</dt>
                <dd className="mono-id">{item.initiatedBy}</dd>
              </div>
              <div>
                <dt>Idempotency key</dt>
                <dd className="mono-id">{item.idempotencyKey}</dd>
              </div>
              <div>
                <dt>Completed at</dt>
                <dd>
                  {item.completedAt ? formatDateTime(item.completedAt) : "—"}
                </dd>
              </div>
              <div>
                <dt>Failure reason</dt>
                <dd>{item.failureReason ?? "—"}</dd>
              </div>
              {item.reversalOf ? (
                <div>
                  <dt>Reversal of</dt>
                  <dd className="mono-id">{item.reversalOf}</dd>
                </div>
              ) : null}
            </dl>
          </section>
        </>
      ) : null}

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Double-entry ledger</h2>
        </div>
        {ledger.loading ? (
          <span className="skeleton" style={{ width: "100%" }} />
        ) : null}
        {ledger.error ? (
          <ErrorState error={ledger.error} onRetry={ledger.reload} />
        ) : null}
        {ledger.data && !ledger.data.length ? (
          <div className="empty">
            <p className="empty-title">No ledger entries returned</p>
            <p>This transaction has no posted legs visible to your account.</p>
          </div>
        ) : null}
        {ledger.data && ledger.data.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Account</th>
                  <th scope="col">Direction</th>
                  <th scope="col">Description</th>
                  <th scope="col" className="num">
                    Amount
                  </th>
                  <th scope="col" className="num">
                    Balance after
                  </th>
                </tr>
              </thead>
              <tbody>
                {ledger.data.map((entry) => (
                  <tr key={entry.id}>
                    <td className="mono-id">
                      {entry.accountId.slice(-8)}{" "}
                      <span className="row-sub">{entry.accountKind}</span>
                    </td>
                    <td>{entry.direction}</td>
                    <td>
                      {titleCaseEnum(entry.type)}
                      <span className="row-sub">
                        {entry.description || "—"}
                      </span>
                    </td>
                    <td className="num">
                      {formatSignedMoney(
                        entry.direction === "DEBIT"
                          ? -entry.amountMinor
                          : entry.amountMinor,
                      )}
                    </td>
                    <td className="num">
                      {formatMoney(entry.balanceAfterMinor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <p className="small muted">
        <Link to="/app/transactions">Back to all transactions</Link>
      </p>
    </>
  );
}
