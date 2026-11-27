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

const DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;
const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

export const documentUploadSchema = z.object({
  applicationId: objectId,
  documentType: z.enum(KYC_DOCUMENT_TYPES),
  documentFile: z
    .instanceof(File, { message: "Choose a document to upload." })
    .refine(
      (file) =>
        DOCUMENT_MIME_TYPES.includes(
          file.type as (typeof DOCUMENT_MIME_TYPES)[number],
        ),
      {
        message: "Only PDF, JPEG and PNG documents are accepted.",
      },
    )
    .refine((file) => file.size > 0 && file.size <= MAX_DOCUMENT_BYTES, {
      message: "Document must be between 1 byte and 5 MB.",
    }),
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
