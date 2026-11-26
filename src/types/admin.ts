import type { AccountType, AccountStatus, Address, BalanceView } from "@/types/account";

export interface AuditLogView {
  id: string;
  actorId: string | null;
  actorRole: "CUSTOMER" | "ADMIN" | "SYSTEM" | "WEBHOOK" | "ANONYMOUS";
  action: string;
  targetType: string;
  targetId: string | null;
  outcome: "SUCCESS" | "FAILURE";
  requestId: string | null;
  ip: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AdminAccountView {
  id: string;
  userId: string;
  accountNumber: string;
  accountType: AccountType;
  accountHolder: {
    fullName: string;
    email: string;
    phone: string;
    dateOfBirth: string;
    panNumber?: string;
    address: Address & { email: string };
  };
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
  config: {
    minimumBalanceMinor: number;
    overdraftLimitMinor: number;
    interestRateBps: number;
    employerName?: string;
    salaryCreditRequired?: boolean;
    principalMinor?: number;
    tenureMonths?: number;
    maturityDate?: string;
    maturityAmountMinor?: number;
    installmentMinor?: number;
    installmentFrequency?: "MONTHLY" | "QUARTERLY";
    missedInstallments?: number;
    prematurePenaltyBps?: number;
    fundingAccountId?: string;
    settlementAccountId?: string;
    maturityProcessedAt?: string;
    closureFeeBps?: number;
    includePendingCreditsInAvailable?: boolean;
  };
  nominee?: {
    fullName: string;
    relationship: string;
    dateOfBirth?: string;
    phone?: string;
  };
}

export interface Reconciliation {
  balanced: boolean;
  internalBalanceMinor: number;
  bankBalanceMinor: number;
  differenceMinor: number;
}

export interface WebhookEventView {
  id: string;
  eventId: string;
  provider: string;
  type: string;
  status: string;
  payloadHash: string;
  payload: string;
  error?: string;
  attempts: number;
  nextRetryAt: string | null;
  leaseExpiresAt: string | null;
  processedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
