export function requireInvoicePercent(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 100) {
    throw new Error("Enter an agreed invoice percentage from 1 to 100.");
  }
  return value;
}
