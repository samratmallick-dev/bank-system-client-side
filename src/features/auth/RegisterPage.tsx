import { useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Field } from "@/components/ui/Field";
import { RateLimitAlert } from "@/components/ui/RateLimitAlert";
import { useRateLimit } from "@/hooks/useRateLimit";
import { useAuth } from "@/contexts/auth-context";
import { useFeedback } from "@/contexts/feedback-context";
import { fieldErrorsToForm, toClientError } from "@/lib/errors";
import { registerSchema, type RegisterValues } from "@/schemas/auth";

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const { success, failure } = useFeedback();
  const navigate = useNavigate();
  const [globalError, setGlobalError] = useState<string | null>(null);
  const rateLimit = useRateLimit();
  const submitting = useRef(false);

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
    mode: "onBlur",
  });

  async function onSubmit(values: RegisterValues) {
    if (submitting.current || rateLimit.active) return;
    submitting.current = true;
    setGlobalError(null);
    rateLimit.clear();
    try {
      const result = await registerUser({
        name: values.name,
        email: values.email,
        password: values.password,
      });
      if (result.requiresLogin) {
        success("Account created. Sign in to continue.");
        navigate("/login", { replace: true });
      } else {
        success("Welcome to BankSystem.");
        navigate("/", { replace: true });
      }
    } catch (cause) {
      const error = toClientError(cause);
      fieldErrorsToForm<keyof RegisterValues>(error.fieldErrors).forEach(
        ({ name, message }) => form.setError(name, { message }),
      );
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
        <p className="auth-statement">
          Register your account, then open your accounts.
        </p>
        <p className="auth-brand-note">
          Registration creates your sign-in. Bank accounts are opened
          afterwards, and each one needs KYC verification before it becomes
          active.
        </p>
      </section>
      <section className="auth-panel">
        <div className="auth-panel-inner">
          <h1>Open an account</h1>
          <p className="lead">Four details to create your sign-in.</p>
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
                <Field<RegisterValues>
                  name="name"
                  label="Full name"
                  className="span-2"
                  autoComplete="name"
                  required
                  placeholder="As on your identity document"
                />
                <Field<RegisterValues>
                  name="email"
                  label="Email"
                  type="email"
                  className="span-2"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                />
                <Field<RegisterValues>
                  name="password"
                  label="Password"
                  type="password"
                  className="span-2"
                  autoComplete="new-password"
                  required
                  help="At least 8 characters."
                />
                <Field<RegisterValues>
                  name="confirmPassword"
                  label="Confirm password"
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
                  disabled={form.formState.isSubmitting || rateLimit.active}
                  aria-disabled={form.formState.isSubmitting || rateLimit.active}
                >
                  {form.formState.isSubmitting ? (
                    <span className="spinner" aria-hidden="true" />
                  ) : null}
                  Register
                </button>
              </div>
            </form>
          </FormProvider>
          <p className="auth-alt">
            Already registered? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
