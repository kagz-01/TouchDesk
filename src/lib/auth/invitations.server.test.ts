import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "@/lib/db";
import { isInvitedEmail } from "./invitations.server.ts";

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

test("sign-in invitations are case-insensitive and company allowlist scoped", async () => {
  const db = new PGlite();
  const sql = createSql(db);
  try {
    await db.exec(`
      CREATE TABLE allowed_emails (
        id text PRIMARY KEY,
        company_id text NOT NULL,
        email text NOT NULL
      );
      CREATE TABLE companies (id text PRIMARY KEY);
      INSERT INTO allowed_emails VALUES ('invite-1', 'company-a', 'staff@example.test');
      INSERT INTO companies VALUES ('company-a');
    `);

    assert.equal(await isInvitedEmail(sql, " Staff@Example.Test ", undefined), true);
    assert.equal(await isInvitedEmail(sql, "outsider@example.test", undefined), false);
    assert.equal(await isInvitedEmail(sql, "not-an-email", undefined), false);
  } finally {
    await db.close();
  }
});

test("the configured owner can bootstrap only an uninitialized workspace", async () => {
  const db = new PGlite();
  const sql = createSql(db);
  try {
    await db.exec(`
      CREATE TABLE allowed_emails (
        id text PRIMARY KEY,
        company_id text NOT NULL,
        email text NOT NULL
      );
      CREATE TABLE companies (id text PRIMARY KEY);
    `);
    assert.equal(
      await isInvitedEmail(sql, "OWNER@example.com", " owner@example.com "),
      true,
    );
    assert.equal(await isInvitedEmail(sql, "owner@example.com", undefined), false);
    await db.query("INSERT INTO companies VALUES ('company-a')");
    assert.equal(
      await isInvitedEmail(sql, "owner@example.com", "owner@example.com"),
      false,
    );
  } finally {
    await db.close();
  }
});
