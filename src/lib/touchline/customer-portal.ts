import { timingSafeEqual } from "node:crypto";

export const CUSTOMER_REQUEST_TYPES = [
  "quote",
  "rate_card",
  "invoice",
  "delivery_note",
  "general",
] as const;

export type CustomerRequestType = typeof CUSTOMER_REQUEST_TYPES[number];

export function customerRequestType(value: unknown): CustomerRequestType {
  if (value === undefined) return "quote";
  const type = typeof value === "string"
    ? CUSTOMER_REQUEST_TYPES.find((candidate) => candidate === value)
    : undefined;
  if (type) return type;
  throw new Error("Request type is invalid.");
}

export function normalizeCustomerEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function customerSafeJobStage(stage: string): string {
  switch (stage) {
    case "Approved":
      return "Confirmed";
    case "Artwork":
      return "Preparing artwork";
    case "Production / Sourcing":
      return "In production";
    case "Ready":
      return "Ready for delivery";
    case "Delivery / Installation":
      return "Delivery or installation";
    case "Completed":
      return "Completed";
    case "Cancelled":
      return "Cancelled";
    default:
      return "In progress";
  }
}

export function customerSafeDeliveryStatus(status: string): string | null {
  switch (status) {
    case "dispatched":
      return "Dispatched";
    case "in_transit":
      return "In transit";
    case "delivered":
      return "Delivered";
    case "signed":
      return "Received";
    case "installed":
      return "Installation complete";
    case "completed":
      return "Completed";
    case "failed":
      return "Delivery update needed";
    case "return_visit":
      return "Follow-up visit required";
    default:
      return null;
  }
}

export function customerInvoiceStatus(input: {
  status: string;
  kind: string;
  dueDate: string;
  balanceCents: number;
  settledCents: number;
  today: string;
}): string | null {
  if (input.status === "draft" || input.status === "void" || input.kind === "proforma") {
    return null;
  }
  if (input.balanceCents <= 0) return "paid";
  if (input.dueDate && input.dueDate < input.today) return "overdue";
  if (input.settledCents > 0) return "partial";
  return "issued";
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
