import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "@/lib/db";
import { revokeTeamAccess } from "./team-access.ts";

test("offboarding atomically removes team access and active sessions", async () => {
  const db = new PGlite();
  const sql = (async <T>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T[]> => {
    let text = strings[0];
    for (let index = 0; index < values.length; index += 1) {
      text += `$${index + 1}${strings[index + 1]}`;
    }
    return (await db.query(text, values)).rows as T[];
  }) as Sql;
  sql.query = async <T>(text: string, params: unknown[] = []) =>
    (await db.query(text, params)).rows as T[];

  try {
    await db.exec(`
      CREATE TABLE "user" (id text PRIMARY KEY, email text UNIQUE NOT NULL);
      CREATE TABLE memberships (user_id text PRIMARY KEY, company_id text NOT NULL, role text NOT NULL);
      CREATE TABLE allowed_emails (id text PRIMARY KEY, company_id text NOT NULL, email text NOT NULL);
      CREATE TABLE "session" (id text PRIMARY KEY, "userId" text NOT NULL);
      CREATE TABLE audit_log (
        id serial PRIMARY KEY, company_id text NOT NULL, user_id text NOT NULL,
        action text NOT NULL, entity text NOT NULL, entity_id text NOT NULL, detail text NOT NULL
      );
      INSERT INTO "user" VALUES ('staff', 'Staff@Example.com'), ('other', 'other@example.com');
      INSERT INTO memberships VALUES ('staff', 'company-a', 'admin'), ('other', 'company-b', 'admin');
      INSERT INTO allowed_emails VALUES ('staff-allow', 'company-a', 'staff@example.com'),
        ('other-allow', 'company-b', 'other@example.com');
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
