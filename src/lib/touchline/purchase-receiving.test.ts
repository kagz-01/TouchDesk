import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "@/lib/db";
import { transitionPurchaseToReceived } from "./purchase-receiving.ts";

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

test("only issued purchases transition to received, and repeated receipt marking is idempotent", async () => {
  const db = new PGlite();
  const sql = createSql(db);

  try {
    await db.exec(`
      CREATE TABLE purchases (id text PRIMARY KEY, company_id text NOT NULL, status text NOT NULL);
      INSERT INTO purchases VALUES
        ('issued-a', 'company-a', 'issued'),
        ('received-a', 'company-a', 'received'),
        ('draft-a', 'company-a', 'draft'),
        ('issued-b', 'company-b', 'issued');
    `);

    const queuedEvents: Array<{ companyId: string; purchaseId: string }> = [];
    const queueReceiptEvent = async (companyId: string, purchaseId: string) => {
      queuedEvents.push({ companyId, purchaseId });
    };

    assert.equal(
      await transitionPurchaseToReceived(sql, "company-a", "issued-a", queueReceiptEvent),
      true,
    );
    assert.equal(
      await transitionPurchaseToReceived(sql, "company-a", "issued-a", queueReceiptEvent),
      false,
    );
    assert.deepEqual(
      (await db.query("SELECT status FROM purchases WHERE id = 'issued-a'")).rows,
      [{ status: "received" }],
    );
    assert.deepEqual(queuedEvents, [{ companyId: "company-a", purchaseId: "issued-a" }]);
    assert.equal(
      await transitionPurchaseToReceived(sql, "company-a", "received-a", queueReceiptEvent),
      false,
    );
    await assert.rejects(
      transitionPurchaseToReceived(sql, "company-a", "draft-a", queueReceiptEvent),
      /Only an issued purchase order can be marked received/,
    );
    await assert.rejects(
      transitionPurchaseToReceived(sql, "company-a", "issued-b", queueReceiptEvent),
      /Purchase order not found/,
    );
    assert.deepEqual(queuedEvents, [{ companyId: "company-a", purchaseId: "issued-a" }]);
  } finally {
    await db.close();
  }
});
