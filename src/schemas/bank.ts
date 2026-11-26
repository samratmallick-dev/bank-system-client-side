import { z } from "zod";
import { addressSchema } from "@/schemas/common";

export const createBankSchema = z.object({
  name: z.string().trim().min(2).max(150),
  code: z
    .string()
    .trim()
    .regex(/^[A-Z0-9]{2,20}$/, "2 to 20 letters or digits."),
  identifier: z
    .string()
    .trim()
    .regex(/^[A-Z0-9_-]{2,50}$/, "2 to 50 letters, digits, - or _."),
});
export type CreateBankValues = z.infer<typeof createBankSchema>;

export const createBranchSchema = z.object({
  bankId: z.string().trim().min(1, "Select a bank."),
  name: z.string().trim().min(2).max(150),
  code: z
    .string()
    .trim()
    .regex(/^[A-Z0-9]{2,20}$/, "2 to 20 letters or digits."),
  ifscCode: z
    .string()
    .trim()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter a valid IFSC code."),
  address: addressSchema,
});
export type CreateBranchValues = z.infer<typeof createBranchSchema>;

export const statusSchema = z.object({
  status: z.enum(["ACTIVE", "INACTIVE"]),
});
