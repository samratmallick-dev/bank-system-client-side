import { useRef, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Field, CheckboxField } from "@/components/ui/Field";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useFeedback } from "@/contexts/feedback-context";
import { transactionsApi } from "@/services/transactions.api";
import { adminApi } from "@/services/admin.api";
import { newIdempotencyKey } from "@/lib/format";
import { formatMoney, rupeesToPaise } from "@/lib/money";
import { toClientError } from "@/lib/errors";
import { amount, currency, isObjectIdString } from "@/schemas/common";
import type { MoneyMovementResult } from "@/types/transaction";

const operations = [
  "DEPOSIT",
  "INTEREST_CREDIT",
  "REFUND",
  "FEE_DEBIT",
  "REVERSAL",
] as const;

const operationSchema = z
  .object({
    operation: z.enum(operations),
    accountId: z.string().trim().min(1, "Enter an account id or number."),
    amount,
    currency,
    description: z.string().trim().max(200).optional().or(z.literal("")),
    reference: z.string().trim().max(100).optional().or(z.literal("")),
    reason: z.string().trim().min(3).max(200).optional().or(z.literal("")),
    allowNegativeBalance: z.boolean().optional(),
  })
  .superRefine((values, ctx) => {
    if (values.operation === "REVERSAL") {
      if (!isObjectIdString(values.accountId)) {
        ctx.addIssue({
          code: "custom",
          path: ["accountId"],
          message: "Enter a 24-character transaction id.",
        });
      }
      if (!values.reason || values.reason.trim().length < 3) {
        ctx.addIssue({
          code: "custom",
          path: ["reason"],
          message: "A reason of at least 3 characters is required.",
        });
      }
    } else if (
      !isObjectIdString(values.accountId) &&
      !/^\d{9,18}$/.test(values.accountId)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["accountId"],
        message:
          "Enter a 24-character account id or a 9-18 digit account number.",
      });
    }
  });
type OperationValues = z.infer<typeof operationSchema>;

