import type { CalcResult } from "./calc.ts";
import type { DocLine, Role } from "./types.ts";

export type Permission =
  | "write"
  | "viewOperations"
  | "viewRequests"
  | "viewCommercialPricing"
  | "viewFinancials"
  | "manageFinance"
  | "viewCosts"
  | "editCosts"
  | "editPricing"
  | "manageCompany"
  | "manageTeam"
  | "viewAudit";

const ROLE_PERMISSIONS: Record<Role, Record<Permission, boolean>> = {
  boss: {
    write: true,
    viewOperations: true,
    viewRequests: true,
    viewCommercialPricing: true,
    viewFinancials: true,
    manageFinance: true,
    viewCosts: true,
    editCosts: true,
    editPricing: true,
    manageCompany: true,
    manageTeam: true,
    viewAudit: true,
  },
  admin: {
    write: true,
    viewOperations: true,
    viewRequests: true,
    viewCommercialPricing: true,
    viewFinancials: true,
    manageFinance: true,
    viewCosts: true,
    editCosts: false,
    editPricing: false,
    manageCompany: false,
    manageTeam: false,
    viewAudit: true,
  },
  sales: {
    write: true,
    viewOperations: false,
    viewRequests: true,
    viewCommercialPricing: true,
    viewFinancials: false,
    manageFinance: false,
    viewCosts: false,
    editCosts: false,
    editPricing: false,
    manageCompany: false,
    manageTeam: false,
    viewAudit: false,
  },
  operations: {
    write: true,
    viewOperations: true,
    viewRequests: false,
    viewCommercialPricing: false,
    viewFinancials: false,
    manageFinance: false,
    viewCosts: false,
    editCosts: false,
    editPricing: false,
    manageCompany: false,
    manageTeam: false,
    viewAudit: false,
  },
  finance: {
    write: false,
    viewOperations: false,
    viewRequests: false,
    viewCommercialPricing: true,
    viewFinancials: true,
    manageFinance: true,
    viewCosts: false,
    editCosts: false,
    editPricing: false,
    manageCompany: false,
    manageTeam: false,
    viewAudit: true,
  },
  viewer: {
    write: false,
    viewOperations: true,
    viewRequests: false,
    viewCommercialPricing: false,
    viewFinancials: false,
    manageFinance: false,
    viewCosts: false,
    editCosts: false,
    editPricing: false,
    manageCompany: false,
    manageTeam: false,
    viewAudit: false,
  },
};

const PERMISSION_ERRORS: Record<Permission, string> = {
  write: "You have read-only access.",
  viewOperations: "Operations records are not available for this role.",
  viewRequests: "Client requests are not available for this role.",
  viewCommercialPricing: "Commercial prices are not available for this role.",
  viewFinancials: "Financial records are not available for this role.",
  manageFinance: "You have read-only access to financial records.",
  viewCosts: "You do not have permission to view costs.",
  editCosts: "Only the boss can record or change costs.",
  editPricing: "Only the boss can manage base pricing.",
  manageCompany: "Only the boss can change company settings.",
  manageTeam: "Only the boss can manage teammates.",
  viewAudit: "The audit log is not available for this role.",
};

export function hasPermission(
  role: Role | Record<Permission, boolean> | null | undefined,
  permission: Permission,
): boolean {
  if (!role) return false;
  if (typeof role === "object") return role[permission] === true;
  return ROLE_PERMISSIONS[role]?.[permission] === true;
}

export function hideCosts<T extends { lines?: DocLine[]; totals?: CalcResult; costNotes?: string }>(
  role: Role,
  doc: T,
): T {
  if (hasPermission(role, "viewCosts")) return doc;
  return {
    ...doc,
    costNotes: "",
    lines: doc.lines?.map((line) => ({
      ...line,
      unitCostCents: 0,
      breakdownItems: line.breakdownItems?.map((item) => ({ ...item, unitPriceCents: 0 })),
    })),
    totals: doc.totals
      ? {
          ...doc.totals,
          costCents: 0,
          profitCents: 0,
          marginBps: 0,
          lines: doc.totals.lines.map((line) => ({ ...line, costCents: 0 })),
        }
      : doc.totals,
  };
}

export function protectQuoteLineCosts<T extends Pick<DocLine, "unitCostCents" | "breakdownItems">>(
  role: Role | Record<Permission, boolean>,
  line: T,
  previous?: T,
): T {
  if (hasPermission(role, "editCosts")) return line;
  return {
    ...line,
    unitCostCents: previous?.unitCostCents ?? 0,
    breakdownItems: previous?.breakdownItems ?? [],
  };
}

export function assertPermission(role: Role | Record<Permission, boolean>, permission: Permission): void {
  if (!hasPermission(role, permission)) {
    throw new Error(PERMISSION_ERRORS[permission]);
  }
}
