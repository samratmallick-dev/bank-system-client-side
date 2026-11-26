import { api, requestData } from "@/api/client";
import type { ApiEnvelope } from "@/types/api";
import type { LedgerEntryView } from "@/types/account";
import type {
  MoneyMovementResult,
  TransactionListParams,
  TransactionView,
} from "@/types/transaction";

type MoneyCommand = { idempotencyKey: string };

function withKey(key: string) {
  return { headers: { "Idempotency-Key": key } };
}

export const transactionsApi = {
  transfer(
    input: {
      fromAccountId: string;
      toAccountNumber: string;
      amount: number;
      currency: string;
      description?: string;
    } & MoneyCommand,
  ) {
    const { idempotencyKey, ...body } = input;
    return requestData(
      api.post<ApiEnvelope<MoneyMovementResult>>(
        "/transactions/transfer",
        body,
        withKey(idempotencyKey),
      ),
    );
  },

  withdraw(
    input: {
      fromAccountId: string;
      amount: number;
      currency: string;
      description?: string;
      reference?: string;
    } & MoneyCommand,
  ) {
    const { idempotencyKey, ...body } = input;
    return requestData(
      api.post<ApiEnvelope<MoneyMovementResult>>(
        "/transactions/withdraw",
        body,
        withKey(idempotencyKey),
      ),
    );
  },

  deposit(
    input: {
      toAccountId: string;
      amount: number;
      currency: string;
      description?: string;
      reference?: string;
    } & MoneyCommand,
  ) {
    const { idempotencyKey, ...body } = input;
    return requestData(
      api.post<ApiEnvelope<MoneyMovementResult>>(
        "/transactions/deposit",
        body,
        withKey(idempotencyKey),
      ),
    );
  },

  credit(
    kind: "interest" | "refund",
    input: {
      toAccountId: string;
      amount: number;
      currency: string;
      description?: string;
    } & MoneyCommand,
  ) {
    const { idempotencyKey, ...body } = input;
    return requestData(
      api.post<ApiEnvelope<MoneyMovementResult>>(
        `/transactions/${kind}`,
        body,
        withKey(idempotencyKey),
      ),
    );
  },

  fee(
    input: {
      accountId: string;
      amount: number;
      currency: string;
      description?: string;
    } & MoneyCommand,
  ) {
    const { idempotencyKey, ...body } = input;
    return requestData(
      api.post<ApiEnvelope<MoneyMovementResult>>(
        "/transactions/fee",
        body,
        withKey(idempotencyKey),
      ),
    );
  },

  reverse(
    transactionId: string,
    input: { reason?: string; allowNegativeBalance?: boolean } & MoneyCommand,
  ) {
    const { idempotencyKey, ...body } = input;
    return requestData(
      api.post<ApiEnvelope<MoneyMovementResult>>(
        `/transactions/${transactionId}/reverse`,
        body,
        withKey(idempotencyKey),
      ),
    );
  },

  list(params: TransactionListParams = {}) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.type) query.set("type", params.type);
    if (params.status) query.set("status", params.status);
    if (params.accountId) query.set("accountId", params.accountId);
    if (params.from) query.set("from", params.from);
    if (params.to) query.set("to", params.to);
    const suffix = query.size ? `?${query.toString()}` : "";
    return requestData(
      api.get<
        ApiEnvelope<{
          transactions: TransactionView[];
          pagination: {
            total: number;
            limit: number;
            skip: number;
            hasMore: boolean;
          };
        }>
      >(`/transactions${suffix}`),
    );
  },

  get(id: string) {
    return requestData(
      api.get<ApiEnvelope<{ transaction: TransactionView }>>(
        `/transactions/${id}`,
      ),
    );
  },

  ledger(id: string) {
    return requestData(
      api.get<ApiEnvelope<{ ledgerEntries: LedgerEntryView[] }>>(
        `/transactions/${id}/ledger`,
      ),
    );
  },
};
