import type { Role } from "./types.ts";

export type TenantMembership = {
  companyId: string;
  role: Role;
};

export function selectedTenantCompanyId(
  selection: { company_id?: unknown } | null | undefined,
): string | undefined {
  const companyId = selection?.company_id;
  return typeof companyId === "string" && companyId ? companyId : undefined;
}

export function resolveActiveTenantMembership(
  memberships: readonly TenantMembership[],
  selectedCompanyId: string,
  defaultCompanyId?: string,
): TenantMembership {
  if (memberships.length === 0) {
    throw new Error("This account does not belong to a company.");
  }
  const requested = selectedCompanyId.trim();
  const fallback = requested || (defaultCompanyId?.trim() ?? memberships[0].companyId);
  const active = memberships.find((membership) => membership.companyId === fallback);
  if (!active) {
    throw new Error("This account is not a member of the selected company.");
  }
  return active;
}
