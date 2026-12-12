import { useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Field } from "@/components/ui/Field";
import { RateLimitAlert } from "@/components/ui/RateLimitAlert";
import { useRateLimit } from "@/hooks/useRateLimit";
import { useAuth } from "@/contexts/auth-context";
import { useFeedback } from "@/contexts/feedback-context";
import { fieldErrorsToForm, toClientError } from "@/lib/errors";
import { loginSchema, type LoginValues } from "@/schemas/auth";

export function LoginPage() {
  const { login } = useAuth();
  const { success, failure } = useFeedback();
  const navigate = useNavigate();
  const location = useLocation();
  const [globalError, setGlobalError] = useState<string | null>(null);
  const rateLimit = useRateLimit();
  const submitting = useRef(false);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
    mode: "onBlur",
  });

  async function onSubmit(values: LoginValues) {
    if (submitting.current || rateLimit.active) return;
    submitting.current = true;
    setGlobalError(null);
    rateLimit.clear();
    try {
      await login(values.email, values.password);
      success("Signed in.");
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from || "/", { replace: true });
    } catch (cause) {
      const error = toClientError(cause);
      if (error.fieldErrors.length) {
        fieldErrorsToForm<keyof LoginValues>(error.fieldErrors).forEach(
          ({ name, message }) => form.setError(name, { message }),
        );
      }
      if (!rateLimit.capture(error)) {
        setGlobalError(error.message);
        failure(error.message);
      }
    } finally {
      submitting.current = false;
    }
  }

  return (
    <div className="auth-shell">
      <section className="auth-brand">
        <Link to="/" className="brand-link" aria-label="Arthivora home">
          <BrandLogo variant="standard" size="hero" inverse />
        </Link>
        <p className="auth-statement">Balances in rupees. Ledger entries in paise.</p>
        <p className="auth-brand-note">
          Check balances, move money between accounts, and follow every entry in
          the ledger. Amounts are shown in Indian rupees, with paise kept exact.
        </p>
      </section>
      <section className="auth-panel">
        <div className="auth-panel-inner">
          <h1>Sign in</h1>
          <p className="lead">
            Use the email and password you registered with.
          </p>
          {rateLimit.state ? (
            <RateLimitAlert
              message={rateLimit.state.message}
              remaining={rateLimit.remaining}
              hasRetryAfter={rateLimit.state.hasRetryAfter}
            />
          ) : null}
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
            >
              <div className="form-grid">
                <Field<LoginValues>
                  name="email"
                  label="Email"
                  type="email"
                  autoComplete="email"
                  className="span-2"
                  required
                  placeholder="you@example.com"
                />
                <Field<LoginValues>
                  name="password"
                  label="Password"
                  type="password"
                  autoComplete="current-password"
                  className="span-2"
                  required
                />
              </div>
              <div className="form-actions">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={form.formState.isSubmitting || rateLimit.active}
                  aria-disabled={form.formState.isSubmitting || rateLimit.active}
                >
                  {form.formState.isSubmitting ? (
                    <span className="spinner" aria-hidden="true" />
                  ) : null}
                  Sign in
                </button>
              </div>
            </form>
          </FormProvider>
          <p className="auth-alt">
            New here? <Link to="/register">Open an account</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
