import { useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Field } from "@/components/ui/Field";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { RevealValue } from "@/components/ui/RevealValue";
import { useApiData } from "@/hooks/useApiData";
import { useAuth } from "@/contexts/auth-context";
import { useFeedback } from "@/contexts/feedback-context";
import { accountsApi } from "@/services/accounts.api";
import { fieldErrorsToForm, toClientError } from "@/lib/errors";
import {
  updateAccountSchema,
  type UpdateAccountValues,
} from "@/schemas/account";

export function AccountSettingsPage() {
  const { id = "" } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { success, failure } = useFeedback();
  const [error, setError] = useState<string | null>(null);
  const [confirmPrimary, setConfirmPrimary] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const account = useApiData(() => accountsApi.get(id), [id]);

  const form = useForm<UpdateAccountValues>({
    resolver: zodResolver(updateAccountSchema),
    defaultValues: {
      accountHolder: {
        fullName: "",
        email: user?.email ?? "",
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
      nominee: undefined,
    },
    mode: "onBlur",
  });

  async function onSubmit(values: UpdateAccountValues) {
    if (submitting.current) return;
    submitting.current = true;
    setError(null);
    try {
      const holder = values.accountHolder;
      await accountsApi.update(id, {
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
        ...(values.nominee === null ? { nominee: null } : {}),
      });
      success("Account details updated.");
      navigate(`/app/accounts/${id}`, { replace: true });
    } catch (cause) {
      const normalized = toClientError(cause);
      fieldErrorsToForm<keyof UpdateAccountValues>(
        normalized.fieldErrors,
      ).forEach(({ name, message }) => form.setError(name, { message }));
      setError(normalized.message);
      failure(normalized.message);
    } finally {
      submitting.current = false;
    }
  }

  async function setPrimary() {
    setBusy(true);
    try {
      await accountsApi.setPrimary(id);
      success("Primary account updated.");
      setConfirmPrimary(false);
      await account.reload();
    } catch (cause) {
      failure(toClientError(cause).message);
    } finally {
      setBusy(false);
    }
  }

  const item = account.data?.account;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Account settings</h1>
          <p className="page-sub">
            {item ? (
              <>
                <RevealValue
                  revealKey="account-number"
                  value={item.accountNumber}
                />{" "}
                at {item.bank.branchName}
              </>
            ) : (
              "Loading account"
            )}
          </p>
        </div>
        {item?.status === "ACTIVE" && !item.isPrimary ? (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setConfirmPrimary(true)}
          >
            Make primary
          </button>
        ) : null}
      </div>

      <div className="notice notice-warning">
        The backend replaces the full holder record on update. Re-enter every
        required field; leaving PAN blank removes the stored PAN reference from
        this account.
      </div>

      {error ? (
        <div className="form-error" style={{ marginTop: "16px" }} role="alert">
          {error}
        </div>
      ) : null}

      <FormProvider {...form}>
        <form
          onSubmit={(event) => {
            void form.handleSubmit(onSubmit)(event);
          }}
          noValidate
          style={{ marginTop: "24px" }}
        >
          <section className="section" style={{ marginTop: 0 }}>
            <div className="section-head">
              <h2 className="section-title">Holder details</h2>
            </div>
            <div className="form-grid">
              <Field<UpdateAccountValues>
                name="accountHolder.fullName"
                label="Full name"
                className="span-2"
                required
              />
              <Field<UpdateAccountValues>
                name="accountHolder.email"
                label="Email"
                type="email"
                required
              />
              <Field<UpdateAccountValues>
                name="accountHolder.phone"
                label="Phone"
                required
              />
              <Field<UpdateAccountValues>
                name="accountHolder.dateOfBirth"
                label="Date of birth"
                type="date"
                required
              />
              <Field<UpdateAccountValues>
                name="accountHolder.panNumber"
                label="PAN"
              />
              <Field<UpdateAccountValues>
                name="accountHolder.address.addressLine1"
                label="Address line 1"
                className="span-2"
                required
              />
              <Field<UpdateAccountValues>
                name="accountHolder.address.addressLine2"
                label="Address line 2"
                className="span-2"
              />
              <Field<UpdateAccountValues>
                name="accountHolder.address.city"
                label="City"
                required
              />
              <Field<UpdateAccountValues>
                name="accountHolder.address.state"
                label="State"
                required
              />
              <Field<UpdateAccountValues>
                name="accountHolder.address.postalCode"
                label="Postal code"
                required
              />
              <Field<UpdateAccountValues>
                name="accountHolder.address.country"
                label="Country"
              />
            </div>
          </section>

          <div className="form-actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? (
                <span className="spinner" aria-hidden="true" />
              ) : null}
              Save details
            </button>
            <Link to={`/app/accounts/${id}`} className="btn btn-quiet">
              Cancel
            </Link>
          </div>
        </form>
      </FormProvider>

      <ConfirmDialog
        open={confirmPrimary}
        title="Make this account primary?"
        description="Your primary account changes to this account. The previous primary flag is cleared."
        confirmLabel="Make primary"
        tone="primary"
        busy={busy}
        onConfirm={setPrimary}
        onCancel={() => setConfirmPrimary(false)}
      />
    </>
  );
}
