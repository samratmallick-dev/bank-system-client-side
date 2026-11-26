export const KYC_STATUSES = [
  "NOT_SUBMITTED",
  "PENDING",
  "UNDER_REVIEW",
  "VERIFIED",
  "REJECTED",
  "REQUIRES_CORRECTION",
] as const;
export type KycStatus = (typeof KYC_STATUSES)[number];

export const KYC_DOCUMENT_TYPES = [
  "PAN_CARD",
  "AADHAAR",
  "PASSPORT",
  "VOTER_ID",
  "ADDRESS_PROOF",
] as const;
export type KycDocumentType = (typeof KYC_DOCUMENT_TYPES)[number];

export interface KycDocumentView {
  id: string;
  applicationId: string;
  userId: string;
  documentType: KycDocumentType;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  checksum: string;
  status: "PENDING" | "VERIFIED" | "REJECTED";
  uploadedAt: string;
  reviewedAt: string | null;
}

export interface KycHistoryEntry {
  action: string;
  from: KycStatus;
  to: KycStatus;
  actorId: string;
  actorRole: "CUSTOMER" | "ADMIN" | "SYSTEM" | "WEBHOOK";
  reason: string;
  at: string;
}

export interface KycApplicationView {
  id: string;
  userId: string;
  accountId: string;
  status: Exclude<KycStatus, "NOT_SUBMITTED">;
  panMasked: string;
  dateOfBirth: string;
  address: {
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    email: string;
  };
  documentIds: string[];
  history: KycHistoryEntry[];
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewerId: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export type KycStatusResult = KycApplicationView | { status: "NOT_SUBMITTED" };

export function isSubmittedKyc(value: KycStatusResult): value is KycApplicationView {
  return value.status !== "NOT_SUBMITTED";
}
