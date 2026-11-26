export const ACCOUNT_TYPES = [
  "SAVINGS",
  "CURRENT",
  "SALARY",
  "FIXED_DEPOSIT",
  "RECURRING_DEPOSIT",
] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const ACCOUNT_STATUSES = [
  "PENDING_KYC",
  "PENDING_APPROVAL",
  "ACTIVE",
  "FROZEN",
  "BLOCKED",
  "DORMANT",
  "CLOSED",
] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export interface Address {
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface BalanceView {
  ledgerBalanceMinor: number;
  availableBalanceMinor: number;
  pendingDebitMinor: number;
  pendingCreditMinor: number;
  reservedMinor: number;
  ledgerBalance: number;
  availableBalance: number;
  pendingDebit: number;
  pendingCredit: number;
  reserved: number;
}

export interface AccountView {
  id: string;
  userId: string;
  accountNumber: string;
  accountType: AccountType;
  accountHolder: { fullName: string };
  bankId: string;
  branchId: string;
  bank: {
    bankName: string;
    bankCode: string;
    branchName: string;
    branchCode: string;
    ifscCode: string;
    address: Address;
  };
  balance: BalanceView;
  status: AccountStatus;
  currency: string;
  isPrimary: boolean;
  openedAt: string;
  closedAt: string | null;
  closureClaimedAt: string | null;
  kycVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
}

export interface LedgerEntryView {
  id: string;
  transactionId: string;
  accountId: string;
  accountKind: "BANK" | "INTERNAL";
  direction: "DEBIT" | "CREDIT";
  amount: number;
  amountMinor: number;
  currency: string;
  balanceAfter: number;
  balanceAfterMinor: number;
  type: string;
  description: string;
  createdAt: string;
}

export interface ClosurePreview {
  accountId: string;
  premature: boolean;
  grossMinor: number;
  penaltyMinor: number;
  netPayoutMinor: number;
  maturityDate: string | null;
}
