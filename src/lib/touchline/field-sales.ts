import type { Role } from "./types.ts";
import { hasPermission, type Permission } from "./permissions.ts";

export function assertCanCreateFieldLead(role: Role | Record<Permission, boolean>): void {
  if (typeof role === "string") {
    if (["boss", "admin", "sales"].includes(role)) return;
  } else if (hasPermission(role, "write") && hasPermission(role, "viewRequests")) {
    return;
  }
  throw new Error("This role cannot record a field lead.");
}

export function assertCanApproveQuotation(role: Role): void {
  if (!canApproveQuotation(role)) {
    throw new Error("Only a boss or admin can approve or reject a quotation.");
  }
}

export function canApproveQuotation(role: string): boolean {
  return role === "boss" || role === "admin";
}

export function canSetQuotationStatus(role: string, status: string): boolean {
  if (!["draft", "sent", "viewed", "approved", "rejected", "expired"].includes(status)) {
    return false;
  }
  if (role === "sales") return status === "draft" || status === "sent";
  if (status === "approved" || status === "rejected") return canApproveQuotation(role);
  return true;
}

export function canTransitionQuotationStatus(role: string, currentStatus: string, nextStatus: string): boolean {
  if (!canSetQuotationStatus(role, nextStatus)) return false;
  if (currentStatus === "revised") return false;
  if (["approved", "accepted"].includes(currentStatus) && nextStatus !== currentStatus) return false;
  return true;
}

export function assertQuotationStatusMutable(status: string): void {
  if (status === "approved" || status === "accepted") {
    throw new Error("An approved or accepted quotation cannot be reclassified. Create a revision to change its terms.");
  }
  if (status === "revised") {
    throw new Error("This revision has been replaced.");
  }
}

export function assertQuoteSplitAllocation(
  quoteLines: Array<{ id: string; description: string; qtyMilli: number }>,
  allocated: Record<string, number>,
  requested: Array<{ sourceLineId: string; qtyMilli: number }>,
): void {
  const quoteById = new Map(quoteLines.map((line) => [line.id, line]));
  const requestedByLine = new Map<string, number>();
  for (const item of requested) {
    if (!quoteById.has(item.sourceLineId)) {
      throw new Error("A delivery item is not billable on this quotation.");
    }
    if (item.qtyMilli <= 0) continue;
    requestedByLine.set(
      item.sourceLineId,
      (requestedByLine.get(item.sourceLineId) ?? 0) + item.qtyMilli,
    );
  }
  for (const [lineId, qtyMilli] of requestedByLine) {
    const line = quoteById.get(lineId);
    if (!line) continue;
    const remaining = Math.max(0, line.qtyMilli - Math.max(0, allocated[lineId] ?? 0));
    if (qtyMilli > remaining) {
      throw new Error(`Delivery quantity exceeds the remaining quantity for "${line.description}".`);
    }
  }
}

export function remainingJobLineQuantity(
  quoteQtyMilli: number,
  allocatedQtyMilli: number | undefined,
  deliveredQtyMilli: number,
): { orderedMilli: number; qtyMilli: number } {
  const orderedMilli = Math.max(0, allocatedQtyMilli ?? quoteQtyMilli);
  return {
    orderedMilli,
    qtyMilli: Math.max(0, orderedMilli - Math.max(0, deliveredQtyMilli)),
  };
}

export function assertRequestConvertible(quoteId: string | null | undefined): void {
  if (quoteId) {
    throw new Error("This request is already linked to a quotation. Open that quotation instead.");
  }
}

export function assertQuotationApprover(
  role: Role,
  grandCents: number,
  adminLimitCents: number,
): void {
  assertCanApproveQuotation(role);
  if (role === "admin" && adminLimitCents > 0 && grandCents > adminLimitCents) {
    throw new Error("This quotation exceeds the admin approval limit. Ask the boss to approve it.");
  }
}
