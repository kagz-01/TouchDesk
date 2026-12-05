export function assertDatabaseConfiguredForDeployment(
  databaseUrl: string | undefined,
  vercel: string | undefined,
): void {
  if (vercel === "1" && !databaseUrl?.trim()) {
    throw new Error(
      "DATABASE_URL must be configured for a Vercel deployment; refusing to use temporary PGLite storage.",
    );
  }
}