export function AdminDepositsPage() {
  const { success, failure } = useFeedback();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<MoneyMovementResult | null>(null);
  const key = useRef(newIdempotencyKey("admin"));
  const [submittedValues, setSubmittedValues] =
    useState<OperationValues | null>(null);

  const form = useForm<OperationValues>({
    resolver: zodResolver(operationSchema),
    defaultValues: {
      operation: "DEPOSIT",
      accountId: "",
      amount: "",
      currency: "INR",
      description: "",
      reference: "",
      reason: "",
      allowNegativeBalance: false,
    },
    mode: "onBlur",
  });

  const operation = useWatch({ control: form.control, name: "operation" });
  const isReversal = operation === "REVERSAL";
  const isDebit = operation === "FEE_DEBIT";

  function review(values: OperationValues) {
    setSubmittedValues(values);
    setConfirming(true);
  }

  async function execute() {
    const values = submittedValues;
    if (!values) return;
    setBusy(true);
    try {
      // Admin money operations take an account id. If a full account number was
      // entered, resolve it through the admin lookup first.
      let accountId = values.accountId;
      if (values.operation !== "REVERSAL" && !isObjectIdString(accountId)) {
        const resolved = await adminApi.account(accountId);
        accountId = resolved.account.id;
      }

      let data: MoneyMovementResult;
      if (values.operation === "DEPOSIT") {
        data = await transactionsApi.deposit({
          toAccountId: accountId,
          amount: Number(values.amount),
          currency: values.currency,
          ...(values.description ? { description: values.description } : {}),
          ...(values.reference ? { reference: values.reference } : {}),
          idempotencyKey: key.current,
        });
      } else if (
        values.operation === "INTEREST_CREDIT" ||
        values.operation === "REFUND"
      ) {
        const kind =
          values.operation === "INTEREST_CREDIT" ? "interest" : "refund";
        data = await transactionsApi.credit(kind, {
          toAccountId: accountId,
          amount: Number(values.amount),
          currency: values.currency,
          ...(values.description ? { description: values.description } : {}),
          idempotencyKey: key.current,
        });
      } else if (values.operation === "FEE_DEBIT") {
        data = await transactionsApi.fee({
          accountId,
          amount: Number(values.amount),
          currency: values.currency,
          ...(values.description ? { description: values.description } : {}),
          idempotencyKey: key.current,
        });
      } else {
        data = await transactionsApi.reverse(values.accountId, {
          reason: values.reason ?? "",
          allowNegativeBalance: values.allowNegativeBalance === true,
          idempotencyKey: key.current,
        });
      }
      setResult(data);
      success("Operation completed.");
      setConfirming(false);
      key.current = newIdempotencyKey("admin");
      form.reset({
        operation: values.operation,
        accountId: "",
        amount: "",
        currency: "INR",
        description: "",
        reference: "",
        reason: "",
        allowNegativeBalance: false,
      });
    } catch (cause) {
      failure(toClientError(cause).message);
      setConfirming(false);
      key.current = newIdempotencyKey("admin");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Deposit processing</h1>
          <p className="page-sub">
            Post deposits, refunds, interest and fees, or reverse a completed
            transaction. Each action is confirmed before it is sent.
          </p>
        </div>
      </div>

      <div className="notice notice-warning">
        These operations change customer balances immediately. The server
        enforces daily limits, minimum balance and idempotency.
      </div>

      {result ? (
        <section className="panel" style={{ marginTop: "24px" }}>
          <p className="small muted">
            {result.idempotent
              ? "Operation already processed"
              : "Operation completed"}
          </p>
          <p className="review-amount">
            {formatMoney(result.transaction.amountMinor)}
          </p>
          <dl className="definition-grid">
            <div>
              <dt>Transaction</dt>
              <dd className="mono-id">{result.transaction.id}</dd>
            </div>
            <div>
              <dt>Type</dt>
              <dd>{result.transaction.type}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{result.transaction.status}</dd>
            </div>
            <div>
              <dt>Idempotency key</dt>
              <dd className="mono-id">{result.transaction.idempotencyKey}</dd>
            </div>
          </dl>
        </section>
      ) : null}

      <FormProvider {...form}>
        <form
          onSubmit={form.handleSubmit(review)}
          noValidate
          style={{ marginTop: "24px", maxWidth: "720px" }}
        >
          <div className="form-grid">
            <Field<OperationValues>
              name="operation"
              label="Operation"
              options={operations.map((value) => ({
                value,
                label: value.replaceAll("_", " "),
              }))}
              required
            />
            <Field<OperationValues>
              name="accountId"
              label={
                isReversal
                  ? "Transaction id to reverse"
                  : "Account id or number"
              }
              required
              help={
                isReversal
                  ? "Reverses a completed, non-reversed transaction."
                  : "24-character id or the full account number shown to the customer."
              }
            />
            {!isReversal ? (
              <>
                <Field<OperationValues>
                  name="amount"
                  label="Amount in rupees"
                  inputMode="decimal"
                  required
                />
                <Field<OperationValues>
                  name="currency"
                  label="Currency"
                  required
                />
                <Field<OperationValues>
                  name="description"
                  label="Description"
                />
                <Field<OperationValues>
                  name="reference"
                  label="Reference"
                  help="Used by deposits only."
                />
              </>
            ) : (
              <>
                <Field<OperationValues>
                  name="reason"
                  label="Reason"
                  className="span-2"
                  required
                  help="Recorded in the reversal description."
                />
                <div className="span-2">
                  <CheckboxField<OperationValues>
                    name="allowNegativeBalance"
                    label="Allow negative balance on the source account"
                  />
                </div>
              </>
            )}
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary">
              Review operation
            </button>
          </div>
        </form>
      </FormProvider>

      <ConfirmDialog
        open={confirming}
        title={
          isReversal
            ? "Reverse this transaction?"
            : `Post this ${isDebit ? "fee" : "credit"}?`
        }
        description={
          submittedValues ? (
            <dl className="definition-grid">
              <div>
                <dt>Operation</dt>
                <dd>
                  {submittedValues.operation.replaceAll("_", " ")}
                </dd>
              </div>
              <div>
                <dt>Account or transaction</dt>
                <dd className="mono-id">
                  {submittedValues.accountId}
                </dd>
              </div>
              {!isReversal ? (
                <div>
                  <dt>Amount</dt>
                  <dd>
                    {formatMoney(
                      rupeesToPaise(submittedValues.amount) ??
                        0,
                    )}
                  </dd>
                </div>
              ) : null}
            </dl>
          ) : null
        }
        confirmLabel={isReversal ? "Reverse transaction" : "Post operation"}
        tone={isReversal || isDebit ? "danger" : "primary"}
        busy={busy}
        onConfirm={() => void execute()}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
