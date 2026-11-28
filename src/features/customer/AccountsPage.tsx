import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { useApiData } from "@/hooks/useApiData";
import { useFinancialUpdate } from "@/hooks/useFinancialUpdate";
import { accountsApi } from "@/services/accounts.api";
import { AsyncRegion } from "@/components/ui/StateViews";
import { AccountStatus } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/StateViews";
import { RevealValue } from "@/components/ui/RevealValue";
import { formatDate, titleCaseEnum } from "@/lib/format";
import { formatMoney } from "@/lib/money";

export function AccountsPage() {
  const accounts = useApiData(
    () => accountsApi.list().then((data) => data.accounts),
    [],
  );
  useFinancialUpdate(accounts.reload);
  const list = accounts.data ?? [];

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">My accounts</h1>
          <p className="page-sub">
            Balances, statuses and the account details behind them.
          </p>
        </div>
        <div className="page-actions">
          <Link to="/app/accounts/new" className="btn btn-primary">
            <Plus size={16} aria-hidden="true" />
            Open account
          </Link>
        </div>
      </div>

      <AsyncRegion
        loading={accounts.loading}
        error={accounts.error}
        isEmpty={!list.length}
        onRetry={accounts.reload}
        empty={
          <EmptyState
            title="No accounts yet"
            description="Opening an account is the first step. Verification is required before it becomes active."
            action={
              <Link to="/app/accounts/new" className="btn btn-secondary btn-sm">
                Open an account
              </Link>
            }
          />
        }
      >
        <div className="table-wrap">
          <table className="data-table" data-cards="true">
            <caption>
              {list.length} account{list.length === 1 ? "" : "s"} on your
              profile
            </caption>
            <thead>
              <tr>
                <th scope="col">Account</th>
                <th scope="col">Branch and IFSC</th>
                <th scope="col">Status</th>
                <th scope="col">Opened</th>
                <th scope="col" className="num">
                  Available balance
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((account) => (
                <tr key={account.id} data-clickable="true">
                  <td data-label="Account">
                    <Link
                      className="row-title"
                      to={`/app/accounts/${account.id}`}
                    >
                      {titleCaseEnum(account.accountType)}
                    </Link>
                    <span className="row-sub">
                      <RevealValue
                        revealKey="account-number"
                        value={account.accountNumber}
                      />
                    </span>
                    {account.isPrimary ? (
                      <span className="row-sub">Primary account</span>
                    ) : null}
                  </td>
                  <td data-label="Branch and IFSC">
                    {account.bank.bankName}, {account.bank.branchName}
                    <span className="row-sub">{account.bank.ifscCode}</span>
                  </td>
                  <td data-label="Status">
                    <AccountStatus status={account.status} />
                  </td>
                  <td data-label="Opened">{formatDate(account.openedAt)}</td>
                  <td className="num" data-label="Available balance">
                    <RevealValue
                      revealKey="balance"
                      value={formatMoney(account.balance.availableBalanceMinor)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AsyncRegion>
    </>
  );
}
