import { z } from "zod";
import {
  addressSchema,
  objectId,
  PAN_PATTERN,
  pastDate,
  plainEmail,
} from "@/schemas/common";
import { ACCOUNT_TYPES } from "@/types/account";

export const accountHolderSchema = z.object({
  fullName: z.string().trim().min(3, "Enter the full name.").max(100),
  email: plainEmail,
  phone: z.string().trim().min(8, "Enter a valid phone number.").max(20),
  dateOfBirth: pastDate,
  panNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(PAN_PATTERN, "PAN must be 5 letters, 4 digits and 1 letter.")
    .optional()
    .or(z.literal("")),
  address: addressSchema,
});

/**
 * Nominee is optional. All fields are rendered, and React Hook Form creates a
 * partial object as soon as one is touched, so the group is validated only
 * when at least one field is filled. An empty group is omitted on submit.
 */
export const nomineeSchema = z
  .object({
    fullName: z.string().trim().optional().or(z.literal("")),
    relationship: z.string().trim().optional().or(z.literal("")),
    dateOfBirth: z.string().trim().optional().or(z.literal("")),
    phone: z.string().trim().min(8).max(20).optional().or(z.literal("")),
  })
  .superRefine((values, ctx) => {
    const filled = Boolean(
      values.fullName || values.relationship || values.dateOfBirth || values.phone,
    );
    if (!filled) return;

    if (!values.fullName || values.fullName.trim().length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["fullName"],
        message: "Nominee name must be at least 2 characters.",
      });
    }
    if (!values.relationship || values.relationship.trim().length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["relationship"],
        message: "Relationship is required when a nominee is added.",
      });
    }
    const dob = values.dateOfBirth ? new Date(values.dateOfBirth) : null;
    if (
      !dob ||
      Number.isNaN(dob.getTime()) ||
      dob.getTime() > Date.now() ||
      dob.getUTCFullYear() < 1900
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["dateOfBirth"],
        message: "Enter a valid past date.",
      });
    }
  });

export const nomineeInputSchema = nomineeSchema.optional();

export const productSchema = z.object({
  employerName: z.string().trim().min(2).max(150).optional().or(z.literal("")),
  principalAmount: z.string().trim().optional().or(z.literal("")),
  installmentAmount: z.string().trim().optional().or(z.literal("")),
  tenureMonths: z.string().trim().optional().or(z.literal("")),
  fundingAccountId: z.string().trim().optional().or(z.literal("")),
  settlementAccountId: z.string().trim().optional().or(z.literal("")),
});

export const createAccountSchema = z.object({
  accountType: z.enum(ACCOUNT_TYPES),
  branchId: objectId,
  isPrimary: z.boolean().optional(),
  accountHolder: accountHolderSchema,
  nominee: nomineeInputSchema.optional(),
  product: productSchema.optional(),
});
export type CreateAccountValues = z.infer<typeof createAccountSchema>;

export const updateAccountSchema = z.object({
  accountHolder: accountHolderSchema,
  nominee: nomineeSchema.nullable().optional(),
});
export type UpdateAccountValues = z.infer<typeof updateAccountSchema>;
