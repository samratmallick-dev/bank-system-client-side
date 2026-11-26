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
  const message = readError(errors as Record<string, unknown>, name);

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
              aria-describedby={`${String(name)}-help`}
            >
              <option value="">Select an option</option>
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
              aria-invalid={message ? true : undefined}
              aria-describedby={`${String(name)}-help`}
            />
          ) : (
            <input
              id={String(name)}
              ref={field.ref}
              name={field.name}
              type={type}
              value={(field.value as string) ?? ""}
              onChange={field.onChange}
              onBlur={field.onBlur}
              placeholder={placeholder}
              disabled={disabled}
              autoComplete={autoComplete}
              inputMode={inputMode}
              aria-invalid={message ? true : undefined}
              aria-describedby={`${String(name)}-help`}
              aria-required={required || undefined}
            />
          )}
          <span id={`${String(name)}-help`} className={message ? "field-error" : "field-help"}>
            {message ?? help ?? "\u00a0"}
          </span>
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
