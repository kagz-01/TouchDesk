const DELIVERY_STATUSES = [
  "draft",
  "dispatched",
  "in_transit",
  "delivered",
  "signed",
  "installed",
  "completed",
  "failed",
  "return_visit",
  "void",
] as const;

export type DeliveryStatus = typeof DELIVERY_STATUSES[number];

export function parseDeliveryStatus(value: unknown): DeliveryStatus {
  const status = typeof value === "string"
    ? DELIVERY_STATUSES.find((candidate) => candidate === value)
    : undefined;
  if (!status) throw new Error("Invalid delivery or installation status.");
  return status;
}
