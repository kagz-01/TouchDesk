import type { Sql } from "@/lib/db";

export async function revokeTeamAccess(
  sql: Sql,
  { companyId, userId, email }: { companyId: string; userId: string; email: string },
): Promise<void> {
  await sql`
    WITH removed_memberships AS (
      DELETE FROM memberships
      WHERE company_id = ${companyId}
        AND user_id IN (SELECT id FROM "user" WHERE lower(email) = ${email})
      RETURNING user_id
    ), removed_allowlist AS (
      DELETE FROM allowed_emails
      WHERE company_id = ${companyId} AND lower(email) = ${email}
      RETURNING id
    ), removed_sessions AS (
      DELETE FROM "session"
      WHERE "userId" IN (SELECT id FROM "user" WHERE lower(email) = ${email})
      RETURNING id
    ), recorded AS (
      INSERT INTO audit_log (company_id, user_id, action, entity, entity_id, detail)
      VALUES (
        ${companyId}, ${userId}, ${"delete"}, ${"team"}, ${email},
        ${"Removed company access and revoked active sessions."}
      )
      RETURNING id
    )
    SELECT
      (SELECT count(*) FROM removed_memberships) AS memberships_removed,
      (SELECT count(*) FROM removed_allowlist) AS allowlist_removed,
      (SELECT count(*) FROM removed_sessions) AS sessions_revoked
    FROM recorded`;
}
