import { Link, useSearchParams } from "react-router-dom";
import { useApiData } from "@/hooks/useApiData";
import { useFinancialUpdate } from "@/hooks/useFinancialUpdate";
import { accountsApi } from "@/services/accounts.api";
import { transactionsApi } from "@/services/transactions.api";
import { EmptyState } from "@/components/ui/StateViews";
import { TransactionStatus } from "@/components/ui/StatusBadge";
import { toClientError } from "@/lib/errors";
import { formatDateTime, titleCaseEnum } from "@/lib/format";
import { formatSignedMoney } from "@/lib/money";
import {
  TRANSACTION_STATUSES,
  TRANSACTION_TYPES,
  type TransactionListParams,
} from "@/types/transaction";

export function TransactionsPage() {
  const [params, setParams] = useSearchParams();
  const accounts = useApiData(
    () => accountsApi.list().then((data) => data.accounts),
    [],
  );

  const page = Math.max(1, Number(params.get("page") ?? "1") || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number(params.get("limit") ?? "50") || 50),
  );
  const type = params.get("type") ?? "";
  const status = params.get("status") ?? "";
  const accountId = params.get("accountId") ?? "";
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";

  const invalidDateRange = Boolean(from && to && from > to);
  const query: TransactionListParams = {
    page,
    limit,
    ...(TRANSACTION_TYPES.includes(type as never)
      ? { type: type as TransactionListParams["type"] }
      : {}),
    ...(TRANSACTION_STATUSES.includes(status as never)
      ? { status: status as TransactionListParams["status"] }
      : {}),
    ...(accountId ? { accountId } : {}),
    ...(from && !invalidDateRange ? { from } : {}),
    ...(to && !invalidDateRange ? { to } : {}),
  };

  const key = JSON.stringify(query);
  const data = useApiData(() => transactionsApi.list(query), [key]);
  const { data: payload, loading, error, reload } = data;
  useFinancialUpdate(accounts.reload, reload);
  const rows = payload?.transactions ?? [];

  function setFilter(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    next.delete("page");
    setParams(next, { replace: true });
  }

  function goToPage(nextPage: number) {
    const next = new URLSearchParams(params);
    next.set("page", String(nextPage));
    setParams(next);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Transactions</h1>
          <p className="page-sub">
            Every entry that touched your accounts, newest first.
          </p>
        </div>
      </div>

      <section className="panel panel-tight">
        <div>
          <div className="filter-grid">
            <div className="field">
              <label htmlFor="filter-type">Type</label>
              <select
                id="filter-type"
                value={type}
                onChange={(event) => setFilter("type", event.target.value)}
              >
                <option value="">All types</option>
                {TRANSACTION_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {titleCaseEnum(value)}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="filter-status">Status</label>
              <select
                id="filter-status"
                value={status}
                onChange={(event) => setFilter("status", event.target.value)}
              >
                <option value="">All statuses</option>
                {TRANSACTION_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="filter-account">Account</label>
              <select
                id="filter-account"
                value={accountId}
                onChange={(event) => setFilter("accountId", event.target.value)}
              >
                <option value="">All my accounts</option>
                {accounts.data?.map((account) => (
                  <option key={account.id} value={account.id}>
                    {titleCaseEnum(account.accountType)},{" "}
                    {account.accountNumber}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="filter-limit">Rows per page</label>
              <select
                id="filter-limit"
                value={limit}
                onChange={(event) => setFilter("limit", event.target.value)}
              >
                {[25, 50, 100].map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="filter-from">From date</label>
              <input
                id="filter-from"
                type="date"
                value={from}
                aria-invalid={invalidDateRange || undefined}
                aria-describedby={
                  invalidDateRange ? "date-range-error" : undefined
                }
                onChange={(event) => setFilter("from", event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="filter-to">To date</label>
              <input
                id="filter-to"
                type="date"
                value={to}
                aria-invalid={invalidDateRange || undefined}
                aria-describedby={
                  invalidDateRange ? "date-range-error" : undefined
                }
                onChange={(event) => setFilter("to", event.target.value)}
              />
            </div>
          </div>
          {invalidDateRange ? (
            <p id="date-range-error" className="field-error" role="alert">
              From date must be on or before To date.
            </p>
          ) : null}
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setParams(new URLSearchParams())}
            >
              Clear filters
            </button>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Ledger</h2>
          <span className="section-note">
            {payload
              ? `${payload.pagination.total} matching transactions`
              : "Loading"}
          </span>
        </div>

        {loading ? (
          <div aria-busy="true">
            <span className="skeleton" style={{ width: "100%" }} />
          </div>
        ) : error ? (
          <div className="empty" role="alert">
            <p className="empty-title">Transactions could not be loaded</p>
            <p>{toClientError(error).message}</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={reload}
            >
              Try again
            </button>
          </div>
        ) : !rows.length ? (
          <EmptyState
            title="No transactions match these filters"
            description="Clear a filter to see more activity, or make a transfer to create an entry."
            action={
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setParams(new URLSearchParams())}
              >
                Clear filters
              </button>
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table" data-cards="true">
                <thead>
                  <tr>
                    <th scope="col">Transaction</th>
                    <th scope="col">Account ids</th>
                    <th scope="col">Date</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="num">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((transaction) => (
                    <tr key={transaction.id} data-clickable="true">
                      <td data-label="Transaction">
                        <Link
                          className="row-title"
                          to={`/app/transactions/${transaction.id}`}
                        >
                          {titleCaseEnum(transaction.type)}
                        </Link>
                        <span className="row-sub">
                          {transaction.description || "No description"}
                        </span>
                      </td>
                      <td className="mono-id" data-label="Account ids">
                        {transaction.fromAccount.slice(-6)} →{" "}
                        {transaction.toAccount.slice(-6)}
                      </td>
                      <td data-label="Date">
                        {formatDateTime(transaction.createdAt)}
                      </td>
                      <td data-label="Status">
                        <TransactionStatus status={transaction.status} />
                      </td>
                      <td className="num" data-label="Amount">
                        {formatSignedMoney(transaction.amountMinor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="row-between" style={{ marginTop: "16px" }}>
              <span className="small muted">
                Page {page} of{" "}
                {Math.max(
                  1,
                  Math.ceil((payload?.pagination.total ?? 0) / limit),
                )}
              </span>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page <= 1}
                  onClick={() => goToPage(page - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={!payload?.pagination.hasMore}
                  onClick={() => goToPage(page + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </>
  );
}
