import type { ReactNode } from "react";
import { ApiClientError } from "@/lib/errors";

export function LoadingRows({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading data" className="panel panel-tight">
      {Array.from({ length: rows }, (_, index) => (
        <span className="skeleton" key={index} style={{ width: `${90 - index * 7}%` }} />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const normalized =
    error instanceof ApiClientError
      ? error
      : new ApiClientError({ message: "This section could not be loaded.", status: 0, code: "UNKNOWN" });
  return (
    <div className="empty" role="alert">
      <p className="empty-title">This section could not be loaded</p>
      <p>{normalized.message}</p>
      {onRetry ? (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function AsyncRegion({
  loading,
  error,
  isEmpty,
  empty,
  children,
  onRetry,
}: {
  loading: boolean;
  error: unknown;
  isEmpty: boolean;
  empty: ReactNode;
  children: ReactNode;
  onRetry?: () => void;
}) {
  if (loading) return <LoadingRows />;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  if (isEmpty) return <>{empty}</>;
  return <>{children}</>;
}
