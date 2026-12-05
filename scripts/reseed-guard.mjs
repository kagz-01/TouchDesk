export function parseReseedCompanyId(args) {
  if (args.length !== 2 || args[0] !== "--confirm-company" || !args[1]?.trim()) {
    return null;
  }
  return args[1].trim();
}

export function canRunReseed(environment) {
  return environment.TOUCHDESK_ALLOW_RESEED === "YES"
    && environment.NODE_ENV !== "production"
    && environment.VERCEL !== "1"
    && environment.VERCEL_ENV !== "production";
}
