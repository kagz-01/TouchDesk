export type TenantDatabaseStatus = "provisioning" | "active" | "suspended" | "archived";

export type TenantDatabaseMapping = {
  companyId: string;
  databaseSlug: string;
  databaseSecretRef: string;
  status: TenantDatabaseStatus;
};

const STATUSES: readonly TenantDatabaseStatus[] = [
  "provisioning",
  "active",
  "suspended",
  "archived",
];

export function parseTenantDatabaseStatus(value: unknown): TenantDatabaseStatus {
  const status = typeof value === "string"
    ? STATUSES.find((candidate) => candidate === value)
    : undefined;
  if (!status) throw new Error("Invalid tenant database status.");
  return status;
}

export function normalizeTenantDatabaseSlug(value: unknown): string {
  const slug = String(value ?? "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{2,62}$/.test(slug)) {
    throw new Error("Tenant database slug must contain 3–63 letters, numbers, or hyphens.");
  }
  return slug;
}

export function normalizeTenantDatabaseSecretRef(value: unknown): string {
  const ref = String(value ?? "").trim();
  if (!/^[A-Z][A-Z0-9_]{2,63}$/.test(ref)) {
    throw new Error("Tenant database secret reference must be an environment-key name.");
  }
  return ref;
}

export function resolveTenantDatabaseUrl(
  mapping: TenantDatabaseMapping,
  environment: Record<string, string | undefined>,
): string {
  const status = parseTenantDatabaseStatus(mapping.status);
  if (status !== "active") {
    throw new Error(`Tenant database is ${status}; routing is blocked.`);
  }
  normalizeTenantDatabaseSlug(mapping.databaseSlug);
  const secretRef = normalizeTenantDatabaseSecretRef(mapping.databaseSecretRef);
  if (!mapping.companyId.trim()) throw new Error("Tenant company ID is required.");
  const url = environment[secretRef]?.trim();
  if (!url) throw new Error(`Tenant database credential is missing: ${secretRef}`);
  if (!/^postgres(?:ql)?:\/\//.test(url)) {
    throw new Error("Tenant database credential must be a PostgreSQL connection URL.");
  }
  return url;
}
