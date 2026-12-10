import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "@/lib/db";
import {
  acceptPendingTeamInvitations,
  grantTeamAccess,
  revokeTeamAccess,
} from "./team-access.ts";

function createSql(db: PGlite): Sql {
  const sql = (async <T>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T[]> => {
    let text = strings[0];
    for (let index = 0; index < values.length; index += 1) {
      text += `$${index + 1}${strings[index + 1]}`;
    }
    return (await db.query(text, values)).rows as T[];
  }) as Sql;
  sql.query = async <T>(text: string, params: unknown[] = []) =>
    (await db.query(text, params)).rows as T[];
  return sql;
}

test("existing teammates receive additional company memberships and signup accepts all invitations", async () => {
  const db = new PGlite();
  const sql = createSql(db);

  try {
    await db.exec(`
      CREATE TABLE "user" (id text PRIMARY KEY, email text UNIQUE NOT NULL);
      CREATE TABLE memberships (
        user_id text NOT NULL, company_id text NOT NULL, role text NOT NULL,
        PRIMARY KEY (company_id, user_id)
      );
      CREATE TABLE allowed_emails (
        id text PRIMARY KEY, company_id text NOT NULL, email text NOT NULL,
        role text NOT NULL, UNIQUE (company_id, email)
      );
      CREATE TABLE company_roles (company_id text NOT NULL, slug text NOT NULL, active boolean NOT NULL);
      INSERT INTO "user" VALUES ('staff', 'Staff@Example.com');
      INSERT INTO memberships VALUES ('staff', 'company-a', 'admin');
      INSERT INTO allowed_emails VALUES ('staff-a', 'company-a', 'staff@example.com', 'admin');
    `);

    await grantTeamAccess(sql, {
      invitationId: "staff-b",
      companyId: "company-b",
      email: "staff@example.com",
      role: "operations",
    });
    await grantTeamAccess(sql, {
      invitationId: "new-b",
      companyId: "company-b",
      email: "new@example.com",
      role: "sales",
    });
    await grantTeamAccess(sql, {
      invitationId: "new-c",
      companyId: "company-c",
      email: "new@example.com",
      role: "viewer",
    });

    assert.deepEqual(
      (await db.query("SELECT user_id FROM memberships WHERE user_id = 'new-staff'")).rows,
      [],
    );
    await db.query(`INSERT INTO "user" VALUES ('new-staff', 'New@Example.com')`);
    await acceptPendingTeamInvitations(sql, "new@example.com");

    assert.deepEqual(
      (await db.query("SELECT company_id, user_id, role FROM memberships ORDER BY user_id, company_id")).rows,
      [
        { company_id: "company-a", user_id: "staff", role: "admin" },
        { company_id: "company-b", user_id: "new-staff", role: "sales" },
        { company_id: "company-c", user_id: "new-staff", role: "viewer" },
        { company_id: "company-b", user_id: "staff", role: "operations" },
      ].sort((a, b) => `${a.user_id}:${a.company_id}`.localeCompare(`${b.user_id}:${b.company_id}`)),
    );
  } finally {
    await db.close();
  }
});

test("offboarding atomically removes team access and active sessions", async () => {
  const db = new PGlite();
  const sql = createSql(db);

  try {
    await db.exec(`
      CREATE TABLE "user" (id text PRIMARY KEY, email text UNIQUE NOT NULL);
      CREATE TABLE memberships (
        user_id text NOT NULL, company_id text NOT NULL, role text NOT NULL,
        PRIMARY KEY (company_id, user_id)
      );
      CREATE TABLE allowed_emails (
        id text PRIMARY KEY, company_id text NOT NULL, email text NOT NULL,
        role text NOT NULL, UNIQUE (company_id, email)
      );
      CREATE TABLE "session" (id text PRIMARY KEY, "userId" text NOT NULL);
      CREATE TABLE audit_log (
        id serial PRIMARY KEY, company_id text NOT NULL, user_id text NOT NULL,
        action text NOT NULL, entity text NOT NULL, entity_id text NOT NULL, detail text NOT NULL
      );
      INSERT INTO "user" VALUES ('staff', 'Staff@Example.com'), ('other', 'other@example.com');
      INSERT INTO memberships VALUES ('staff', 'company-a', 'admin'), ('other', 'company-b', 'admin');
      INSERT INTO allowed_emails VALUES ('staff-allow', 'company-a', 'staff@example.com', 'admin'),
        ('other-allow', 'company-b', 'other@example.com', 'admin');
      INSERT INTO "session" VALUES ('staff-session', 'staff'), ('other-session', 'other');
    `);

    await revokeTeamAccess(sql, {
      companyId: "company-a",
      userId: "boss",
      email: "staff@example.com",
    });

    assert.deepEqual(
      (await db.query("SELECT user_id FROM memberships ORDER BY user_id")).rows,
      [{ user_id: "other" }],
    );
    assert.deepEqual((await db.query('SELECT id FROM "session" ORDER BY id')).rows, [
      { id: "other-session" },
    ]);
    assert.deepEqual((await db.query("SELECT id FROM allowed_emails ORDER BY id")).rows, [
      { id: "other-allow" },
    ]);
    assert.deepEqual((await db.query("SELECT entity_id, detail FROM audit_log")).rows, [
      {
        entity_id: "staff@example.com",
        detail: "Removed company access and revoked active sessions.",
      },
    ]);
  } finally {
    await db.close();
  }
});
