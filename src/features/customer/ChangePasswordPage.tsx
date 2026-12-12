import { useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "react-router-dom";
import { Field } from "@/components/ui/Field";
import { useAuth } from "@/contexts/auth-context";
import { useFeedback } from "@/contexts/feedback-context";
import { fieldErrorsToForm, toClientError } from "@/lib/errors";
import {
  changePasswordSchema,
  type ChangePasswordValues,
} from "@/schemas/auth";

export function ChangePasswordPage() {
  const { changePassword } = useAuth();
  const { success, failure } = useFeedback();
  const navigate = useNavigate();
  const [globalError, setGlobalError] = useState<string | null>(null);
  const submitting = useRef(false);

  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
    mode: "onBlur",
  });

  async function onSubmit(values: ChangePasswordValues) {
    if (submitting.current) return;
    submitting.current = true;
    setGlobalError(null);
    try {
      await changePassword(values.currentPassword, values.newPassword);
      success("Password changed. Sign in again with your new password.");
      navigate("/login", { replace: true });
    } catch (cause) {
      const error = toClientError(cause);
      fieldErrorsToForm<keyof ChangePasswordValues>(error.fieldErrors).forEach(
        ({ name, message }) => form.setError(name, { message }),
      );
      setGlobalError(error.message);
      failure(error.message);
    } finally {
      submitting.current = false;
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Change password</h1>
          <p className="page-sub">
            Changing your password revokes every active session, including this
            one.
          </p>
        </div>
      </div>

      {globalError ? (
        <div className="form-error" role="alert">
          {globalError}
        </div>
      ) : null}

      <FormProvider {...form}>
        <form
          onSubmit={(event) => {
            void form.handleSubmit(onSubmit)(event);
          }}
          noValidate
          style={{ maxWidth: "560px" }}
        >
          <div className="form-grid">
            <Field<ChangePasswordValues>
              name="currentPassword"
              label="Current password"
              type="password"
              className="span-2"
              autoComplete="current-password"
              required
            />
            <Field<ChangePasswordValues>
              name="newPassword"
              label="New password"
              type="password"
              className="span-2"
              autoComplete="new-password"
              required
              help="At least 8 characters and different from the current password."
            />
            <Field<ChangePasswordValues>
              name="confirmPassword"
              label="Confirm new password"
              type="password"
              className="span-2"
              autoComplete="new-password"
              required
            />
          </div>
          <div className="form-actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? (
                <span className="spinner" aria-hidden="true" />
              ) : null}
              Change password
            </button>
          </div>
        </form>
      </FormProvider>
    </>
  );
}
