import type { Permission } from "./permissions.ts";

export { presetPermissions } from "./permissions.ts";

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
  "manageWorkspace",
  "manageTeam",
  "viewAudit",
  "viewForms",
  "manageForms",
];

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
        : permission === "viewForms" && !("viewForms" in parsed)
          ? parsed.write === true || parsed.viewOperations === true || parsed.viewFinancials === true
        : permission === "manageForms" && !("manageForms" in parsed)
          ? parsed.write === true
        : parsed[permission] === true,
    ]),
  ) as EffectivePermissions;
}

export function customRolePreviewIdentity(role: {
  name: string;
  slug: string;
  active: boolean;
  isSystem: boolean;
  permissions: unknown;
}): {
  label: string;
  role: string;
  permissions: EffectivePermissions;
} {
  if (!role.active || role.isSystem) {
    throw new Error("Only active company roles can be used in a workspace preview.");
  }
  return {
    label: role.name,
    role: role.slug,
    permissions: parsePermissionMap(role.permissions),
  };
}
