import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "@/lib/db";
import { presetPermissions } from "./dynamic-roles.ts";
import {
  assertCanManageShareLink,
  assertShareTarget,
  createShareLinkRecord,
  findActiveShareLink,
  isShareDocumentKind,
  recordShareLinkAccess,
} from "./share-links.ts";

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

test("share-link permissions follow the document's staff module", () => {
  assert.doesNotThrow(() => assertCanManageShareLink(presetPermissions("sales"), "quote"));
  assert.doesNotThrow(() => assertCanManageShareLink(presetPermissions("sales"), "ratecard"));
  assert.throws(
    () => assertCanManageShareLink(presetPermissions("sales"), "invoice"),
    /read-only access to financial records/,
  );
  assert.doesNotThrow(() => assertCanManageShareLink(presetPermissions("operations"), "delivery"));
  assert.throws(
    () => assertCanManageShareLink(presetPermissions("operations"), "quote"),
    /Commercial prices are not available/,
  );
  assert.doesNotThrow(() => assertCanManageShareLink(presetPermissions("finance"), "statement"));
  assert.throws(
    () => assertCanManageShareLink(presetPermissions("finance"), "jobcard"),
    /read-only access/,
  );
});

test("share target kinds are recognized and company-scoped", async () => {
  const db = new PGlite();
  const sql = createSql(db);
  try {
    await db.exec(`
      CREATE TABLE quotations (id text, company_id text);
      CREATE TABLE invoices (id text, company_id text);
      CREATE TABLE delivery_notes (id text, company_id text);
      CREATE TABLE receipts (id text, company_id text);
      CREATE TABLE clients (id text, company_id text);
      CREATE TABLE job_cards (id text, company_id text);
      CREATE TABLE rate_cards (id text, company_id text);
      INSERT INTO quotations VALUES ('quote-a', 'company-a'), ('quote-b', 'company-b');
      INSERT INTO invoices VALUES ('invoice-a', 'company-a');
      INSERT INTO delivery_notes VALUES ('delivery-a', 'company-a');
      INSERT INTO receipts VALUES ('receipt-a', 'company-a');
      INSERT INTO clients VALUES ('client-a', 'company-a');
      INSERT INTO job_cards VALUES ('jobcard-a', 'company-a');
      INSERT INTO rate_cards VALUES ('ratecard-a', 'company-a');
    `);

    assert.equal(isShareDocumentKind("quote"), true);
    assert.equal(isShareDocumentKind("unknown"), false);
    for (const [kind, id] of [
      ["quote", "quote-a"],
      ["invoice", "invoice-a"],
      ["delivery", "delivery-a"],
      ["receipt", "receipt-a"],
      ["statement", "client-a"],
      ["jobcard", "jobcard-a"],
      ["ratecard", "ratecard-a"],
    ] as const) {
      await assertShareTarget(sql, "company-a", kind, id);
    }
    await assert.rejects(assertShareTarget(sql, "company-a", "quote", "quote-b"), /access denied/);
  } finally {
    await db.close();
  }
});

test("share links are reused until revoked or expired", async () => {
  const db = new PGlite();
  const sql = createSql(db);
  try {
    await db.exec(`
      CREATE TABLE share_links (
        token text PRIMARY KEY,
        company_id text NOT NULL,
        kind text NOT NULL,
        doc_id text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        expires_at timestamptz,
        revoked_at timestamptz
      );
      CREATE TABLE share_link_accesses (
        id bigserial PRIMARY KEY,
        token text NOT NULL REFERENCES share_links(token),
        accessed_at timestamptz NOT NULL DEFAULT now()
      );
      INSERT INTO share_links (token, company_id, kind, doc_id, expires_at, revoked_at, created_at) VALUES
        ('legacy', 'company-a', 'quote', 'quote-a', null, null, now() - interval '2 days'),
        ('active', 'company-a', 'quote', 'quote-a', now() + interval '1 day', null, now() - interval '1 day'),
        ('expired', 'company-a', 'quote', 'quote-a', now() - interval '1 day', null, now() - interval '3 days'),
        ('revoked', 'company-a', 'quote', 'quote-a', null, now(), now() - interval '4 days');
    `);

    assert.ok(await findActiveShareLink(sql, "active"));
    assert.equal(await findActiveShareLink(sql, "expired"), undefined);
    assert.equal(await findActiveShareLink(sql, "revoked"), undefined);

    const reused = await createShareLinkRecord(sql, "replacement", "company-a", "quote", "quote-a");
    assert.equal(reused.token, "active");
    assert.deepEqual(reused.replacedTokens, []);
    assert.ok(await findActiveShareLink(sql, "legacy"));
    assert.equal(await findActiveShareLink(sql, "replacement"), undefined);

    await sql`update share_links set revoked_at = now() where token in ('active', 'legacy')`;
    const created = await createShareLinkRecord(sql, "replacement", "company-a", "quote", "quote-a");
    assert.equal(created.token, "replacement");
    assert.deepEqual(created.replacedTokens, []);
    const dates = (await sql<{ created_at: Date; expires_at: Date }>`
      select created_at, expires_at from share_links where token = 'replacement'
    `)[0];
    assert.ok(dates);
    assert.equal(dates.expires_at.getTime() - dates.created_at.getTime(), 90 * 24 * 60 * 60 * 1000);
    assert.ok(await findActiveShareLink(sql, "replacement"));
    assert.equal(await findActiveShareLink(sql, "legacy"), undefined);

    await recordShareLinkAccess(sql, "replacement");
    assert.equal(
      (await sql<{ count: number }>`select count(*) as count from share_link_accesses where token = 'replacement'`)[0]?.count,
      1,
    );
  } finally {
    await db.close();
  }
});
