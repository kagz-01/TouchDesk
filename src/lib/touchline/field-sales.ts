import type { Role } from "./types.ts";

export function assertCanCreateFieldLead(role: Role): void {
  if (!["boss", "admin", "sales"].includes(role)) {
    throw new Error("Only boss, admin, or sales staff can record a field lead.");
  }
}

export function assertCanApproveQuotation(role: Role): void {
  if (!["boss", "admin"].includes(role)) {
    throw new Error("Only a boss or admin can approve or reject a quotation.");
  }
}

export function assertQuotationStatusMutable(status: string): void {
  if (status === "accepted") {
    throw new Error("An accepted quotation cannot be reclassified. Create a revision to change its terms.");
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
