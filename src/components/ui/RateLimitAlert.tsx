/** Inline, persistent rate-limit notice. It never clears the form. */
export function RateLimitAlert({
  message,
  remaining,
  hasRetryAfter,
}: {
  message: string;
  remaining: number;
  hasRetryAfter: boolean;
}) {
  return (
    <div className="form-error rate-alert" role="alert" aria-live="assertive">
      <strong>{message}</strong>
      <span className="small">
        {hasRetryAfter
          ? remaining > 0
            ? `Try again in ${remaining}s. Your entries are still here.`
            : "You can try again now. Your entries are still here."
          : "Wait a moment before trying again. Your entries are still here."}
      </span>
    </div>
  );
}
