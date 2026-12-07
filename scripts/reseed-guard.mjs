export function parseReseedCompanyId(args) {
  if (args.length !== 2 || args[0] !== "--confirm-company" || !args[1]?.trim()) {
    return null;
  }
  return args[1].trim();
}

export function canRunReseed(environment, databaseUrl) {
  if (typeof databaseUrl !== "string" || databaseUrl.trim() === "") return false;

  let url;
  try {
    url = new URL(databaseUrl);
  } catch {
    return false;
  }

  if (!["postgres:", "postgresql:"].includes(url.protocol)) return false;

  const host = url.hostname.replace(/^\[|\]$/g, "");
  return ["localhost", "127.0.0.1", "::1"].includes(host)
    && environment.TOUCHDESK_ALLOW_RESEED === "YES"
    && environment.NODE_ENV !== "production"
    && environment.VERCEL !== "1"
    && environment.VERCEL_ENV !== "production";
}
