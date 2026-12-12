import { useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Field } from "@/components/ui/Field";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { AccountStatus } from "@/components/ui/StatusBadge";
import { useApiData } from "@/hooks/useApiData";
import {
  useAdminAccountUpdate,
  useAdminTransactionUpdate,
  useFinancialUpdate,
  useKycUpdate,
} from "@/hooks/useFinancialUpdate";
import { useFeedback } from "@/contexts/feedback-context";
import { adminApi } from "@/services/admin.api";
import { accountsApi } from "@/services/accounts.api";
import { accountIdentifier } from "@/schemas/common";
import { toClientError } from "@/lib/errors";
import { newIdempotencyKey, titleCaseEnum } from "@/lib/format";
import { formatDate, formatDateTime } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import type { AdminAccountView } from "@/types/admin";

const lookupSchema = z.object({ accountId: accountIdentifier });
type LookupValues = z.infer<typeof lookupSchema>;

export function AdminAccountsPage() {
  const { success, failure } = useFeedback();
  const [targetId, setTargetId] = useState("");
  const [action, setAction] = useState<"reconcile" | "close" | null>(null);
  const [busy, setBusy] = useState(false);
  const closeKey = useRef(newIdempotencyKey("closure"));

  const form = useForm<LookupValues>({
    resolver: zodResolver(lookupSchema),
    defaultValues: { accountId: "" },
  });

  const account = useApiData<AdminAccountView | null>(
    () =>
      targetId
        ? adminApi.account(targetId).then((data) => data.account)
        : Promise.resolve(null),
    [targetId],
  );
  const preview = useApiData(
    () =>
      targetId
        ? accountsApi.closurePreview(targetId).then((data) => data.preview)
        : Promise.resolve(null),
    [targetId],
  );

  useFinancialUpdate(account.reload, preview.reload);
  useKycUpdate(account.reload, preview.reload);
  useAdminAccountUpdate(account.reload, preview.reload);
  useAdminTransactionUpdate(account.reload, preview.reload);

  async function runAction() {
    if (!targetId || !action) return;
    setBusy(true);
    try {
      if (action === "reconcile") {
        await accountsApi.reconcile(targetId);
        success("Account balance reconciled with the ledger.");
      } else {
        await accountsApi.close(targetId, closeKey.current);
        success("Account closed and payout settled.");
        closeKey.current = newIdempotencyKey("closure");
      }
      setAction(null);
      await account.reload();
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
          <h1 className="page-title">Account inspection</h1>
          <p className="page-sub">
            Look up any account by id or account number, inspect its
            configuration and run administrative actions.
          </p>
        </div>
      </div>

      <section className="panel panel-tight">
        <FormProvider {...form}>
          <form
            onSubmit={form.handleSubmit((values) =>
              setTargetId(values.accountId),
            )}
            noValidate
          >
            <div className="form-grid">
              <Field<LookupValues>
                name="accountId"
                label="Account id or number"
                required
                help="24-character id, or the full account number shown to the customer."
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">
                Inspect account
              </button>
            </div>
          </form>
        </FormProvider>
      </section>

      {account.error ? (
        <div className="form-error" style={{ marginTop: "16px" }} role="alert">
          {toClientError(account.error).message}
        </div>
      ) : null}
      {account.loading ? (
        <span
          className="skeleton"
          style={{ width: "100%", marginTop: "16px" }}
        />
      ) : null}

      {account.data ? (
        <>
          <div className="page-head" style={{ marginTop: "32px" }}>
            <div>
              <h2 className="section-title">
                {titleCaseEnum(account.data.accountType)} account
              </h2>
              <p className="page-sub">
                {account.data.accountNumber} at {account.data.bank.bankName}
              </p>
            </div>
            <div className="page-actions">
              <AccountStatus status={account.data.status} />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setAction("reconcile")}
              >
                Reconcile
              </button>
              {account.data.status !== "CLOSED" ? (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => setAction("close")}
                >
                  Close account
                </button>
              ) : null}
            </div>
          </div>

          <div className="stat-row">
            <div className="stat">
              <div className="stat-value">
                {formatMoney(account.data.balance.availableBalanceMinor)}
              </div>
              <div className="stat-label">Available balance</div>
            </div>
            <div className="stat">
              <div className="stat-value sm">
                {formatMoney(account.data.balance.ledgerBalanceMinor)}
              </div>
              <div className="stat-label">Ledger balance</div>
            </div>
            <div className="stat">
              <div className="stat-value sm">
                {formatMoney(account.data.balance.pendingDebitMinor)}
              </div>
              <div className="stat-label">Pending debits</div>
            </div>
            <div className="stat">
              <div className="stat-value sm">
                {account.data.isPrimary ? "Yes" : "No"}
              </div>
              <div className="stat-label">Primary account</div>
            </div>
          </div>

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Holder and branch</h2>
            </div>
            <dl className="definition-grid">
              <div>
                <dt>Holder</dt>
                <dd>{account.data.accountHolder.fullName}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{account.data.accountHolder.email}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{account.data.accountHolder.phone}</dd>
              </div>
              <div>
                <dt>PAN</dt>
                <dd>
                  {account.data.accountHolder.panNumber ?? "Not recorded"}
                </dd>
              </div>
              <div>
                <dt>Branch</dt>
                <dd>
                  {account.data.bank.branchName}, {account.data.bank.branchCode}
                </dd>
              </div>
              <div>
                <dt>IFSC</dt>
                <dd>{account.data.bank.ifscCode}</dd>
              </div>
              <div>
                <dt>Opened</dt>
                <dd>{formatDate(account.data.openedAt)}</dd>
              </div>
              <div>
                <dt>KYC verified</dt>
                <dd>
                  {account.data.kycVerifiedAt
                    ? formatDateTime(account.data.kycVerifiedAt)
                    : "Not yet"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Product configuration</h2>
            </div>
            <dl className="definition-grid">
              <div>
                <dt>Minimum balance</dt>
                <dd>{formatMoney(account.data.config.minimumBalanceMinor)}</dd>
              </div>
              <div>
                <dt>Overdraft limit</dt>
                <dd>{formatMoney(account.data.config.overdraftLimitMinor)}</dd>
              </div>
              <div>
                <dt>Interest rate (bps)</dt>
                <dd>{account.data.config.interestRateBps}</dd>
              </div>
              {account.data.config.principalMinor !== undefined ? (
                <div>
                  <dt>Principal</dt>
                  <dd>{formatMoney(account.data.config.principalMinor)}</dd>
                </div>
              ) : null}
              {account.data.config.tenureMonths !== undefined ? (
                <div>
                  <dt>Tenure</dt>
                  <dd>{account.data.config.tenureMonths} months</dd>
                </div>
              ) : null}
              {account.data.config.installmentMinor !== undefined ? (
                <div>
                  <dt>Installment</dt>
                  <dd>{formatMoney(account.data.config.installmentMinor)}</dd>
                </div>
              ) : null}
              {account.data.config.maturityDate ? (
                <div>
                  <dt>Maturity</dt>
                  <dd>{formatDate(account.data.config.maturityDate)}</dd>
                </div>
              ) : null}
              {account.data.nominee ? (
                <div>
                  <dt>Nominee</dt>
                  <dd>
                    {account.data.nominee.fullName},{" "}
                    {account.data.nominee.relationship}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          {preview.data ? (
            <section className="section">
              <div className="section-head">
                <h2 className="section-title">Closure preview</h2>
              </div>
              <dl className="definition-grid">
                <div>
                  <dt>Gross</dt>
                  <dd>{formatMoney(preview.data.grossMinor)}</dd>
                </div>
                <div>
                  <dt>Penalty</dt>
                  <dd>{formatMoney(preview.data.penaltyMinor)}</dd>
                </div>
                <div>
                  <dt>Net payout</dt>
                  <dd>{formatMoney(preview.data.netPayoutMinor)}</dd>
                </div>
                <div>
                  <dt>Premature</dt>
                  <dd>{preview.data.premature ? "Yes" : "No"}</dd>
                </div>
              </dl>
            </section>
          ) : null}
        </>
      ) : null}

      <ConfirmDialog
        open={action === "reconcile"}
        title="Reconcile this account?"
        description="The stored ledger balance is reset to the sum of the account's ledger entries."
        confirmLabel="Reconcile"
        tone="primary"
        busy={busy}
        onConfirm={() => void runAction()}
        onCancel={() => setAction(null)}
      />
      <ConfirmDialog
        open={action === "close"}
        title="Close this account?"
        description="Closure settles the balance to the configured destination account and cannot be undone from this screen."
        confirmLabel="Close account"
        busy={busy}
        requireText="CLOSE"
        onConfirm={() => void runAction()}
        onCancel={() => setAction(null)}
      />
    </>
  );
}
