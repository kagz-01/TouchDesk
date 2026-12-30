import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "@/lib/db";
import { buildCompanyExport } from "./company-export.server.ts";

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

const companyScopedTables = [
  "memberships",
  "allowed_emails",
  "doc_sequences",
  "clients",
  "contacts",
  "sites",
  "catalog_items",
  "quotations",
  "rate_cards",
  "rate_card_items",
  "jobs",
  "job_readiness_items",
  "job_artwork_revisions",
  "job_quality_checks",
  "job_cards",
  "delivery_notes",
  "invoices",
  "credit_notes",
  "payments",
  "receipts",
  "requests",
  "suppliers",
  "purchases",
  "expenses",
  "compliance_docs",
  "custom_form_templates",
  "custom_form_template_versions",
  "custom_form_submissions",
  "audit_log",
] as const;

test("company export is Boss-only, company-scoped, and omits bearer credentials", async () => {
  const db = new PGlite();
  const sql = createSql(db);
  try {
    await db.exec(`
      CREATE TABLE companies (id text, legal_name text, public_request_token text);
      INSERT INTO companies VALUES
        ('company-a', 'Touchline', 'company-request-secret'),
        ('company-b', 'Other Company', 'other-request-secret');
      CREATE TABLE files (id text, company_id text, filename text, data_base64 text);
      CREATE TABLE share_links (
        token text, company_id text, kind text, doc_id text,
        created_at timestamptz, expires_at timestamptz, revoked_at timestamptz
      );
      CREATE TABLE share_link_accesses (token text, accessed_at timestamptz);
      CREATE TABLE quote_share_events (
        id text, company_id text, quote_id text, recipient_email text, channel text, sent_by text
      );
      CREATE TABLE customer_document_share_events (
        id text, company_id text, document_kind text, document_id text,
        recipient_email text, channel text, sent_by text
      );
      INSERT INTO files VALUES
        ('file-a', 'company-a', 'artwork.png', 'YmFzZTY0LWFydHdvcms='),
        ('file-b', 'company-b', 'other.png', 'b3RoZXI=');
      INSERT INTO share_links VALUES
        ('active-bearer-secret', 'company-a', 'quote', 'quote-a', now(), now() + interval '1 day', null),
        ('other-bearer-secret', 'company-b', 'quote', 'quote-b', now(), now() + interval '1 day', null);
      INSERT INTO share_link_accesses VALUES
        ('active-bearer-secret', now()),
        ('other-bearer-secret', now());
      INSERT INTO quote_share_events VALUES
        ('event-a', 'company-a', 'quote-a', 'customer@example.test', 'email', 'staff-a'),
        ('event-b', 'company-b', 'quote-b', 'other@example.test', 'whatsapp', 'staff-b');
      INSERT INTO customer_document_share_events VALUES
        ('doc-event-a', 'company-a', 'ratecard', 'ratecard-a', 'customer@example.test', 'email', 'staff-a'),
        ('doc-event-b', 'company-b', 'invoice', 'invoice-b', 'other@example.test', 'whatsapp', 'staff-b');
    `);
    for (const table of companyScopedTables) {
      if (table === "audit_log") {
        await db.exec(`
          CREATE TABLE audit_log (
            id text, company_id text, entity text, entity_id text, detail text
          );
          INSERT INTO audit_log VALUES
            ('audit-a', 'company-a', 'share_link', 'active-bearer-secret', 'replaced by new-bearer-secret'),
            ('audit-b', 'company-b', 'invoice', 'invoice-b', 'other company data');
        `);
        continue;
      }
      await db.exec(`CREATE TABLE ${table} (id text, company_id text, sample text)`);
      await db.query(`INSERT INTO ${table} VALUES ($1, $2, $3)`, [
        `${table}-a`,
        "company-a",
        "company data",
      ]);
      await db.query(`INSERT INTO ${table} VALUES ($1, $2, $3)`, [
        `${table}-b`,
        "company-b",
        "other company data",
      ]);
    }

    await assert.rejects(buildCompanyExport(sql, "company-a", "admin"), /Only the boss/);
    await assert.rejects(buildCompanyExport(sql, "company-a", "viewer"), /Only the boss/);
    const result = JSON.parse(await buildCompanyExport(sql, "company-a", "boss")) as {
      company: Record<string, unknown>;
      tables: Record<string, Record<string, unknown>[]>;
      excluded: string[];
    };

    assert.equal(result.company["public_request_token"], undefined);
    assert.deepEqual(
      result.tables["files"]?.map((row) => row["id"]),
      ["file-a"],
    );
    assert.equal(result.tables["files"]?.[0]?.["data_base64"], "YmFzZTY0LWFydHdvcms=");
    assert.equal(result.tables["audit_log"]?.[0]?.["entity_id"], "[redacted]");
    assert.equal(result.tables["audit_log"]?.[0]?.["detail"], "[redacted]");
    assert.equal(result.tables["share_links"]?.[0]?.["token"], undefined);
    assert.equal(result.tables["share_link_accesses"]?.[0]?.["token"], undefined);
    assert.deepEqual(
      result.tables["quote_share_events"]?.map((row) => row["recipient_email"]),
      ["customer@example.test"],
    );
    assert.deepEqual(
      result.tables["customer_document_share_events"]?.map((row) => row["document_id"]),
      ["ratecard-a"],
    );
    assert.ok(result.excluded.some((item) => item.includes("Public-share bearer tokens")));
    assert.equal(
      JSON.stringify(result).includes("active-bearer-secret"),
      false,
    );
    assert.equal(
      JSON.stringify(result).includes("other company data"),
      false,
    );
  } finally {
    await db.close();
  }
});

test("company export reports when the attachment size limit is exceeded", async () => {
  const sql = Object.assign(
    async <T>(): Promise<T[]> => [],
    {
      query: async <T>(): Promise<T[]> =>
        [{ total_bytes: 25 * 1024 * 1024 + 1 }] as T[],
      transaction: async () => {
        throw new Error("Transactions are not used in this test.");
      },
    },
  ) as Sql;

  await assert.rejects(
    buildCompanyExport(sql, "company-a", "boss"),
    /Company attachments exceed the 25 MB export limit/,
  );
});
