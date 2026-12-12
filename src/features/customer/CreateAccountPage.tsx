import { useRef, useState, type FormEvent } from "react";
import {
  FormProvider,
  useForm,
  useWatch,
  type FieldErrors,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { CheckboxField, Field } from "@/components/ui/Field";
import { useApiData } from "@/hooks/useApiData";
import { banksApi } from "@/services/banks.api";
import { accountsApi, type CreateAccountInput } from "@/services/accounts.api";
import { useFeedback } from "@/contexts/feedback-context";
import { fieldErrorsToForm, toClientError } from "@/lib/errors";
import { newIdempotencyKey } from "@/lib/format";
import {
  createAccountSchema,
  type CreateAccountValues,
} from "@/schemas/account";
import { ACCOUNT_TYPES } from "@/types/account";

const typeOptions = ACCOUNT_TYPES.map((value) => ({
  value,
  label: value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase()),
}));

interface ValidationIssue {
  path: string;
  message: string;
}

/** Flatten React Hook Form's nested error tree into focusable field paths. */
function flattenErrors(
  errors: FieldErrors<CreateAccountValues>,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  function walk(value: unknown, prefix: string) {
    if (!value || typeof value !== "object") return;
    const record = value as Record<string, unknown>;
    if (typeof record.message === "string") {
      if (prefix) issues.push({ path: prefix, message: record.message });
      return;
    }
    for (const [key, child] of Object.entries(record)) {
      walk(child, prefix ? `${prefix}.${key}` : key);
    }
  }

  walk(errors, "");
  return issues;
}

function focusField(path: string): boolean {
  const element = document.getElementById(path);
  if (!element || (element as HTMLInputElement).disabled) return false;
  element.scrollIntoView({ block: "center" });
  element.focus();
  return true;
}

