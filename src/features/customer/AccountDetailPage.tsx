import { Link, useParams } from "react-router-dom";
import { ArrowLeftRight, Settings2 } from "lucide-react";
import { useApiData } from "@/hooks/useApiData";
import { useFinancialUpdate } from "@/hooks/useFinancialUpdate";
import { accountsApi } from "@/services/accounts.api";
import { AsyncRegion } from "@/components/ui/StateViews";
import { AccountStatus } from "@/components/ui/StatusBadge";
import { ErrorState } from "@/components/ui/StateViews";
import { RevealValue } from "@/components/ui/RevealValue";
import { formatDate, formatDateTime, titleCaseEnum } from "@/lib/format";
import { formatMoney, formatSignedMoney } from "@/lib/money";

export function AccountDetailPage() {
  const { id = "" } = useParams();
  const account = useApiData(() => accountsApi.get(id), [id]);
  const balance = useApiData(() => accountsApi.balance(id), [id]);
  const ledger = useApiData(
    () => accountsApi.ledger(id).then((data) => data.ledgerEntries),
    [id],
  );
  const preview = useApiData(
    () => accountsApi.closurePreview(id).then((data) => data.preview),
    [id],
  );
  useFinancialUpdate(
    account.reload,
    balance.reload,
    ledger.reload,
    preview.reload,
  );

  if (account.error)
    return <ErrorState error={account.error} onRetry={account.reload} />;

  const item = account.data?.account;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">
            {item ? titleCaseEnum(item.accountType) : "Account"}
          </h1>
          <p className="page-sub">
            {item ? (
              <>
                <RevealValue
                  revealKey="account-number"
                  value={item.accountNumber}
              />{" "}
                at {item.bank.bankName}, {item.bank.branchName}
              </>
            ) : (
              "Loading account details"
            )}
          </p>
        </div>
        <div className="page-actions">
          {item ? <AccountStatus status={item.status} /> : null}
          <Link
            to={`/app/accounts/${id}/settings`}
            className="btn btn-secondary"
          >
            <Settings2 size={16} aria-hidden="true" />
            Settings
          </Link>
          <Link to="/app/transfer" className="btn btn-primary">
            <ArrowLeftRight size={16} aria-hidden="true" />
            Transfer
          </Link>
        </div>
      </div>

      <div className="stat-row">
        <div className="stat">
          <div className="stat-value">
            {balance.data ? (
              <RevealValue
                revealKey="balance"
                value={formatMoney(balance.data.balance.availableBalanceMinor)}
              />
            ) : (
              "…"
            )}
          </div>
          <div className="stat-label">Available balance</div>
        </div>
        <div className="stat">
          <div className="stat-value sm">
            {balance.data ? (
              <RevealValue
                revealKey="balance"
                value={formatMoney(balance.data.balance.ledgerBalanceMinor)}
              />
            ) : (
              "…"
            )}
          </div>
          <div className="stat-label">Ledger balance</div>
        </div>
        <div className="stat">
          <div className="stat-value sm">
            {balance.data ? (
              <RevealValue
                revealKey="balance"
                value={formatMoney(balance.data.balance.pendingDebitMinor)}
              />
            ) : (
              "…"
            )}
          </div>
          <div className="stat-label">Pending debits</div>
        </div>
        <div className="stat">
          <div className="stat-value sm">
            {balance.data?.reconciled ? "Balanced" : "Check"}
          </div>
          <div className="stat-label">Ledger reconciliation</div>
        </div>
      </div>

      <div className="split">
        <section className="section" style={{ marginTop: 0 }}>
          <div className="section-head">
            <h2 className="section-title">Ledger entries</h2>
            <span className="section-note">Latest 50 entries</span>
          </div>
          <AsyncRegion
            loading={ledger.loading}
            error={ledger.error}
            isEmpty={!ledger.data?.length}
            onRetry={ledger.reload}
            empty={
              <div className="empty">
                <p className="empty-title">No ledger entries</p>
                <p>
                  Entries are written when money moves into or out of this
                  account.
                </p>
              </div>
            }
          >
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Description</th>
                    <th scope="col">Direction</th>
                    <th scope="col" className="num">
                      Amount
                    </th>
                    <th scope="col" className="num">
                      Balance after
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.data?.map((entry) => (
                    <tr key={entry.id}>
                      <td>{formatDateTime(entry.createdAt)}</td>
                      <td>
                        {titleCaseEnum(entry.type)}
                        <span className="row-sub">
                          {entry.description || "No description"}
                        </span>
                      </td>
                      <td>{entry.direction}</td>
                      <td className="num">
                        {formatSignedMoney(
                          entry.direction === "DEBIT"
                            ? -entry.amountMinor
                            : entry.amountMinor,
                        )}
                      </td>
                      <td className="num">
                        <RevealValue
                          revealKey="balance"
                          value={formatMoney(entry.balanceAfterMinor)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AsyncRegion>
        </section>

        <div>
          <section className="section" style={{ marginTop: 0 }}>
            <div className="section-head">
              <h2 className="section-title">Account record</h2>
            </div>
            <dl className="definition-grid">
              <div>
                <dt>Holder</dt>
                <dd>{item?.accountHolder.fullName ?? "—"}</dd>
              </div>
              <div>
                <dt>Account number</dt>
                <dd>
                  {item ? (
                    <RevealValue
                      revealKey="account-number"
                      value={item.accountNumber}
                    />
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt>IFSC</dt>
                <dd>{item?.bank.ifscCode ?? "—"}</dd>
              </div>
              <div>
                <dt>Branch</dt>
                <dd>{item?.bank.branchName ?? "—"}</dd>
              </div>
              <div>
                <dt>Opened</dt>
                <dd>{item ? formatDate(item.openedAt) : "—"}</dd>
              </div>
              <div>
                <dt>Currency</dt>
                <dd>{item?.currency ?? "INR"}</dd>
              </div>
              <div>
                <dt>Primary</dt>
                <dd>{item?.isPrimary ? "Yes" : "No"}</dd>
              </div>
              <div>
                <dt>KYC verified</dt>
                <dd>
                  {item?.kycVerifiedAt
                    ? formatDate(item.kycVerifiedAt)
                    : "Not yet"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Closure preview</h2>
            </div>
            <div className="panel panel-tight">
              <dl className="definition-grid">
                <div>
                  <dt>Gross balance</dt>
                  <dd>
                    {preview.data ? (
                      <RevealValue
                        revealKey="balance"
                        value={formatMoney(preview.data.grossMinor)}
                      />
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Early closure penalty</dt>
                  <dd>
                    {preview.data ? (
                      <RevealValue
                        revealKey="balance"
                        value={formatMoney(preview.data.penaltyMinor)}
                      />
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Net payout</dt>
                  <dd>
                    {preview.data ? (
                      <RevealValue
                        revealKey="balance"
                        value={formatMoney(preview.data.netPayoutMinor)}
                      />
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Maturity date</dt>
                  <dd>
                    {preview.data?.maturityDate
                      ? formatDate(preview.data.maturityDate)
                      : "Not applicable"}
                  </dd>
                </div>
              </dl>
              <p className="small muted" style={{ marginTop: "12px" }}>
                This is a preview only. Account closure is processed by bank
                administration.
              </p>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
