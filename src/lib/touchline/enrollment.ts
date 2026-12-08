import type { Role } from "./types.ts";

export function isConfiguredInitialOwner(email: string, configuredEmail: string | undefined): boolean {
  const ownerEmail = configuredEmail?.trim().toLowerCase();
  return Boolean(ownerEmail && email.trim().toLowerCase() === ownerEmail);
}

export function resolveWorkspaceRole(
  allowedRole: string | undefined,
  isBootstrapOwner: boolean,
  knownCustomSlugs: readonly string[] = [],
): Role {
  if (isBootstrapOwner) return "boss";
  if (
    allowedRole === "boss"
    || allowedRole === "admin"
    || allowedRole === "sales"
    || allowedRole === "operations"
    || allowedRole === "finance"
    || allowedRole === "viewer"
  ) {
    return allowedRole;
  }
  if (!allowedRole) {
    throw new Error("This account is not on the Touchline team. Ask the boss to add your email in Settings.");
  }
  if (knownCustomSlugs.includes(allowedRole)) {
    return allowedRole as Role;
  }
  throw new Error("The Touchline team role is invalid. Ask the boss to review this account.");
}

export function assertCanRemoveTeammate({
  email,
  currentEmail,
  configuredOwnerEmail,
  role,
  bossCount,
}: {
  email: string;
  currentEmail: string;
  configuredOwnerEmail: string | undefined;
  role: string | undefined;
  bossCount: number;
}): void {
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail === currentEmail.trim().toLowerCase()) {
    throw new Error("You cannot remove your own access. Ask another boss to remove you.");
  }
  if (isConfiguredInitialOwner(normalizedEmail, configuredOwnerEmail)) {
    throw new Error("Change the designated owner configuration before removing this account.");
  }
  if (role === "boss" && bossCount <= 1) {
    throw new Error("The last boss account cannot be removed. Add another boss first.");
  }
}
