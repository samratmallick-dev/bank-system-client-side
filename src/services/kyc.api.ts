import { api, requestData } from "@/api/client";
import type { ApiEnvelope } from "@/types/api";
import type {
  KycApplicationView,
  KycDocumentType,
  KycDocumentView,
  KycStatusResult,
} from "@/types/kyc";

export interface SubmitKycInput {
  accountId: string;
  panNumber: string;
  dateOfBirth: string;
  address: {
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    email: string;
  };
}

export const kycApi = {
  submit(input: SubmitKycInput) {
    return requestData(
      api.post<ApiEnvelope<{ application: KycApplicationView }>>(
        "/kyc/submit",
        input,
      ),
    );
  },

  uploadDocument(input: {
    applicationId: string;
    documentType: KycDocumentType;
    mimeType: string;
    fileName: string;
    contentBase64: string;
  }) {
    return requestData(
      api.post<ApiEnvelope<{ document: KycDocumentView }>>(
        "/kyc/documents",
        input,
      ),
    );
  },

  status(accountId?: string) {
    const suffix = accountId
      ? `?accountId=${encodeURIComponent(accountId)}`
      : "";
    return requestData(
      api.get<ApiEnvelope<{ kyc: KycStatusResult }>>(`/kyc/status${suffix}`),
    );
  },

  pending() {
    return requestData(
      api.get<ApiEnvelope<{ applications: KycApplicationView[] }>>(
        "/admin/kyc/pending",
      ),
    );
  },

  review(kycId: string) {
    return requestData(
      api.post<ApiEnvelope<{ application: KycApplicationView }>>(
        `/admin/kyc/${kycId}/review`,
      ),
    );
  },

  approve(kycId: string) {
    return requestData(
      api.post<ApiEnvelope<{ application: KycApplicationView }>>(
        `/admin/kyc/${kycId}/approve`,
      ),
    );
  },

  reject(kycId: string, reason: string) {
    return requestData(
      api.post<ApiEnvelope<{ application: KycApplicationView }>>(
        `/admin/kyc/${kycId}/reject`,
        {
          reason,
        },
      ),
    );
  },
};
