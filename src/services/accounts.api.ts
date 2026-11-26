import { api, requestData } from "@/api/client";
import type { ApiEnvelope } from "@/types/api";
import type {
  AccountView,
  BalanceView,
  ClosurePreview,
  LedgerEntryView,
} from "@/types/account";
import type { TransactionView } from "@/types/transaction";

export interface AccountHolderInput {
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  panNumber?: string;
  address: {
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    country?: string;
  };
}

export interface NomineeInput {
  fullName: string;
  relationship: string;
  dateOfBirth: string;
  phone?: string;
}

export interface ProductInput {
  employerName?: string;
  principalAmount?: number;
  tenureMonths?: number;
  installmentAmount?: number;
  fundingAccountId?: string;
  settlementAccountId?: string;
}

export interface CreateAccountInput {
  accountType: string;
  branchId: string;
  accountHolder: AccountHolderInput;
  nominee?: NomineeInput;
  product?: ProductInput;
  isPrimary?: boolean;
}

export const accountsApi = {
  list() {
    return requestData(
      api.get<ApiEnvelope<{ accounts: AccountView[] }>>("/accounts"),
    );
  },

  create(input: CreateAccountInput, idempotencyKey?: string) {
    return requestData(
      api.post<ApiEnvelope<{ account: AccountView; idempotent: boolean }>>(
        "/accounts",
        input,
        idempotencyKey
          ? { headers: { "Idempotency-Key": idempotencyKey } }
          : undefined,
      ),
    );
  },

  get(id: string) {
    return requestData(
      api.get<ApiEnvelope<{ account: AccountView }>>(`/accounts/${id}`),
    );
  },

  balance(id: string) {
    return requestData(
      api.get<ApiEnvelope<{ balance: BalanceView; reconciled: boolean }>>(
        `/accounts/${id}/balance`,
      ),
    );
  },

  transactions(id: string) {
    return requestData(
      api.get<ApiEnvelope<{ transactions: TransactionView[] }>>(
        `/accounts/${id}/transactions`,
      ),
    );
  },

  ledger(id: string) {
    return requestData(
      api.get<ApiEnvelope<{ ledgerEntries: LedgerEntryView[] }>>(
        `/accounts/${id}/ledger`,
      ),
    );
  },

  closurePreview(id: string) {
    return requestData(
      api.get<ApiEnvelope<{ preview: ClosurePreview }>>(
        `/accounts/${id}/closure-preview`,
      ),
    );
  },

  update(
    id: string,
    input: {
      accountHolder?: AccountHolderInput;
      nominee?: NomineeInput | null;
    },
  ) {
    return requestData(
      api.patch<ApiEnvelope<{ account: AccountView }>>(
        `/accounts/${id}`,
        input,
      ),
    );
  },

  setPrimary(id: string) {
    return requestData(
      api.put<ApiEnvelope<{ account: AccountView }>>(
        `/accounts/${id}/primary`,
        {},
      ),
    );
  },

  close(id: string, idempotencyKey: string, destinationAccountId?: string) {
    return requestData(
      api.post<ApiEnvelope<{ account: AccountView; preview: ClosurePreview }>>(
        `/accounts/${id}/close`,
        destinationAccountId ? { destinationAccountId } : {},
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },

  reconcile(id: string) {
    return requestData(
      api.post<ApiEnvelope<{ account: AccountView }>>(
        `/accounts/${id}/reconcile`,
      ),
    );
  },
};
