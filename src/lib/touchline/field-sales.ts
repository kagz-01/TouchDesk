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