export function CreateAccountPage() {
  const navigate = useNavigate();
  const { success, failure } = useFeedback();
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<ValidationIssue[]>(
    [],
  );
  const [bankId, setBankId] = useState("");
  const idempotencyKey = useRef(newIdempotencyKey("account"));
  const submitting = useRef(false);
  const banks = useApiData(
    () => banksApi.list().then((data) => data.banks),
    [],
  );
  const branches = useApiData(
    () =>
      bankId
        ? banksApi.branches(bankId).then((data) => data.branches)
        : Promise.resolve([]),
    [bankId],
  );

  const form = useForm<CreateAccountValues>({
    resolver: zodResolver(createAccountSchema),
    defaultValues: {
      accountType: "SAVINGS",
      branchId: "",
      isPrimary: false,
      accountHolder: {
        fullName: "",
        email: "",
        phone: "",
        dateOfBirth: "",
        panNumber: "",
        address: {
          addressLine1: "",
          addressLine2: "",
          city: "",
          state: "",
          postalCode: "",
          country: "India",
        },
      },
      nominee: {
        fullName: "",
        relationship: "",
        dateOfBirth: "",
        phone: "",
      },
    },
    mode: "onBlur",
  });

  const accountType = useWatch({ control: form.control, name: "accountType" });
  const selectedBank = banks.data?.find((bank) => bank.id === bankId);
  const supportedTypes = selectedBank?.supportedAccountTypes ?? ACCOUNT_TYPES;
  const needsPrincipal = accountType === "FIXED_DEPOSIT";
  const needsInstallment = accountType === "RECURRING_DEPOSIT";
  const needsEmployer = accountType === "SALARY";

  async function onSubmit(values: CreateAccountValues) {
    if (submitting.current) return;
    submitting.current = true;
    setGlobalError(null);
    setValidationErrors([]);
    try {
      const holder = values.accountHolder;
      const product: CreateAccountInput["product"] = {};
      if (values.product?.employerName)
        product.employerName = values.product.employerName;
      if (needsPrincipal && values.product?.principalAmount) {
        product.principalAmount = Number(values.product.principalAmount);
      }
      if (needsInstallment && values.product?.installmentAmount) {
        product.installmentAmount = Number(values.product.installmentAmount);
      }
      if (values.product?.tenureMonths)
        product.tenureMonths = Number(values.product.tenureMonths);
      if (values.product?.fundingAccountId)
        product.fundingAccountId = values.product.fundingAccountId;
      if (values.product?.settlementAccountId)
        product.settlementAccountId = values.product.settlementAccountId;

      const payload: CreateAccountInput = {
        accountType: values.accountType,
        branchId: values.branchId,
        isPrimary: values.isPrimary,
        accountHolder: {
          fullName: holder.fullName,
          email: holder.email,
          phone: holder.phone,
          dateOfBirth: holder.dateOfBirth,
          address: {
            addressLine1: holder.address.addressLine1,
            addressLine2: holder.address.addressLine2 || undefined,
            city: holder.address.city,
            state: holder.address.state,
            postalCode: holder.address.postalCode,
            country: holder.address.country || "India",
          },
          ...(holder.panNumber
            ? { panNumber: holder.panNumber.toUpperCase() }
            : {}),
        },
        ...(Object.keys(product).length ? { product } : {}),
        ...(values.nominee &&
        (values.nominee.fullName ||
          values.nominee.relationship ||
          values.nominee.dateOfBirth ||
          values.nominee.phone)
          ? {
              nominee: {
                fullName: values.nominee.fullName ?? "",
                relationship: values.nominee.relationship ?? "",
                dateOfBirth: values.nominee.dateOfBirth ?? "",
                ...(values.nominee.phone
                  ? { phone: values.nominee.phone }
                  : {}),
              },
            }
          : {}),
      };

      const result = await accountsApi.create(payload, idempotencyKey.current);
      success(
        result.idempotent
          ? "This account was already opened."
          : "Account opened. KYC verification is required.",
      );
      navigate(`/app/accounts/${result.account.id}`, { replace: true });
    } catch (cause) {
      const error = toClientError(cause);
      fieldErrorsToForm<keyof CreateAccountValues>(error.fieldErrors).forEach(
        ({ name, message }) => form.setError(name, { message }),
      );
      setGlobalError(error.message);
      failure(error.message);
      idempotencyKey.current = newIdempotencyKey("account");
    } finally {
      submitting.current = false;
    }
  }

  function onInvalid(errors: FieldErrors<CreateAccountValues>) {
    const issues = flattenErrors(errors);
    setValidationErrors(issues);
    // A dependent field may be disabled (e.g. Branch before a bank is chosen);
    // focus the first invalid field the user can actually act on.
    const focusable = issues.find((issue) => {
      const element = document.getElementById(issue.path);
      return element && !(element as HTMLInputElement).disabled;
    });
    if (focusable) focusField(focusable.path);
  }

  function submitForm(event: FormEvent<HTMLFormElement>) {
    void form.handleSubmit(onSubmit, onInvalid)(event);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Open an account</h1>
          <p className="page-sub">
            The bank generates your account number. Verification follows
            creation.
          </p>
        </div>
      </div>

      {globalError ? (
        <div className="form-error" role="alert">
          {globalError}
        </div>
      ) : null}

      <FormProvider {...form}>
        <form onSubmit={submitForm} noValidate>
          {validationErrors.length ? (
            <div className="form-error" role="alert">
              <p>Please correct the following before opening the account:</p>
              <ul>
                {validationErrors.map((issue) => (
                  <li key={issue.path}>
                    <button
                      type="button"
                      className="btn btn-quiet btn-sm"
                      onClick={() => focusField(issue.path)}
                    >
                      {issue.message}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Product and branch</h2>
            </div>
            <div className="form-grid">
              <Field<CreateAccountValues>
                name="accountType"
                label="Account type"
                options={typeOptions.filter((option) =>
                  supportedTypes.includes(option.value as never),
                )}
                required
              />
              <div className="field">
                <label htmlFor="bank-select">
                  Bank
                  <span className="req" aria-hidden="true">
                    {" "}
                    *
                  </span>
                </label>
                <select
                  id="bank-select"
                  aria-required
                  value={bankId}
                  onChange={(event) => {
                    setBankId(event.target.value);
                    form.setValue("branchId", "");
                  }}
                >
                  <option value="">Select a bank</option>
                  {banks.data?.map((bank) => (
                    <option key={bank.id} value={bank.id}>
                      {bank.name}
                    </option>
                  ))}
                </select>
                <span className="field-help">
                  Only active banks are listed.
                </span>
              </div>
              <div className="span-2">
                <Field<CreateAccountValues>
                  name="branchId"
                  label="Branch"
                  options={branches.data?.map((branch) => ({
                    value: branch.id,
                    label: `${branch.name}, ${branch.address.city} (${branch.ifscCode})`,
                  }))}
                  placeholder={
                    !bankId ? "Select a bank first" : "Select a branch"
                  }
                  required
                  disabled={!bankId}
                />
              </div>
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Account holder</h2>
            </div>
            <div className="form-grid">
              <Field<CreateAccountValues>
                name="accountHolder.fullName"
                label="Full name"
                className="span-2"
                required
                autoComplete="name"
              />
              <Field<CreateAccountValues>
                name="accountHolder.email"
                label="Email"
                type="email"
                required
                autoComplete="email"
              />
              <Field<CreateAccountValues>
                name="accountHolder.phone"
                label="Phone"
                type="tel"
                required
                autoComplete="tel"
              />
              <Field<CreateAccountValues>
                name="accountHolder.dateOfBirth"
                label="Date of birth"
                type="date"
                required
              />
              <Field<CreateAccountValues>
                name="accountHolder.panNumber"
                label="PAN (optional - required at KYC)"
                placeholder="ABCDE1234F"
                uppercase
                help="Format: ABCDE1234F."
              />
              <Field<CreateAccountValues>
                name="accountHolder.address.addressLine1"
                label="Address line 1"
                className="span-2"
                required
              />
              <Field<CreateAccountValues>
                name="accountHolder.address.addressLine2"
                label="Address line 2"
                className="span-2"
              />
              <Field<CreateAccountValues>
                name="accountHolder.address.city"
                label="City"
                required
              />
              <Field<CreateAccountValues>
                name="accountHolder.address.state"
                label="State"
                required
              />
              <Field<CreateAccountValues>
                name="accountHolder.address.postalCode"
                label="Postal code"
                required
              />
              <Field<CreateAccountValues>
                name="accountHolder.address.country"
                label="Country"
              />
            </div>
          </section>

          {needsPrincipal || needsInstallment || needsEmployer ? (
            <section className="section">
              <div className="section-head">
                <h2 className="section-title">Product details</h2>
              </div>
              <div className="form-grid">
                {needsEmployer ? (
                  <Field<CreateAccountValues>
                    name="product.employerName"
                    label="Employer"
                  />
                ) : null}
                {needsPrincipal ? (
                  <Field<CreateAccountValues>
                    name="product.principalAmount"
                    label="Principal amount"
                    inputMode="decimal"
                    placeholder="10000"
                    help="Minimum principal is 10,000."
                  />
                ) : null}
                {needsInstallment ? (
                  <Field<CreateAccountValues>
                    name="product.installmentAmount"
                    label="Installment amount"
                    inputMode="decimal"
                    placeholder="1000"
                    help="Minimum installment is 1,000."
                  />
                ) : null}
                {needsPrincipal || needsInstallment ? (
                  <Field<CreateAccountValues>
                    name="product.tenureMonths"
                    label="Tenure in months"
                    inputMode="numeric"
                  />
                ) : null}
                <Field<CreateAccountValues>
                  name="product.fundingAccountId"
                  label="Funding account id (optional)"
                />
                <Field<CreateAccountValues>
                  name="product.settlementAccountId"
                  label="Settlement account id (optional)"
                />
              </div>
            </section>
          ) : null}

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Nominee (optional)</h2>
            </div>
            <p className="small muted">
              If you add a nominee, name and relationship are required.
            </p>
            <div className="form-grid">
              <Field<CreateAccountValues>
                name="nominee.fullName"
                label="Nominee name"
              />
              <Field<CreateAccountValues>
                name="nominee.relationship"
                label="Relationship"
              />
              <Field<CreateAccountValues>
                name="nominee.dateOfBirth"
                label="Nominee date of birth"
                type="date"
              />
              <Field<CreateAccountValues>
                name="nominee.phone"
                label="Nominee phone"
                type="tel"
              />
            </div>
            <div className="form-actions">
              <CheckboxField<CreateAccountValues>
                name="isPrimary"
                label="Make this my primary account"
              />
            </div>
          </section>

          <div className="form-actions sticky-bar">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? (
                <span className="spinner" aria-hidden="true" />
              ) : null}
              Open account
            </button>
            <Link to="/app/accounts" className="btn btn-secondary">
              Cancel
            </Link>
          </div>
        </form>
      </FormProvider>
    </>
  );
}
