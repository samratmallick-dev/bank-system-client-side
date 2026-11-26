import { z } from "zod";
import { amount, currency, objectId, accountNumber } from "@/schemas/common";

export const transferSchema = z.object({
  fromAccountId: objectId,
  toAccountNumber: accountNumber,
  amount,
  currency,
  description: z.string().trim().max(200).optional().or(z.literal("")),
});
export type TransferValues = z.infer<typeof transferSchema>;

export const withdrawSchema = z.object({
  fromAccountId: objectId,
  amount,
  currency,
  reference: z.string().trim().max(100).optional().or(z.literal("")),
  description: z.string().trim().max(200).optional().or(z.literal("")),
});
export type WithdrawValues = z.infer<typeof withdrawSchema>;

export const creditSchema = z.object({
  toAccountId: objectId,
  amount,
  currency,
  description: z.string().trim().max(200).optional().or(z.literal("")),
  reference: z.string().trim().max(100).optional().or(z.literal("")),
});
export type CreditValues = z.infer<typeof creditSchema>;

export const feeSchema = z.object({
  accountId: objectId,
  amount,
  currency,
  description: z.string().trim().max(200).optional().or(z.literal("")),
});
export type FeeValues = z.infer<typeof feeSchema>;

export const reversalSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Give a reason of at least 3 characters.")
    .max(200),
  allowNegativeBalance: z.boolean().optional(),
});
export type ReversalValues = z.infer<typeof reversalSchema>;
