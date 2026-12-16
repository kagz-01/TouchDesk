import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "@/lib/db";
import { getPushRecipients } from "./push-recipients.ts";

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

test("push recipients are limited to opted-in Boss/Admin memberships in the event company", async () => {
  const db = new PGlite();
  const sql = createSql(db);

  try {
    await db.exec(`
      CREATE TABLE memberships (company_id text, user_id text, role text);
      CREATE TABLE push_subscriptions (
        id text PRIMARY KEY, company_id text, user_id text, categories_json text,
        enabled boolean NOT NULL
      );
      INSERT INTO memberships VALUES
        ('company-a', 'boss-a', 'boss'),
        ('company-a', 'admin-a', 'admin'),
        ('company-a', 'finance-a', 'finance'),
        ('company-b', 'boss-b', 'boss');
      INSERT INTO push_subscriptions VALUES
        ('boss-invoice', 'company-a', 'boss-a', '["invoice","purchase"]', true),
        ('admin-invoice', 'company-a', 'admin-a', '["invoice"]', true),
        ('finance-invoice', 'company-a', 'finance-a', '["invoice"]', true),
        ('other-company', 'company-b', 'boss-b', '["invoice"]', true),
        ('disabled', 'company-a', 'boss-a', '["invoice"]', false),
        ('wrong-category', 'company-a', 'admin-a', '["delivery"]', true),
        ('invalid-categories', 'company-a', 'admin-a', 'not-json', true);
    `);

    const invoiceRecipients = await getPushRecipients(sql, "company-a", "invoice");
    assert.deepEqual(
      invoiceRecipients.map((row) => row.id).sort(),
      ["admin-invoice", "boss-invoice"],
    );

    const purchaseRecipients = await getPushRecipients(sql, "company-a", "purchase");
    assert.deepEqual(purchaseRecipients.map((row) => row.id), ["boss-invoice"]);
  } finally {
    await db.close();
  }
});
