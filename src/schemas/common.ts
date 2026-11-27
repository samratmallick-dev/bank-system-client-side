import { z } from "zod";

export const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const EMAIL_PATTERN =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]{0,62}[a-zA-Z0-9])?@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
const RESERVED_DOMAINS = new Set([
  "example.com",
  "example.net",
  "example.org",
  "example.edu",
  "localhost",
]);
const RESERVED_SUFFIXES = [
  ".example",
  ".invalid",
  ".localhost",
  ".local",
  ".test",
];

export const deliverableEmail = z
  .string()
  .trim()
  .min(1, "Email is required.")
  .regex(EMAIL_PATTERN, "Enter a valid email address.")
  .refine((value) => {
    const domain = value.toLowerCase().split("@")[1] ?? "";
    return (
      !RESERVED_DOMAINS.has(domain) &&
      !RESERVED_SUFFIXES.some((suffix) => domain.endsWith(suffix))
    );
  }, "Use a real email address. Example and test domains are not accepted.");

export const plainEmail = z
  .string()
  .trim()
  .min(1, "Email is required.")
  .regex(EMAIL_PATTERN, "Enter a valid email address.");

export const objectId = z
  .string()
  .trim()
  .regex(/^[a-f\d]{24}$/i, "Select a valid record.");

export const pastDate = z.string().refine((value) => {
  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime()) && parsed.getTime() <= Date.now();
}, "Enter a valid past date.");

export const amount = z
  .string()
  .trim()
  .regex(
    /^\d+(\.\d{1,2})?$/,
    "Enter an amount with at most two decimal places.",
  )
  .refine(
    (value) => Number(value) > 0 && Number(value) <= 1_000_000_000,
    "Enter a valid amount.",
  );

export const addressSchema = z.object({
  addressLine1: z
    .string()
    .trim()
    .min(3, "Address line 1 must be at least 3 characters.")
    .max(200),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2, "Enter a city.").max(100),
  state: z.string().trim().min(2, "Enter a state.").max(100),
  postalCode: z.string().trim().min(3, "Enter a postal code.").max(20),
  country: z.string().trim().max(100).optional(),
});

export const accountNumber = z
  .string()
  .trim()
  .regex(/^\d{9,18}$/, "Enter 9 to 18 digits.");

export const isObjectIdString = (value: string): boolean =>
  /^[a-fA-F0-9]{24}$/.test(value);

/** Admin forms accept either a 24-character id or a full account number. */
export const accountIdentifier = z.string().trim().refine(
  (value) => isObjectIdString(value) || /^\d{9,18}$/.test(value),
  "Enter a 24-character id or a 9-18 digit account number.",
);

export const currency = z
  .string()
  .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter code.");
