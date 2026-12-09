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

export function assertQuotationStatusMutable(status: string): void {
  if (status === "accepted") {
    throw new Error("An accepted quotation cannot be reclassified. Create a revision to change its terms.");
  }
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
