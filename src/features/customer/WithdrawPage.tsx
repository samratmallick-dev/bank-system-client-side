import { useEffect, useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router-dom";
import { Field } from "@/components/ui/Field";
import { useApiData } from "@/hooks/useApiData";
import { accountsApi } from "@/services/accounts.api";
import { transactionsApi } from "@/services/transactions.api";
import { useFeedback } from "@/contexts/FeedbackContext";
import { fieldErrorsToForm, toClientError } from "@/lib/errors";
import { newIdempotencyKey, titleCaseEnum } from "@/lib/format";
import { formatMoney, rupeesToPaise } from "@/lib/money";
import { withdrawSchema, type WithdrawValues } from "@/schemas/transaction";
import type { MoneyMovementResult } from "@/types/transaction";

export function WithdrawPage() {
  const { success, failure } = useFeedback();
  const [stage, setStage] = useState<
    "form" | "review" | "processing" | "result"
  >("form");
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [result, setResult] = useState<MoneyMovementResult | null>(null);
  const key = useRef(newIdempotencyKey("withdraw"));
  const submitting = useRef(false);
  const accounts = useApiData(
    () => accountsApi.list().then((data) => data.accounts),
    [],
  );
  const list = accounts.data ?? [];

  const form = useForm<WithdrawValues>({
    resolver: zodResolver(withdrawSchema),
    defaultValues: {
      fromAccountId: "",
      amount: "",
      currency: "INR",
      description: "",
      reference: "",
    },
    mode: "onBlur",
  });

  useEffect(() => {
    const active = list.find((account) => account.status === "ACTIVE");
    if (active && !form.getValues("fromAccountId")) {
      form.setValue("fromAccountId", active.id, { shouldValidate: false });
    }
  }, [list, form]);

  const source = list.find(
    (account) => account.id === form.watch("fromAccountId"),
  );
  const amountMinor = rupeesToPaise(form.watch("amount") ?? "0") ?? 0;

  async function confirm(values: WithdrawValues) {
    if (submitting.current) return;
    submitting.current = true;
    setStage("processing");
    setGlobalError(null);
    try {
      const data = await transactionsApi.withdraw({
        fromAccountId: values.fromAccountId,
        amount: Number(values.amount),
        currency: values.currency,
        ...(values.description ? { description: values.description } : {}),
        ...(values.reference ? { reference: values.reference } : {}),
        idempotencyKey: key.current,
      });
      setResult(data);
      setStage("result");
      success(
        data.idempotent
          ? "This withdrawal was already processed."
          : "Withdrawal completed.",
      );
    } catch (cause) {
      const error = toClientError(cause);
      fieldErrorsToForm<keyof WithdrawValues>(error.fieldErrors).forEach(
        ({ name, message }) => form.setError(name, { message }),
      );
      setGlobalError(error.message);
      setStage("review");
      failure(error.message);
      key.current = newIdempotencyKey("withdraw");
    } finally {
      submitting.current = false;
    }
  }

  function startAgain() {
    form.reset({
      fromAccountId: source?.id ?? "",
      amount: "",
      currency: "INR",
      description: "",
      reference: "",
    });
    setResult(null);
    setGlobalError(null);
    key.current = newIdempotencyKey("withdraw");
    setStage("form");
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Withdraw cash</h1>
          <p className="page-sub">
            Debit an active account at the counter. No external payout method is
            supported.
          </p>
        </div>
      </div>

      <div className="steps" aria-label="Withdrawal progress">
        <span className="step" data-current={stage === "form"}>
          1. Enter details
        </span>
        <span className="step" data-current={stage === "review"}>
          2. Review
        </span>
        <span
          className="step"
          data-current={stage === "processing" || stage === "result"}
        >
          3. Result
        </span>
      </div>

      {globalError ? (
        <div className="form-error" role="alert">
          {globalError}
        </div>
      ) : null}

      {stage === "result" && result ? (
        <section className="panel">
          <p className="small muted">
            Withdrawal {result.idempotent ? "already processed" : "completed"}
          </p>
          <p className="review-amount">
            {formatMoney(result.transaction.amountMinor)}
          </p>
          <dl className="definition-grid">
            <div>
              <dt>Transaction</dt>
              <dd>{result.transaction.id}</dd>
            </div>
            <div>
              <dt>Account</dt>
              <dd>{result.transaction.fromAccount}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{result.transaction.status}</dd>
            </div>
            <div>
              <dt>Reference</dt>
              <dd>
                {result.transaction.reference ||
                  result.transaction.idempotencyKey}
              </dd>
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
              className="btn btn-quiet"
              onClick={startAgain}
            >
              Another withdrawal
            </button>
          </div>
        </section>
      ) : null}

      {stage === "review" ? (
        <section>
          <h2 className="section-title">Review this withdrawal</h2>
          <div className="review-sheet">
            <div className="review-row">
              <dt>From</dt>
              <dd>
                {source
                  ? `${titleCaseEnum(source.accountType)}, ${source.accountNumber}`
                  : form.watch("fromAccountId")}
              </dd>
            </div>
            <div className="review-row">
              <dt>Description</dt>
              <dd>{form.watch("description") || "Cash withdrawal"}</dd>
            </div>
            <div className="review-row">
              <dt>Reference</dt>
              <dd>{form.watch("reference") || "—"}</dd>
            </div>
            <div className="review-row">
              <dt>Amount</dt>
              <dd className="review-amount">{formatMoney(amountMinor)}</dd>
            </div>
          </div>
          <div className="notice">
            Daily withdrawal limits and minimum balance rules are enforced by
            the bank.
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={form.handleSubmit(confirm)}
              disabled={submitting.current}
            >
              Confirm withdrawal
            </button>
            <button
              type="button"
              className="btn btn-quiet"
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
            onSubmit={form.handleSubmit(() => setStage("review"))}
            noValidate
          >
            <section>
              <div className="section-head">
                <h2 className="section-title">Withdrawal details</h2>
              </div>
              <div className="form-grid">
                <div className="field span-2">
                  <label htmlFor="fromAccountId">
                    Source account <span className="req">*</span>
                  </label>
                  <select
                    id="fromAccountId"
                    value={form.watch("fromAccountId")}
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
                    {list.map((account) => (
                      <option
                        key={account.id}
                        value={account.id}
                        disabled={account.status !== "ACTIVE"}
                      >
                        {titleCaseEnum(account.accountType)},{" "}
                        {account.accountNumber} (
                        {account.status.replaceAll("_", " ")})
                      </option>
                    ))}
                  </select>
                  <span className="field-help">
                    {form.formState.errors.fromAccountId?.message ??
                      "Only active accounts can be debited."}
                  </span>
                </div>
                <Field<WithdrawValues>
                  name="amount"
                  label="Amount in rupees"
                  inputMode="decimal"
                  required
                  placeholder="0.00"
                />
                <Field<WithdrawValues>
                  name="currency"
                  label="Currency"
                  required
                />
                <Field<WithdrawValues>
                  name="reference"
                  label="Reference"
                  help="Optional counter or receipt reference."
                />
                <Field<WithdrawValues> name="description" label="Description" />
              </div>
            </section>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">
                Review withdrawal
              </button>
              <Link to="/app" className="btn btn-quiet">
                Cancel
              </Link>
            </div>
          </form>
        </FormProvider>
      ) : null}

      {stage === "processing" ? (
        <div className="panel" role="status" aria-busy="true">
          <span className="spinner" aria-hidden="true" />
          <p style={{ marginTop: "12px" }}>Processing withdrawal…</p>
        </div>
      ) : null}
    </>
  );
}
