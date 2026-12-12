import { useEffect, useMemo, useRef, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router-dom";
import { CheckCircle2, CircleAlert } from "lucide-react";
import { Field } from "@/components/ui/Field";
import { useApiData } from "@/hooks/useApiData";
import { accountsApi } from "@/services/accounts.api";
import { transactionsApi } from "@/services/transactions.api";
import { useFeedback } from "@/contexts/feedback-context";
import { fieldErrorsToForm, toClientError } from "@/lib/errors";
import { newIdempotencyKey, titleCaseEnum } from "@/lib/format";
import { formatMoney, rupeesToPaise } from "@/lib/money";
import { transferSchema, type TransferValues } from "@/schemas/transaction";
import type { MoneyMovementResult } from "@/types/transaction";
import type { AccountView } from "@/types/account";

export function TransferPage() {
  const { success, failure } = useFeedback();
  const [stage, setStage] = useState<
    "form" | "review" | "processing" | "result"
  >("form");
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [result, setResult] = useState<MoneyMovementResult | null>(null);
  const key = useRef(newIdempotencyKey("transfer"));
  const [submitting, setSubmitting] = useState(false);
  const accounts = useApiData(
    () => accountsApi.list().then((data) => data.accounts),
    [],
  );
  const list = useMemo(() => accounts.data ?? [], [accounts.data]);

  const form = useForm<TransferValues>({
    resolver: zodResolver(transferSchema),
    defaultValues: {
      fromAccountId: "",
      toAccountNumber: "",
      amount: "",
      currency: "INR",
      description: "",
    },
    mode: "onBlur",
  });

  useEffect(() => {
    const active = list.find((account) => account.status === "ACTIVE");
    if (active && !form.getValues("fromAccountId")) {
      form.setValue("fromAccountId", active.id, { shouldValidate: false });
    }
  }, [list, form]);

  const fromAccountId = useWatch({
    control: form.control,
    name: "fromAccountId",
  });
  const amountValue = useWatch({ control: form.control, name: "amount" }) ?? "";
  const toAccountNumber = useWatch({
    control: form.control,
    name: "toAccountNumber",
  });
  const description = useWatch({ control: form.control, name: "description" });

  const source = list.find((account) => account.id === fromAccountId);
  const amountMinor = rupeesToPaise(amountValue) ?? 0;
  const amountProblem =
    amountValue && !/^\d+(\.\d{1,2})?$/.test(amountValue.trim())
      ? "Enter a valid amount with up to 2 decimals."
      : source && amountMinor > source.balance.availableBalanceMinor
        ? "Amount cannot exceed the available balance."
        : undefined;

  async function confirm(values: TransferValues) {
    if (submitting) return;
    setSubmitting(true);
    setStage("processing");
    setGlobalError(null);
    try {
      const data = await transactionsApi.transfer({
        fromAccountId: values.fromAccountId,
        toAccountNumber: values.toAccountNumber,
        amount: Number(values.amount),
        currency: values.currency,
        ...(values.description ? { description: values.description } : {}),
        idempotencyKey: key.current,
      });
      setResult(data);
      setStage("result");
      success(
        data.idempotent
          ? "This transfer was already processed."
          : "Transfer completed.",
      );
    } catch (cause) {
      const error = toClientError(cause);
      fieldErrorsToForm<keyof TransferValues>(error.fieldErrors).forEach(
        ({ name, message }) => form.setError(name, { message }),
      );
      setGlobalError(error.message);
      setStage("review");
      failure(error.message);
      key.current = newIdempotencyKey("transfer");
    } finally {
      setSubmitting(false);
    }
  }

  function startAgain() {
    form.reset({
      fromAccountId: source?.id ?? "",
      toAccountNumber: "",
      amount: "",
      currency: "INR",
      description: "",
    });
    setResult(null);
    setGlobalError(null);
    key.current = newIdempotencyKey("transfer");
    setStage("form");
  }

  const stepIndex = stage === "form" ? 0 : stage === "review" ? 1 : 2;
  const steps = ["Enter details", "Review", "Result"];

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Transfer money</h1>
          <p className="page-sub">
            Move money to another account in the bank using its account number.
          </p>
        </div>
      </div>

      <div className="steps" aria-label="Transfer progress">
        {steps.map((label, index) => (
          <span
            key={label}
            className="step"
            data-complete={index < stepIndex ? "true" : undefined}
            aria-current={index === stepIndex ? "step" : undefined}
          >
            {index + 1}. {label}
          </span>
        ))}
      </div>

      {globalError ? (
        <div className="form-error" role="alert">
          {globalError}
        </div>
      ) : null}

      {stage === "result" && result ? (
        <section className="panel">
          <p className="result-mark">
            <CheckCircle2 size={18} aria-hidden="true" />
            Transfer {result.idempotent ? "already processed" : "completed"}
          </p>
          <p className="review-amount">
            {formatMoney(result.transaction.amountMinor)}
          </p>
          <dl className="definition-grid">
            <div>
              <dt>Reference</dt>
              <dd className="mono-id">
                {result.transaction.reference ||
                  result.transaction.idempotencyKey}
              </dd>
            </div>
            <div>
              <dt>Transaction</dt>
              <dd>{result.transaction.id}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{result.transaction.status}</dd>
            </div>
            <div>
              <dt>Description</dt>
              <dd>{result.transaction.description || "—"}</dd>
            </div>
          </dl>
          <div className="form-actions">
            <Link
              to={`/app/transactions/${result.transaction.id}`}
              className="btn btn-secondary"
            >
              View ledger
            </Link>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={startAgain}
            >
              Make another transfer
            </button>
          </div>
        </section>
      ) : null}

      {stage === "review" ? (
        <section>
          <h2 className="section-title">Review this transfer</h2>
          {globalError ? (
            <p className="result-mark" data-tone="error">
              <CircleAlert size={18} aria-hidden="true" />
              Transfer could not be completed
            </p>
          ) : null}
          <dl className="review-sheet">
            <div className="review-row">
              <dt>From</dt>
              <dd>
                {source
                  ? `${titleCaseEnum(source.accountType)}, ${source.accountNumber}`
                  : fromAccountId}
              </dd>
            </div>
            <div className="review-row">
              <dt>To account number</dt>
              <dd>{toAccountNumber}</dd>
            </div>
            <div className="review-row">
              <dt>Description</dt>
              <dd>{description || "—"}</dd>
            </div>
            <div className="review-row">
              <dt>Amount</dt>
              <dd className="review-amount">{formatMoney(amountMinor)}</dd>
            </div>
          </dl>
          <div className="notice">
            Transfers are final once submitted. Confirm the account number
            before continuing.
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={(event) => {
                void form.handleSubmit(confirm)(event);
              }}
              disabled={submitting}
            >
              Confirm transfer
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setStage("form")}
            >
              Edit details
            </button>
          </div>
        </section>
      ) : null}

      {stage === "form" ? (
        <FormProvider {...form}>
          <form
            onSubmit={form.handleSubmit(() => {
              if (amountProblem || !source) return;
              setStage("review");
            })}
            noValidate
          >
            <section>
              <div className="section-head">
                <h2 className="section-title">Transfer details</h2>
              </div>
              <div className="form-grid">
                <div className="field span-2">
                  <label htmlFor="fromAccountId">
                    Source account <span className="req">*</span>
                  </label>
                  <select
                    id="fromAccountId"
                    value={fromAccountId}
                    onChange={(event) =>
                      form.setValue("fromAccountId", event.target.value, {
                        shouldValidate: true,
                      })
                    }
                    aria-invalid={
                      form.formState.errors.fromAccountId ? true : undefined
                    }
                  >
                    <option value="">Select an account</option>
                    {list.map((account: AccountView) => (
                      <option
                        key={account.id}
                        value={account.id}
                        disabled={account.status !== "ACTIVE"}
                      >
                        {titleCaseEnum(account.accountType)},{" "}
                        {account.accountNumber} —{" "}
                        {formatMoney(account.balance.availableBalanceMinor)}{" "}
                        available
                      </option>
                    ))}
                  </select>
                  <span className="field-help">
                    {form.formState.errors.fromAccountId?.message ??
                      "Only active accounts can transfer."}
                  </span>
                </div>
                <Field<TransferValues>
                  name="toAccountNumber"
                  label="Destination account number"
                  inputMode="numeric"
                  required
                  help="9 to 18 digits, held at this bank."
                />
                <Field<TransferValues>
                  name="amount"
                  label="Amount in rupees"
                  inputMode="decimal"
                  required
                  placeholder="0.00"
                  error={amountProblem}
                  help="Enter up to 2 decimals; cannot exceed the available balance."
                />
                <Field<TransferValues>
                  name="currency"
                  label="Currency"
                  required
                  readOnly
                  help="Only INR is supported."
                />
                <Field<TransferValues>
                  name="description"
                  label="Description"
                  className="span-2"
                  help="Shown on both account statements."
                />
              </div>
            </section>
            <div className="form-actions sticky-bar">
              <button type="submit" className="btn btn-primary">
                Review transfer
              </button>
              <Link to="/app" className="btn btn-secondary">
                Cancel
              </Link>
            </div>
          </form>
        </FormProvider>
      ) : null}

      {stage === "processing" ? (
        <div className="panel" role="status" aria-busy="true">
          <span className="spinner" aria-hidden="true" />
          <p className="small muted">Processing transfer…</p>
        </div>
      ) : null}
    </>
  );
}
