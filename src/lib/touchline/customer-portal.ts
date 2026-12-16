import { timingSafeEqual } from "node:crypto";

export function normalizeCustomerEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function matchesCustomerPortalToken(
  supplied: string,
  expected: string,
): boolean {
  if (!supplied || !expected) return false;

  const suppliedBytes = Buffer.from(supplied);
  const expectedBytes = Buffer.from(expected);
  return suppliedBytes.length === expectedBytes.length
    && timingSafeEqual(suppliedBytes, expectedBytes);
}
