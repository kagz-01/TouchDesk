import type { Sql } from "@/lib/db";
import { isConfiguredInitialOwner } from "../touchline/enrollment.ts";

export async function isInvitedEmail(
  sql: Sql,
  email: string,
  initialOwnerEmail?: string,
): Promise<boolean> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes("@")) return false;

  const invited = await sql<{ id: string }>`
    select id from allowed_emails
    where lower(email) = ${normalizedEmail}
    limit 1
  `;
  if (invited.length > 0) return true;
  if (!isConfiguredInitialOwner(normalizedEmail, initialOwnerEmail)) return false;

  const companies = await sql<{ id: string }>`select id from companies limit 1`;
  return companies.length === 0;
}
