export const MINOR_PER_UNIT = 100;

export function paiseToRupees(minor: number): number {
  return minor / MINOR_PER_UNIT;
}

export function rupeesToPaise(value: string): number | null {
  const normalized = value.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.split(".");
  const minor =
    Number(whole) * MINOR_PER_UNIT + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(minor) ? minor : null;
}

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inrCompactFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatMoney(minor: number): string {
  return inrFormatter.format(minor / MINOR_PER_UNIT);
}

export function formatMoneyCompact(minor: number): string {
  return inrCompactFormatter.format(minor / MINOR_PER_UNIT);
}

export function formatSignedMoney(minor: number): string {
  const sign = minor < 0 ? "−" : "";
  return `${sign}${formatMoney(Math.abs(minor))}`;
}
