import type { AccountType, Address } from "@/types/account";

export interface BankView {
  id: string;
  name: string;
  code: string;
  identifier: string;
  status: "ACTIVE" | "INACTIVE";
  supportedAccountTypes: AccountType[];
  createdAt: string;
  updatedAt: string;
}

export interface BankBranchView {
  id: string;
  bankId: string;
  bankName: string;
  bankCode: string;
  name: string;
  code: string;
  ifscCode: string;
  address: Address;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
  updatedAt: string;
}
