import { Eye, EyeOff } from "lucide-react";
import { useReveal } from "@/hooks/useReveal";

export type RevealKey = "account-number" | "balance";

type RevealValueProps = {
  value: string;
  /** Shared preference key: "account-number" or "balance". */
  revealKey: RevealKey;
  /** Shown in place of the value while hidden. */
  placeholder?: string;
  /** Human-readable name used in the toggle's accessible label. */
  label?: string;
  className?: string;
};

const DEFAULT_LABELS: Record<RevealKey, string> = {
  "account-number": "account number",
  balance: "balance",
};

const DEFAULT_PLACEHOLDERS: Record<RevealKey, string> = {
  "account-number": "••••••••••",
  balance: "₹ ••••••",
};

/** A sensitive value with an eye button to hide/unhide it. */
export function RevealValue({
  value,
  revealKey,
  placeholder,
  label,
  className,
}: RevealValueProps) {
  const { revealed, toggle } = useReveal(revealKey);
  const name = label ?? DEFAULT_LABELS[revealKey];
  const action = `${revealed ? "Hide" : "Show"} ${name}`;

  return (
    <span className={`reveal-value${className ? ` ${className}` : ""}`}>
      <span className="reveal-value-text">
        {revealed ? value : (placeholder ?? DEFAULT_PLACEHOLDERS[revealKey])}
      </span>
      <button
        type="button"
        className="reveal-toggle"
        onClick={(event) => {
          // These values can appear inside links/clickable rows — don't navigate.
          event.preventDefault();
          event.stopPropagation();
          toggle();
        }}
        aria-label={action}
        aria-pressed={revealed}
        title={action}
      >
        {revealed ? (
          <EyeOff size={14} aria-hidden="true" />
        ) : (
          <Eye size={14} aria-hidden="true" />
        )}
      </button>
    </span>
  );
}
