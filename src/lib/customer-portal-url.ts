const CUSTOMER_PORTAL_BASE_URL = "https://touchlineltd.co.ke";

export function customerPortalRegistrationUrl(email?: string): string {
  const url = new URL("/account/register?division=hub", CUSTOMER_PORTAL_BASE_URL);
  const normalizedEmail = email?.trim();
  if (normalizedEmail) {
    url.hash = new URLSearchParams({ email: normalizedEmail }).toString();
  }
  return url.toString();
}
