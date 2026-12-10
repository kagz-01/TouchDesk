import type { Sql } from "@/lib/db";
import { resolveWorkspaceRole } from "./enrollment.ts";

export async function grantTeamAccess(
  sql: Sql,
  {
    invitationId,
    companyId,
    email,
    role,
  }: { invitationId: string; companyId: string; email: string; role: string },
): Promise<void> {
  await sql`
    WITH invitation AS (
      INSERT INTO allowed_emails (id, company_id, email, role)
      VALUES (${invitationId}, ${companyId}, ${email}, ${role})
      ON CONFLICT (company_id, email) DO UPDATE SET role = EXCLUDED.role
      RETURNING company_id, email, role
    )
    INSERT INTO memberships (company_id, user_id, role)
    SELECT invitation.company_id, account.id, invitation.role
    FROM invitation
    JOIN "user" account ON lower(account.email) = invitation.email
    ON CONFLICT (company_id, user_id) DO UPDATE SET role = EXCLUDED.role
  `;
}

export async function acceptPendingTeamInvitations(
  sql: Sql,
  email: string,
): Promise<void> {
  const accounts = await sql<{ id: string }>`select id from "user" where lower(email) = ${email}`;
  const account = accounts[0];
  if (!account) return;
  const invitations = await sql<{ company_id: string; role: string }>`
    select company_id, role from allowed_emails where lower(email) = ${email}
    order by company_id
  `;
  for (const invitation of invitations) {
    const customRoles = await sql<{ slug: string }>`
      select slug from company_roles where company_id = ${invitation.company_id} and active = true
    `;
    const role = resolveWorkspaceRole(
      invitation.role,
      false,
      customRoles.map((item) => item.slug),
    );
    await sql`
      INSERT INTO memberships (company_id, user_id, role)
      VALUES (${invitation.company_id}, ${account.id}, ${role})
      ON CONFLICT (company_id, user_id) DO NOTHING
    `;
  }
}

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
