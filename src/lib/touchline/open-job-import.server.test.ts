import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db.ts";
import { insertImportedJobWithAllocations } from "./open-job-import.server.ts";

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

async function createImportDb() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE jobs (
      id text PRIMARY KEY, company_id text NOT NULL, number text NOT NULL,
      quote_id text NOT NULL, client_id text NOT NULL, division text NOT NULL,
      title text NOT NULL, lpo_number text NOT NULL DEFAULT '', stage text NOT NULL,
      deadline date, priority text NOT NULL, assignee text NOT NULL, notes text NOT NULL
    );
    CREATE TABLE quote_allocations (
      id text PRIMARY KEY, company_id text NOT NULL, quote_id text NOT NULL,
      child_type text NOT NULL CHECK (child_type IN ('job', 'delivery')),
      child_id text NOT NULL, source_line_id text NOT NULL,
      qty_milli bigint NOT NULL CHECK (qty_milli > 0)
    );
  `);
  const migration = await readFile(
    fileURLToPath(new URL("../../../migrations/zz_20261222_open_job_migration_metadata.sql", import.meta.url)),
    "utf8",
  );
  await db.exec(migration);
  return db;
}

function importedJob(overrides: Partial<Parameters<typeof insertImportedJobWithAllocations>[1]> = {}) {
  return {
    id: "job-1",
    companyId: "company-1",
    number: "JOB-0001",
    quoteId: "quote-1",
    clientId: "client-1",
    division: "branding",
    title: "Retail refresh",
    lpoNumber: "PO-1",
    deadline: "2026-12-30",
    priority: "normal",
    assignee: "Importer",
    notes: "Source stage: Production",
    sourceReference: "SOURCE-JOB-1",
    allocations: [
      { id: "allocation-1", sourceLineId: "line-1", qtyMilli: 2000 },
      { id: "allocation-2", sourceLineId: "line-2", qtyMilli: 1000 },
    ],
    ...overrides,
  };
}

test("imported jobs and all quote allocations are created atomically and On Hold", async () => {
  const db = await createImportDb();
  try {
    const sql = createSql(db);
    const id = await insertImportedJobWithAllocations(sql, importedJob());
    assert.equal(id, "job-1");
    assert.deepEqual(
      (await db.query(`
        SELECT id, quote_id, client_id, stage, migration_source_ref, migration_quote_id
        FROM jobs
      `)).rows,
      [{
        id: "job-1",
        quote_id: "quote-1",
        client_id: "client-1",
        stage: "On Hold",
        migration_source_ref: "SOURCE-JOB-1",
        migration_quote_id: "quote-1",
      }],
    );
    assert.deepEqual(
      (await db.query(`
        SELECT source_line_id, qty_milli, child_id
        FROM quote_allocations
        ORDER BY source_line_id
      `)).rows,
      [
        { source_line_id: "line-1", qty_milli: 2000, child_id: "job-1" },
        { source_line_id: "line-2", qty_milli: 1000, child_id: "job-1" },
      ],
    );
  } finally {
    await db.close();
  }
});

test("a failed allocation rolls back its imported job and source reference", async () => {
  const db = await createImportDb();
  try {
    const sql = createSql(db);
    await db.exec(`
      INSERT INTO quote_allocations
        (id, company_id, quote_id, child_type, child_id, source_line_id, qty_milli)
      VALUES ('allocation-1', 'company-1', 'other-quote', 'job', 'other-job', 'other-line', 1000);
    `);
    await assert.rejects(
      insertImportedJobWithAllocations(sql, importedJob()),
      /quote_allocations_pkey/,
    );
    assert.equal((await db.query("SELECT id FROM jobs")).rows.length, 0);
    assert.equal((await db.query("SELECT id FROM quote_allocations")).rows.length, 1);
    await insertImportedJobWithAllocations(
      sql,
      importedJob({
        allocations: [
          { id: "allocation-3", sourceLineId: "line-1", qtyMilli: 2000 },
        ],
      }),
    );
    assert.equal((await db.query("SELECT id FROM jobs")).rows.length, 1);
  } finally {
    await db.close();
  }
});

test("database uniqueness blocks case- and whitespace-duplicate source job references", async () => {
  const db = await createImportDb();
  try {
    const sql = createSql(db);
    await insertImportedJobWithAllocations(sql, importedJob());
    await assert.rejects(
      insertImportedJobWithAllocations(
        sql,
        importedJob({
          id: "job-2",
          number: "JOB-0002",
          quoteId: "quote-2",
          sourceReference: " source-job-1 ",
          allocations: [{ id: "allocation-3", sourceLineId: "line-3", qtyMilli: 1000 }],
        }),
      ),
      /jobs_migration_source_ref_unique/,
    );
    assert.equal((await db.query("SELECT id FROM jobs")).rows.length, 1);
    assert.equal((await db.query("SELECT id FROM quote_allocations")).rows.length, 2);
  } finally {
    await db.close();
  }
});
