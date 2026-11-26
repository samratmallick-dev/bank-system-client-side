import { api, requestData } from "@/api/client";
import type { ApiEnvelope } from "@/types/api";
import type { BankBranchView, BankView } from "@/types/bank";
import type { AccountType, Address } from "@/types/account";

export const banksApi = {
  list() {
    return requestData(api.get<ApiEnvelope<{ banks: BankView[] }>>("/banks"));
  },

  get(bankId: string) {
    return requestData(
      api.get<ApiEnvelope<{ bank: BankView }>>(`/banks/${bankId}`),
    );
  },

  branches(bankId: string) {
    return requestData(
      api.get<ApiEnvelope<{ branches: BankBranchView[] }>>(
        `/banks/${bankId}/branches`,
      ),
    );
  },

  branch(branchId: string) {
    return requestData(
      api.get<ApiEnvelope<{ branch: BankBranchView }>>(
        `/banks/branches/${branchId}`,
      ),
    );
  },

  createBank(input: {
    name: string;
    code: string;
    identifier: string;
    supportedAccountTypes?: AccountType[];
  }) {
    return requestData(
      api.post<ApiEnvelope<{ bank: BankView }>>("/banks", input),
    );
  },

  createBranch(input: {
    bankId: string;
    name: string;
    code: string;
    ifscCode: string;
    address: Omit<Address, "country"> & { country?: string };
  }) {
    return requestData(
      api.post<ApiEnvelope<{ branch: BankBranchView }>>(
        "/banks/branches",
        input,
      ),
    );
  },

  setBankStatus(id: string, status: "ACTIVE" | "INACTIVE") {
    return requestData(
      api.patch<ApiEnvelope<{ bank: BankView }>>(`/banks/${id}/status`, {
        status,
      }),
    );
  },

  setBranchStatus(id: string, status: "ACTIVE" | "INACTIVE") {
    return requestData(
      api.patch<ApiEnvelope<{ branch: BankBranchView }>>(
        `/banks/branches/${id}/status`,
        { status },
      ),
    );
  },
};
