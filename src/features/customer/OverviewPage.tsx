import { Link } from "react-router-dom";
import { ArrowLeftRight, FileCheck2, Plus } from "lucide-react";
import { useApiData } from "@/hooks/useApiData";
import { useFinancialUpdate, useKycUpdate } from "@/hooks/useFinancialUpdate";
import { accountsApi } from "@/services/accounts.api";
import { transactionsApi } from "@/services/transactions.api";
import { kycApi } from "@/services/kyc.api";
import { AsyncRegion } from "@/components/ui/StateViews";
import { RevealValue } from "@/components/ui/RevealValue";
import {
  AccountStatus,
  KycStatus,
  TransactionStatus,
} from "@/components/ui/StatusBadge";
import { useAuth } from "@/contexts/auth-context";
import { formatDateTime, titleCaseEnum } from "@/lib/format";
import { formatMoney, formatSignedMoney } from "@/lib/money";
import { isSubmittedKyc } from "@/types/kyc";

export function OverviewPage() {
  const { user } = useAuth();
  const accounts = useApiData(
    () => accountsApi.list().then((data) => data.accounts),
    [],
  );
  const recent = useApiData(
    () => transactionsApi.list({ limit: 8 }).then((data) => data.transactions),
    [],
  );
  const kyc = useApiData(() => kycApi.status().then((data) => data.kyc), []);
  useFinancialUpdate(accounts.reload, recent.reload, kyc.reload);
  useKycUpdate(kyc.reload);

  const list = accounts.data ?? [];
  const totalMinor = list.reduce(
    (sum, account) => sum + account.balance.availableBalanceMinor,
    0,
  );
  const activeCount = list.filter(
    (account) => account.status === "ACTIVE",
  ).length;
  const primary = list.find((account) => account.isPrimary) ?? list[0];
  const kycState =
    kyc.data && isSubmittedKyc(kyc.data) ? kyc.data.status : "NOT_SUBMITTED";

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">
            Good to see you, {user?.name?.split(" ")[0]}.
          </h1>
          <p className="page-sub">
            Your position across all accounts, with the latest ledger entries
            below.
          </p>
        </div>
        <div className="page-actions">
          <Link to="/app/transfer" className="btn btn-secondary">
            <ArrowLeftRight size={16} aria-hidden="true" />
            Transfer money
          </Link>
          <Link to="/app/accounts/new" className="btn btn-primary">
            <Plus size={16} aria-hidden="true" />
            Open account
          </Link>
        </div>
      </div>

      <div className="stat-row">
        <div className="stat">
          <div className="stat-value">
            <RevealValue revealKey="balance" value={formatMoney(totalMinor)} />
          </div>
          <div className="stat-label">
            Available across {list.length} account{list.length === 1 ? "" : "s"}
          </div>
        </div>
        <div className="stat">
          <div className="stat-value">{activeCount}</div>
          <div className="stat-label">Active accounts</div>
        </div>
        <div className="stat">
          <div className="stat-value sm">
            {primary ? (
              <RevealValue
                revealKey="account-number"
                value={primary.accountNumber}
              />
            ) : (
              "—"
            )}
          </div>
          <div className="stat-label">
            {primary
              ? `Primary, ${titleCaseEnum(primary.accountType)}`
              : "No primary account yet"}
          </div>
        </div>
        <div className="stat">
          <div className="stat-value">
            {kyc.loading ? (
              <span className="skeleton" style={{ width: 60 }} />
            ) : (
              <KycStatus status={kycState} />
            )}
          </div>
          <div className="stat-label">KYC status</div>
        </div>
      </div>

      <div className="split split-action-first">
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Recent ledger</h2>
            <Link className="section-note" to="/app/transactions">
              All transactions
            </Link>
          </div>
          <AsyncRegion
            loading={recent.loading}
            error={recent.error}
            isEmpty={!recent.data?.length}
            onRetry={recent.reload}
            empty={
              <div className="empty">
                <p className="empty-title">No transactions yet</p>
                <p>
                  Deposits, transfers and withdrawals will appear here with
                  their ledger entries.
                </p>
              </div>
            }
          >
            <div className="table-wrap">
              <table className="data-table" data-cards="true">
                <caption>Latest activity across your accounts</caption>
                <thead>
                  <tr>
                    <th scope="col">Transaction</th>
                    <th scope="col">Date</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="num">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {recent.data?.map((transaction) => (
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
          </AsyncRegion>
        </section>

        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Your accounts</h2>
            <Link className="section-note" to="/app/accounts">
              Manage
            </Link>
          </div>
          <AsyncRegion
            loading={accounts.loading}
            error={accounts.error}
            isEmpty={!list.length}
            onRetry={accounts.reload}
            empty={
              <div className="empty">
                <p className="empty-title">No accounts opened</p>
                <p>
                  Open an account to start banking. Verification follows account
                  creation.
                </p>
                <Link
                  to="/app/accounts/new"
                  className="btn btn-secondary btn-sm"
                >
                  Open account
                </Link>
              </div>
            }
          >
            <ul className="link-list">
              {list.map((account) => (
                <li key={account.id}>
                  <Link to={`/app/accounts/${account.id}`}>
                    <span>
                      <strong>{titleCaseEnum(account.accountType)}</strong>
                      <span className="row-sub">
                        <RevealValue
                          revealKey="account-number"
                          value={account.accountNumber}
                        />
                        , {account.bank.branchName}
                      </span>
                    </span>
                    <span className="num">
                      <RevealValue
                        revealKey="balance"
                        value={formatMoney(
                          account.balance.availableBalanceMinor,
                        )}
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </AsyncRegion>

          <div className="panel stack" style={{ marginTop: "24px" }}>
            <div className="row-between">
              <strong>KYC verification</strong>
              {kyc.data ? <KycStatus status={kyc.data.status} /> : null}
            </div>
            <p className="small muted">
              {list.length === 0
                ? "Open an account first, then complete KYC."
                : "Submit your PAN and address details to activate your accounts."}
            </p>
            {list.length === 0 ? (
              <Link to="/app/accounts/new" className="btn btn-secondary btn-sm">
                <FileCheck2 size={16} aria-hidden="true" />
                Open account
              </Link>
            ) : (
              <Link to="/app/kyc" className="btn btn-secondary btn-sm">
                <FileCheck2 size={16} aria-hidden="true" />
                View KYC
              </Link>
            )}
          </div>
        </section>
      </div>

      {list.length ? (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Account status</h2>
          </div>
          <div className="table-wrap">
            <table className="data-table" data-cards="true">
              <thead>
                <tr>
                  <th scope="col">Account</th>
                  <th scope="col">Branch</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="num">
                    Available
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.map((account) => (
                  <tr key={account.id}>
                    <td data-label="Account">
                      {titleCaseEnum(account.accountType)}{" "}
                      <span className="row-sub">
                        <RevealValue
                          revealKey="account-number"
                          value={account.accountNumber}
                        />
                      </span>
                    </td>
                    <td data-label="Branch">
                      {account.bank.bankName}, {account.bank.branchName}
                    </td>
                    <td data-label="Status">
                      <AccountStatus status={account.status} />
                    </td>
                    <td className="num" data-label="Available">
                      <RevealValue
                        revealKey="balance"
                        value={formatMoney(
                          account.balance.availableBalanceMinor,
                        )}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </>
  );
}
