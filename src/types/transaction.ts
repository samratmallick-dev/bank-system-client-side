export const TRANSACTION_TYPES = [
  "DEPOSIT",
  "WITHDRAWAL",
  "TRANSFER",
  "REVERSAL",
  "REFUND",
  "INTEREST_CREDIT",
  "FEE_DEBIT",
  "CLOSURE",
  "FD_FUNDING",
  "FD_MATURITY",
  "RD_MATURITY",
] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const TRANSACTION_STATUSES = [
  "PENDING",
  "COMPLETED",
  "FAILED",
  "REVERSED",
] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export interface TransactionView {
  id: string;
  type: TransactionType;
  fromAccount: string;
  toAccount: string;
  fromAccountKind: "BANK" | "INTERNAL";
  toAccountKind: "BANK" | "INTERNAL";
  amount: number;
  amountMinor: number;
  currency: string;
  status: TransactionStatus;
  idempotencyKey: string;
  description: string;
  failureReason?: string;
  initiatedBy: string;
  processedAt: string | null;
  completedAt: string | null;
  failedAt: string | null;
  reversedAt: string | null;
  reversalClaimedAt: string | null;
  reversalOf?: string;
  reference?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionListParams {
  page?: number;
  limit?: number;
  type?: TransactionType;
  status?: TransactionStatus;
  accountId?: string;
  from?: string;
  to?: string;
}

export type MoneyMovementResult = {
  transaction: TransactionView;
  idempotent: boolean;
};
