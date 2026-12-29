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
  | "manageWorkspace"
  | "manageTeam"
  | "viewAudit"
  | "viewForms"
  | "manageForms";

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
    manageWorkspace: true,
    manageTeam: true,
    viewAudit: true,
    viewForms: true,
    manageForms: true,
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
    editPricing: true,
    manageCompany: false,
    manageWorkspace: true,
    manageTeam: false,
    viewAudit: true,
    viewForms: true,
    manageForms: true,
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
    editPricing: true,
    manageCompany: false,
    manageWorkspace: false,
    manageTeam: false,
    viewAudit: false,
    viewForms: true,
    manageForms: true,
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
    manageWorkspace: false,
    manageTeam: false,
    viewAudit: false,
    viewForms: true,
    manageForms: true,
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
    manageWorkspace: false,
    manageTeam: false,
    viewAudit: true,
    viewForms: true,
    manageForms: true,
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
    manageWorkspace: false,
    manageTeam: false,
    viewAudit: false,
    viewForms: true,
    manageForms: false,
  },
};

export function presetPermissions(role: Role): Record<Permission, boolean> {
  return { ...ROLE_PERMISSIONS[role] };
}

const PERMISSION_ERRORS: Record<Permission, string> = {
  write: "You have read-only access.",
  viewOperations: "Operations records are not available for this role.",
  viewRequests: "Client requests are not available for this role.",
  viewCommercialPricing: "Commercial prices are not available for this role.",
  viewFinancials: "Financial records are not available for this role.",
  manageFinance: "You have read-only access to financial records.",
  viewCosts: "You do not have permission to view costs.",
  editCosts: "Only the boss can record or change costs.",
  editPricing: "Only authorized pricing roles can manage base pricing.",
  manageCompany: "Only the boss can change company settings.",
  manageWorkspace: "You do not have permission to change workspace sections and modules.",
  manageTeam: "Only the boss can manage teammates.",
  viewAudit: "The audit log is not available for this role.",
  viewForms: "Forms are not available for this role.",
  manageForms: "You do not have permission to create or approve forms.",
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
  role: Role | Record<Permission, boolean>,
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

type CommercialLine = Pick<
  DocLine,
  "unitPriceCents" | "setupFeeCents" | "lineDiscountValue" | "breakdownItems"
>;

export function hideCommercialPrices<T extends {
  discountValue: number;
  lines: CommercialLine[];
  totals: CalcResult;
}>(doc: T): T {
  const zeroBucket = { netCents: 0, vatCents: 0, grossCents: 0 };
  return {
    ...doc,
    discountValue: 0,
    lines: doc.lines.map((line) => ({
      ...line,
      unitPriceCents: 0,
      setupFeeCents: 0,
      lineDiscountValue: 0,
    })),
    totals: {
      ...doc.totals,
      lines: doc.totals.lines.map((line) => ({ ...line, netCents: 0, grossCents: 0 })),
      subtotalCents: 0,
      discountCents: 0,
      byVat: { standard: { ...zeroBucket }, zero: { ...zeroBucket }, exempt: { ...zeroBucket } },
      taxableNetCents: 0,
      vatCents: 0,
      grandCents: 0,
      withholdingCents: 0,
      withholdingVatCents: 0,
      paymentsCents: 0,
      creditsCents: 0,
      balanceCents: 0,
    },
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

export function protectCatalogItemCosts<
  T extends { defaultCostCents: number; breakdownItems?: { unitPriceCents: number }[] },
>(permissions: Record<Permission, boolean>, item: T, previous?: T): T {
  if (hasPermission(permissions, "editCosts")) return item;
  return {
    ...item,
    defaultCostCents: previous?.defaultCostCents ?? 0,
    breakdownItems:
      previous?.breakdownItems ?? item.breakdownItems?.map((part) => ({ ...part, unitPriceCents: 0 })),
  };
}

export function protectRateCardItemCosts<
  T extends { floorCostCents: number; breakdownItems?: { unitPriceCents: number }[] },
>(permissions: Record<Permission, boolean>, item: T, previous?: T): T {
  if (hasPermission(permissions, "editCosts")) return item;
  return {
    ...item,
    floorCostCents: previous?.floorCostCents ?? 0,
    breakdownItems:
      previous?.breakdownItems ?? item.breakdownItems?.map((part) => ({ ...part, unitPriceCents: 0 })),
  };
}

export function assertPermission(role: Role | Record<Permission, boolean>, permission: Permission): void {
  if (!hasPermission(role, permission)) {
    throw new Error(PERMISSION_ERRORS[permission]);
  }
}

export function assertModuleWrite(
  permissions: Record<Permission, boolean>,
  modulePermission: Permission,
): void {
  assertPermission(permissions, "write");
  assertPermission(permissions, modulePermission);
}

export function assertPricingWrite(permissions: Record<Permission, boolean>): void {
  assertModuleWrite(permissions, "viewCommercialPricing");
  assertPermission(permissions, "editPricing");
}

export function assertCatalogRead(permissions: Record<Permission, boolean>): void {
  if (
    hasPermission(permissions, "viewCommercialPricing") ||
    hasPermission(permissions, "viewOperations")
  ) return;
  throw new Error("Catalog records are not available for this role.");
}

const FILE_MODULE_PERMISSIONS = {
  catalog: "viewCommercialPricing",
  job: "viewOperations",
  delivery: "viewOperations",
  job_card: "viewOperations",
} as const satisfies Record<string, Permission>;

function isFileEntity(entity: string): entity is keyof typeof FILE_MODULE_PERMISSIONS {
  return Object.prototype.hasOwnProperty.call(FILE_MODULE_PERMISSIONS, entity);
}

export function assertFilePermission(
  permissions: Record<Permission, boolean>,
  entity: string,
  write = false,
): keyof typeof FILE_MODULE_PERMISSIONS {
  if (!isFileEntity(entity)) throw new Error("Unsupported file group.");
  const modulePermission = FILE_MODULE_PERMISSIONS[entity];
  if (write) assertModuleWrite(permissions, modulePermission);
  else if (entity === "catalog") assertCatalogRead(permissions);
  else assertPermission(permissions, modulePermission);
  return entity;
}
