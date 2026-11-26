import { z } from "zod";
import { objectId, PAN_PATTERN, pastDate, plainEmail } from "@/schemas/common";
import { KYC_DOCUMENT_TYPES } from "@/types/kyc";

export const kycAddressSchema = z.object({
  addressLine1: z.string().trim().min(2, "Address line 1 is required."),
  addressLine2: z.string().trim().optional().or(z.literal("")),
  city: z.string().trim().min(2, "City is required."),
  state: z.string().trim().min(2, "State is required."),
  postalCode: z.string().trim().min(2, "Postal code is required."),
  email: plainEmail,
});

export const submitKycSchema = z.object({
  accountId: objectId,
  panNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(PAN_PATTERN, "PAN must be 5 letters, 4 digits and 1 letter."),
  dateOfBirth: pastDate,
  address: kycAddressSchema,
});
export type SubmitKycValues = z.infer<typeof submitKycSchema>;

export const documentUploadSchema = z.object({
  applicationId: objectId,
  documentType: z.enum(KYC_DOCUMENT_TYPES),
  mimeType: z.enum(["application/pdf", "image/jpeg", "image/png"]),
  fileName: z.string().trim().min(1).max(255),
  contentBase64: z.string().min(1, "Choose a document to upload."),
});
export type DocumentUploadValues = z.infer<typeof documentUploadSchema>;

export const rejectKycSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "A reason of 3 to 500 characters is required.")
    .max(500),
});
export type RejectKycValues = z.infer<typeof rejectKycSchema>;
