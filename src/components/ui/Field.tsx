import { useState } from "react";
import { Controller, useFormContext, type FieldPath, type FieldValues } from "react-hook-form";

function readError(errors: Record<string, unknown>, path: string): string | undefined {
  const value = path.split(".").reduce<unknown>((current, key) => {
    if (current && typeof current === "object") {
      return (current as Record<string, unknown>)[key];
    }
    return undefined;
  }, errors);
  if (value && typeof value === "object" && "message" in value) {
    return String((value as { message: unknown }).message);
  }
  return undefined;
}

interface FieldProps<T extends FieldValues> {
  name: FieldPath<T>;
  label: string;
  type?: string;
  placeholder?: string;
  help?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  /** Uppercase input transform for PAN and similar identifiers. */
  uppercase?: boolean;
  /** An error from live validation outside React Hook Form. */
  error?: string;
  multiline?: boolean;
  options?: Array<{ value: string; label: string }>;
  autoComplete?: string;
  inputMode?: "text" | "numeric" | "decimal" | "tel" | "email";
  className?: string;
}

/** One field recipe for every form: label, constant border, instant focus ring, reserved helper line. */
export function Field<T extends FieldValues>({
  name,
  label,
  type = "text",
  placeholder,
  help,
  required,
  disabled,
  readOnly,
  uppercase,
  error,
  multiline,
  options,
  autoComplete,
  inputMode,
  className = "",
}: FieldProps<T>) {
  const {
    control,
    formState: { errors },
  } = useFormContext<T>();
  const [revealed, setRevealed] = useState(false);
  const message = error ?? readError(errors as Record<string, unknown>, name);
  const helpId = `${String(name)}-help`;
  const errorId = `${String(name)}-error`;
  const describedBy = message ? `${helpId} ${errorId}` : helpId;
  const isPassword = type === "password";
  const shownType = isPassword && revealed ? "text" : type;

  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <div className={`field ${className}`}>
          <label htmlFor={String(name)}>
            {label}
            {required ? <span className="req" aria-hidden="true"> *</span> : null}
          </label>
          {options ? (
            <select
              id={String(name)}
              ref={field.ref}
              name={field.name}
              value={(field.value as string) ?? ""}
              onChange={field.onChange}
              onBlur={field.onBlur}
              disabled={disabled}
              aria-invalid={message ? true : undefined}
              aria-describedby={describedBy}
              aria-required={required || undefined}
            >
              <option value="" disabled>
                {placeholder ?? "Select an option"}
              </option>
              {options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : multiline ? (
            <textarea
              id={String(name)}
              ref={field.ref}
              name={field.name}
              value={(field.value as string) ?? ""}
              onChange={field.onChange}
              onBlur={field.onBlur}
              placeholder={placeholder}
              disabled={disabled}
              readOnly={readOnly}
              aria-invalid={message ? true : undefined}
              aria-describedby={describedBy}
              aria-required={required || undefined}
            />
          ) : (
            <div className="password-wrap" style={isPassword ? undefined : { display: "contents" }}>
              <input
                id={String(name)}
                ref={field.ref}
                name={field.name}
                type={shownType}
                value={(field.value as string) ?? ""}
                onChange={(event) =>
                  field.onChange(
                    uppercase ? event.target.value.toUpperCase() : event.target.value,
                  )
                }
                onBlur={field.onBlur}
                placeholder={placeholder}
                disabled={disabled}
                readOnly={readOnly}
                autoComplete={autoComplete}
                inputMode={inputMode}
                aria-invalid={message ? true : undefined}
                aria-describedby={describedBy}
                aria-required={required || undefined}
                className={uppercase ? "uppercase" : undefined}
              />
              {isPassword ? (
                <button
                  type="button"
                  className="password-toggle btn btn-quiet btn-sm"
                  aria-label={revealed ? "Hide password" : "Show password"}
                  aria-pressed={revealed}
                  onClick={() => setRevealed((current) => !current)}
                >
                  {revealed ? "Hide" : "Show"}
                </button>
              ) : null}
            </div>
          )}
          <span id={helpId} className="field-help">
            {help ?? "\u00a0"}
          </span>
          {message ? (
            <span id={errorId} className="field-error" role="alert">
              {message}
            </span>
          ) : null}
        </div>
      )}
    />
  );
}

interface CheckboxFieldProps<T extends FieldValues> {
  name: FieldPath<T>;
  label: string;
  disabled?: boolean;
}

export function CheckboxField<T extends FieldValues>({ name, label, disabled }: CheckboxFieldProps<T>) {
  const { control } = useFormContext<T>();
  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <label className="checkbox-field">
          <input
            type="checkbox"
            ref={field.ref}
            name={field.name}
            checked={Boolean(field.value)}
            onChange={(event) => field.onChange(event.target.checked)}
            onBlur={field.onBlur}
            disabled={disabled}
          />
          {label}
        </label>
      )}
    />
  );
}
