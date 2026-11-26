import type { ReactNode } from "react";

type Tone = "neutral" | "success" | "error" | "warning" | "info";

export function StatusBadge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: Tone;
}) {
  return (
    <span className="badge" data-tone={tone}>
      {tone !== "neutral" ? <span className="dot-glyph" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

const ACCOUNT_TONES: Record<string, Tone> = {
  ACTIVE: "success",
  PENDING_KYC: "warning",
  PENDING_APPROVAL: "warning",
  FROZEN: "warning",
  BLOCKED: "error",
  DORMANT: "info",
  CLOSED: "neutral",
};

const TRANSACTION_TONES: Record<string, Tone> = {
  COMPLETED: "success",
  PENDING: "warning",
  FAILED: "error",
  REVERSED: "info",
};

const KYC_TONES: Record<string, Tone> = {
  VERIFIED: "success",
  PENDING: "warning",
  UNDER_REVIEW: "info",
  REJECTED: "error",
  REQUIRES_CORRECTION: "warning",
  NOT_SUBMITTED: "neutral",
};

export function AccountStatus({ status }: { status: string }) {
  return <StatusBadge tone={ACCOUNT_TONES[status] ?? "neutral"}>{status.replaceAll("_", " ")}</StatusBadge>;
}

export function TransactionStatus({ status }: { status: string }) {
  return <StatusBadge tone={TRANSACTION_TONES[status] ?? "neutral"}>{status}</StatusBadge>;
}

export function KycStatus({ status }: { status: string }) {
  return <StatusBadge tone={KYC_TONES[status] ?? "neutral"}>{status.replaceAll("_", " ")}</StatusBadge>;
}
