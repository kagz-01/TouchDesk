import type { Permission } from "./permissions.ts";
import type { Role } from "./types.ts";

export type EffectivePermissions = Record<Permission, boolean>;

export const PERMISSION_OPTIONS: readonly Permission[] = [
  "write",
  "viewOperations",
  "viewRequests",
  "viewCommercialPricing",
  "viewFinancials",
  "manageFinance",
  "viewCosts",
  "editCosts",
  "editPricing",
  "manageCompany",
  "manageTeam",
  "viewAudit",
];

const PRESET_PERMISSIONS: Record<Role, EffectivePermissions> = {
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

export function normalizeRoleSlug(name: string): string {
  const slug = name.trim().toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  if (!/^[a-z][a-z0-9-]{1,47}$/.test(slug)) {
    throw new Error("Role name must create a usable role key.");
  }
  return slug;
}

export function presetPermissions(role: Role): EffectivePermissions {
  return { ...(PRESET_PERMISSIONS[role] ?? PRESET_PERMISSIONS.viewer) };
}

export function parsePermissionMap(value: unknown): EffectivePermissions {
  const parsed = typeof value === "string"
    ? (() => {
        try {
          return JSON.parse(value) as Record<string, unknown>;
        } catch {
          return {};
        }
      })()
    : value && typeof value === "object"
      ? value as Record<string, unknown>
      : {};
  return Object.fromEntries(
    PERMISSION_OPTIONS.map((permission) => [
      permission,
      permission === "viewOperations" && !("viewOperations" in parsed)
        ? parsed.write === true
        : permission === "viewRequests" && !("viewRequests" in parsed)
          ? parsed.viewCommercialPricing === true
        : parsed[permission] === true,
    ]),
  ) as EffectivePermissions;
}
