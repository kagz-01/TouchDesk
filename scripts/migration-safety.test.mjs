import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { test } from "node:test";

const migrationPath = (name) =>
  fileURLToPath(new URL(`../migrations/${name}`, import.meta.url));

test("delivery source quote migration preserves existing records and is repeatable", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE delivery_notes (id text PRIMARY KEY, number text NOT NULL);
      INSERT INTO delivery_notes VALUES ('delivery-1', 'DN-1');
    `);

    const migration = await readFile(
      migrationPath("zz_20261205_delivery_source_quote.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);

    assert.deepEqual(
      (await db.query("SELECT id, number, source_quote_id FROM delivery_notes")).rows,
      [{ id: "delivery-1", number: "DN-1", source_quote_id: null }],
    );
  } finally {
    await db.close();
  }
});

test("custom form version migration snapshots legacy and sectioned templates repeatably", async () => {
  const db = new PGlite();
  try {
    const legacyFields = [{
      id: "request",
      label: "Request",
      type: "text",
      required: true,
      helpText: "",
      options: [],
    }];
    const sectionedSchema = {
      version: 1,
      sections: [{ id: "section-details", label: "Details" }],
      fields: [{ ...legacyFields[0], sectionId: "section-details" }],
    };
    await db.exec(`
      CREATE TABLE custom_form_templates (
        id text PRIMARY KEY,
        company_id text NOT NULL,
        name text NOT NULL,
        category text NOT NULL,
        description text NOT NULL,
        fields_json text NOT NULL,
        created_by text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
    `);
    await db.query(
      `INSERT INTO custom_form_templates
        (id, company_id, name, category, description, fields_json, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7), ($8, $2, $9, $4, $10, $11, $7)`,
      [
        "legacy-form", "company-1", "Legacy request", "Operations",
        "Old template", JSON.stringify(legacyFields), "admin-1",
        "sectioned-form", "New request", "Sectioned template", JSON.stringify(sectionedSchema),
      ],
    );

    const migration = await readFile(
      migrationPath("zz_20261230_custom_form_versions.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);

    const rows = (await db.query(`
      SELECT template_id, version, snapshot_json
      FROM custom_form_template_versions
      ORDER BY template_id
    `)).rows;
    assert.equal(rows.length, 2);
    assert.deepEqual(JSON.parse(rows[0].snapshot_json), {
      name: "Legacy request",
      category: "Operations",
      description: "Old template",
      sections: [{ id: "section-general", label: "General" }],
      fields: legacyFields,
    });
    assert.deepEqual(JSON.parse(rows[1].snapshot_json), {
      name: "New request",
      category: "Operations",
      description: "Sectioned template",
      sections: sectionedSchema.sections,
      fields: sectionedSchema.fields,
    });
    assert.ok(rows.every((row) => row.version === 1));
  } finally {
    await db.close();
  }
});

test("company division label migration backfills Touchline and is repeatable", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE companies (id text PRIMARY KEY, legal_name text NOT NULL);
      INSERT INTO companies VALUES
        ('touchline', 'Touchline Branding Limited'),
        ('example', 'Example Company Limited');
    `);

    const migration = await readFile(
      migrationPath("zz_20261223_company_division_labels.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);

    assert.deepEqual(
      (await db.query(`
        SELECT id, division_branding_label, division_signage_label
        FROM companies
        ORDER BY id
      `)).rows,
      [
        {
          id: "example",
          division_branding_label: "Branding",
          division_signage_label: "Signage",
        },
        {
          id: "touchline",
          division_branding_label: "Touchline Branding",
          division_signage_label: "Touchline Signage",
        },
      ],
    );

    await db.exec(`
      UPDATE companies
      SET division_branding_label = 'Creative Studio'
      WHERE id = 'touchline';
    `);
    await db.exec(migration);
    assert.deepEqual(
      (await db.query(`
        SELECT division_branding_label, division_signage_label
        FROM companies
        WHERE id = 'touchline'
      `)).rows,
      [{
        division_branding_label: "Creative Studio",
        division_signage_label: "Touchline Signage",
      }],
    );
  } finally {
    await db.close();
  }
});

test("open-job source metadata migration preserves jobs and prevents duplicate migration links", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE jobs (
        id text PRIMARY KEY,
        company_id text NOT NULL,
        quote_id text NOT NULL
      );
      INSERT INTO jobs (id, company_id, quote_id)
      VALUES ('job-existing', 'company-1', 'quote-existing');
    `);

    const migration = await readFile(
      migrationPath("zz_20261222_open_job_migration_metadata.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);
    assert.deepEqual(
      (await db.query(`
        SELECT id, migration_source_ref, migration_quote_id
        FROM jobs
        ORDER BY id
      `)).rows,
      [{ id: "job-existing", migration_source_ref: "", migration_quote_id: null }],
    );

    await db.exec(`
      INSERT INTO jobs (id, company_id, quote_id, migration_source_ref, migration_quote_id)
      VALUES ('job-imported', 'company-1', 'quote-1', 'JOB-OLD-1', 'quote-1');
    `);
    await assert.rejects(
      db.exec(`
        INSERT INTO jobs (id, company_id, quote_id, migration_source_ref, migration_quote_id)
        VALUES ('job-duplicate-ref', 'company-1', 'quote-2', ' job-old-1 ', 'quote-2');
      `),
      /jobs_migration_source_ref_unique/,
    );
    await assert.rejects(
      db.exec(`
        INSERT INTO jobs (id, company_id, quote_id, migration_source_ref, migration_quote_id)
        VALUES ('job-duplicate-quote', 'company-1', 'quote-1', 'JOB-OLD-2', 'quote-1');
      `),
      /jobs_migration_quote_unique/,
    );
  } finally {
    await db.close();
  }
});

test("customer portal workflow migration preserves request data and creates scoped share events", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE requests (id text PRIMARY KEY, company_id text NOT NULL, product text NOT NULL);
      INSERT INTO requests VALUES ('request-1', 'company-1', 'Signage');
    `);

    const migration = await readFile(
      migrationPath("zz_20261216_customer_portal_workflow.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      INSERT INTO customer_document_share_events
        (company_id, document_kind, document_id, recipient_email, channel, sent_by)
      VALUES ('company-1', 'ratecard', 'ratecard-1', 'client@example.test', 'email', 'staff-1');
    `);

    assert.deepEqual(
      (await db.query("SELECT id, request_type, product FROM requests")).rows,
      [{ id: "request-1", request_type: "quote", product: "Signage" }],
    );
    assert.equal(
      (await db.query("SELECT document_kind, document_id FROM customer_document_share_events")).rows[0]?.document_kind,
      "ratecard",
    );
    await assert.rejects(
      db.exec(`
        INSERT INTO customer_document_share_events
          (company_id, document_kind, document_id, recipient_email, channel, sent_by)
        VALUES ('company-1', 'purchase', 'purchase-1', 'client@example.test', 'email', 'staff-1');
      `),
      /customer_document_share_events_document_kind_check/,
    );
  } finally {
    await db.close();
  }
});

test("session age migration clamps long sessions without changing other session data", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE "session" (
        id text PRIMARY KEY,
        token text NOT NULL,
        "createdAt" timestamptz NOT NULL,
        "expiresAt" timestamptz NOT NULL
      );
      INSERT INTO "session" VALUES
        ('long', 'token-long', '2026-12-05T00:00:00Z', '2026-12-06T00:00:00Z'),
        ('short', 'token-short', '2026-12-05T00:00:00Z', '2026-12-05T06:00:00Z'),
        ('expired', 'token-expired', '2026-12-05T00:00:00Z', '2026-12-04T23:00:00Z');
    `);

    const migration = await readFile(
      migrationPath("zz_20261206_auth_session_max_age.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);

    const sessions = (await db.query(`
        SELECT id, token, "createdAt", "expiresAt"
        FROM "session"
        ORDER BY id
      `)).rows.map((session) => ({
      ...session,
      createdAt: session.createdAt.toISOString(),
      expiresAt: session.expiresAt.toISOString(),
    }));

    assert.deepEqual(
      sessions,
      [
        {
          id: "expired",
          token: "token-expired",
          createdAt: "2026-12-05T00:00:00.000Z",
          expiresAt: "2026-12-04T23:00:00.000Z",
        },
        {
          id: "long",
          token: "token-long",
          createdAt: "2026-12-05T00:00:00.000Z",
          expiresAt: "2026-12-05T12:00:00.000Z",
        },
        {
          id: "short",
          token: "token-short",
          createdAt: "2026-12-05T00:00:00.000Z",
          expiresAt: "2026-12-05T06:00:00.000Z",
        },
      ],
    );
  } finally {
    await db.close();
  }
});

test("share-link lifecycle migration preserves legacy links as active and is repeatable", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE share_links (
        token text PRIMARY KEY,
        company_id text NOT NULL,
        kind text NOT NULL,
        doc_id text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      INSERT INTO share_links (token, company_id, kind, doc_id)
      VALUES ('legacy-token', 'company-1', 'quote', 'quote-1');
    `);

    const migration = await readFile(
      migrationPath("zz_20261205_share_link_lifecycle.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);

    assert.deepEqual(
      (await db.query(`
        SELECT token, expires_at, revoked_at
        FROM share_links
        WHERE token = 'legacy-token'
      `)).rows,
      [{ token: "legacy-token", expires_at: null, revoked_at: null }],
    );
    assert.deepEqual(
      (await db.query(`
        SELECT count(*)::int AS count
        FROM information_schema.tables
        WHERE table_name = 'share_link_accesses'
      `)).rows,
      [{ count: 1 }],
    );
  } finally {
    await db.close();
  }
});

test("payment terms migration replaces only the shipped 50% default and is repeatable", async () => {
  const db = new PGlite();
  try {
    const shippedTerms = [
      "50% deposit on approval. Balance due on delivery.",
      "Lead time starts after the deposit is received and artwork is approved.",
      "Prices exclude VAT unless this document says otherwise.",
      "This quotation is valid for 14 days, and longer when it is marked as a tender.",
      "Material or supplier prices may change if the order is confirmed after the validity date.",
      "Installation needs site access and power.",
      "E&OE.",
    ].join("\n");
    const customTerms = `${shippedTerms}\nCustomer-specific addendum.`;
    await db.exec("CREATE TABLE companies (id text PRIMARY KEY, default_terms text NOT NULL)");
    await db.query("INSERT INTO companies VALUES ($1, $2), ($3, $4)", [
      "legacy",
      shippedTerms,
      "custom",
      customTerms,
    ]);

    const migration = await readFile(
      migrationPath("zz_20261207_job_specific_payment_terms.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);

    assert.deepEqual(
      (await db.query("SELECT id, default_terms FROM companies ORDER BY id")).rows,
      [
        { id: "custom", default_terms: customTerms },
        {
          id: "legacy",
          default_terms: [
            "Payment terms and any deposit, purchase-order, or artwork-approval requirements are agreed per job before production begins.",
            "Prices exclude VAT unless this document says otherwise.",
            "This quotation is valid for 14 days, and longer when it is marked as a tender.",
            "Material or supplier prices may change if the order is confirmed after the validity date.",
            "Installation needs site access and power.",
            "E&OE.",
          ].join("\n"),
        },
      ],
    );
  } finally {
    await db.close();
  }
});

test("job readiness checklist migration is repeatable and constrains decision values", async () => {
  const db = new PGlite();
  try {
    const migration = await readFile(
      migrationPath("zz_20261208_job_readiness_checklist.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      INSERT INTO job_readiness_items (id, company_id, job_id, label, created_by)
      VALUES ('item-1', 'company-1', 'job-1', 'LPO', 'boss-1');
    `);

    assert.deepEqual(
      (await db.query(`
        SELECT applicability, progress, archived_at
        FROM job_readiness_items
        WHERE id = 'item-1'
      `)).rows,
      [{ applicability: "undecided", progress: "pending", archived_at: null }],
    );
    await assert.rejects(
      db.exec(`
        UPDATE job_readiness_items
        SET applicability = 'maybe'
        WHERE id = 'item-1';
      `),
      /check constraint/i,
    );
  } finally {
    await db.close();
  }
});

test("job artwork revision migration is repeatable and protects revision history", async () => {
  const db = new PGlite();
  try {
    await db.exec("CREATE TABLE job_cards (id text PRIMARY KEY)");
    const migration = await readFile(
      migrationPath("zz_20261208_job_artwork_revisions.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      INSERT INTO job_artwork_revisions
        (id, company_id, job_id, revision, file_id, submitted_by)
      VALUES ('revision-1', 'company-1', 'job-1', 'Rev 1', 'file-1', 'boss-1');
      UPDATE job_artwork_revisions
      SET is_current = false
      WHERE id = 'revision-1';
      INSERT INTO job_artwork_revisions
        (id, company_id, job_id, revision, external_url, submitted_by)
      VALUES ('revision-2', 'company-1', 'job-1', 'Rev 2', 'https://example.test/proof', 'boss-1');
      INSERT INTO job_cards (id, artwork_revision_id)
      VALUES ('card-1', 'revision-1');
    `);

    assert.deepEqual(
      (await db.query(`
        SELECT revision, is_current, decision FROM job_artwork_revisions ORDER BY revision
      `)).rows,
      [
        { revision: "Rev 1", is_current: false, decision: "pending" },
        { revision: "Rev 2", is_current: true, decision: "pending" },
      ],
    );
    assert.deepEqual(
      (await db.query("SELECT artwork_revision_id FROM job_cards WHERE id = 'card-1'")).rows,
      [{ artwork_revision_id: "revision-1" }],
    );
    await assert.rejects(
      db.exec(`
        INSERT INTO job_artwork_revisions
          (id, company_id, job_id, revision, submitted_by)
        VALUES ('invalid', 'company-1', 'job-2', 'Rev X', 'boss-1');
      `),
      /check constraint/i,
    );
    await assert.rejects(
      db.exec(`
        INSERT INTO job_artwork_revisions
          (id, company_id, job_id, revision, file_id, submitted_by)
        VALUES ('revision-3', 'company-1', 'job-1', 'Rev 3', 'file-3', 'boss-1');
      `),
      /unique constraint/i,
    );
  } finally {
    await db.close();
  }
});

test("job-card measurements migration is repeatable and keeps the optional snapshot", async () => {
  const db = new PGlite();
  try {
    await db.exec("CREATE TABLE job_cards (id text PRIMARY KEY)");
    const migration = await readFile(
      migrationPath("zz_20261208_job_card_measurements.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      INSERT INTO job_cards (id, site_measurements)
      VALUES ('card-1', 'Facade: 4.0 m × 1.0 m; measured at north entrance.');
    `);
    assert.deepEqual(
      (await db.query("SELECT site_measurements FROM job_cards WHERE id = 'card-1'")).rows,
      [{ site_measurements: "Facade: 4.0 m × 1.0 m; measured at north entrance." }],
    );
  } finally {
    await db.close();
  }
});

test("job quality migration is repeatable and constrains outcomes", async () => {
  const db = new PGlite();
  try {
    const migration = await readFile(
      migrationPath("zz_20261208_job_quality_checks.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      INSERT INTO job_quality_checks
        (id, company_id, job_id, check_point, recorded_by)
      VALUES ('check-1', 'company-1', 'job-1', 'Final finish inspection', 'boss-1');
    `);
    assert.deepEqual(
      (await db.query(`
        SELECT check_point, outcome, notes FROM job_quality_checks WHERE id = 'check-1'
      `)).rows,
      [{ check_point: "Final finish inspection", outcome: "pending", notes: "" }],
    );
    await assert.rejects(
      db.exec(`
        UPDATE job_quality_checks SET outcome = 'complete' WHERE id = 'check-1';
      `),
      /check constraint/i,
    );
  } finally {
    await db.close();
  }
});

test("payment verification migration is repeatable and constrains verification status", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE payments (
        id text PRIMARY KEY,
        company_id text NOT NULL,
        status text NOT NULL DEFAULT 'posted',
        void_reason text NOT NULL DEFAULT ''
      );
      INSERT INTO payments (id, company_id) VALUES ('payment-1', 'company-1');
    `);
    const migration = await readFile(
      migrationPath("zz_20261208_payment_verification.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);

    assert.deepEqual(
      (await db.query(`
        SELECT verification_status, verification_reference
        FROM payments WHERE id = 'payment-1'
      `)).rows,
      [{ verification_status: "recorded", verification_reference: "" }],
    );
    await assert.rejects(
      db.exec(`
        UPDATE payments SET verification_status = 'confirmed' WHERE id = 'payment-1';
      `),
      /check constraint/i,
    );
  } finally {
    await db.close();
  }
});

test("tenant registry migration is repeatable and constrains database lifecycle", async () => {
  const db = new PGlite();
  try {
    const migration = await readFile(
      migrationPath("zz_20261208_tenant_registry.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      INSERT INTO company_databases
        (company_id, database_slug, database_secret_ref, status)
      VALUES ('company-1', 'acme-01', 'TENANT_ACME_DATABASE_URL', 'active');
    `);

    assert.deepEqual(
      (await db.query(`
        SELECT database_slug, database_secret_ref, status
        FROM company_databases WHERE company_id = 'company-1'
      `)).rows,
      [{
        database_slug: "acme-01",
        database_secret_ref: "TENANT_ACME_DATABASE_URL",
        status: "active",
      }],
    );
    await assert.rejects(
      db.exec(`
        UPDATE company_databases SET status = 'unknown' WHERE company_id = 'company-1';
      `),
      /check constraint/i,
    );
  } finally {
    await db.close();
  }
});

test("multi-company membership migration removes singleton assumptions and is repeatable", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE companies (id text PRIMARY KEY);
      CREATE UNIQUE INDEX companies_singleton ON companies ((1));
      CREATE TABLE memberships (
        user_id text PRIMARY KEY,
        company_id text NOT NULL,
        role text NOT NULL
      );
      INSERT INTO companies VALUES ('company-a');
      INSERT INTO memberships VALUES ('user-1', 'company-a', 'boss');
    `);
    const migration = await readFile(
      migrationPath("zz_20261208_multi_company_memberships.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      INSERT INTO companies (id) VALUES ('company-b');
      INSERT INTO memberships (company_id, user_id, role)
      VALUES ('company-b', 'user-1', 'admin');
    `);

    assert.deepEqual(
      (await db.query(`
        SELECT company_id, user_id, role
        FROM memberships
        WHERE user_id = 'user-1'
        ORDER BY company_id
      `)).rows,
      [
        { company_id: "company-a", user_id: "user-1", role: "boss" },
        { company_id: "company-b", user_id: "user-1", role: "admin" },
      ],
    );
    assert.deepEqual(
      (await db.query(`
        SELECT count(*)::int AS count
        FROM pg_indexes
        WHERE indexname = 'companies_singleton'
      `)).rows,
      [{ count: 0 }],
    );
  } finally {
    await db.close();
  }
});

test("role catalog migration accepts sales, operations, finance, and legacy roles", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE memberships (
        company_id text NOT NULL,
        user_id text NOT NULL,
        role text NOT NULL
      );
      CREATE TABLE allowed_emails (
        id text PRIMARY KEY,
        company_id text NOT NULL,
        email text NOT NULL,
        role text NOT NULL
      );
    `);
    const migration = await readFile(
      migrationPath("zz_20261208_role_catalog.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      INSERT INTO memberships VALUES ('company-a', 'user-1', 'sales');
      INSERT INTO memberships VALUES ('company-a', 'user-2', 'operations');
      INSERT INTO memberships VALUES ('company-a', 'user-3', 'finance');
      INSERT INTO allowed_emails VALUES ('allow-1', 'company-a', 'sales@example.test', 'sales');
    `);
    assert.deepEqual(
      (await db.query(`
        SELECT role FROM memberships
        WHERE company_id = 'company-a'
        ORDER BY role
      `)).rows,
      [
        { role: "finance" },
        { role: "operations" },
        { role: "sales" },
      ],
    );
    await assert.rejects(
      db.exec(`
        INSERT INTO memberships VALUES ('company-a', 'user-4', 'unknown');
      `),
      /check constraint/i,
    );
  } finally {
    await db.close();
  }
});

test("field lead attribution migration preserves existing requests", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE requests (
        id text PRIMARY KEY,
        company_id text NOT NULL,
        source text NOT NULL,
        contact_name text NOT NULL,
        product text NOT NULL
      );
      INSERT INTO requests VALUES ('request-1', 'company-1', 'field', 'Walk-in Client', 'Signage');
    `);
    const migration = await readFile(
      migrationPath("zz_20261208_request_attribution.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      UPDATE requests SET created_by = 'user-1' WHERE id = 'request-1';
    `);
    assert.deepEqual(
      (await db.query(`
        SELECT source, created_by FROM requests WHERE id = 'request-1'
      `)).rows,
      [{ source: "field", created_by: "user-1" }],
    );
  } finally {
    await db.close();
  }
});

test("quotation approval attribution migration preserves legacy fields", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE quotations (
        id text PRIMARY KEY,
        company_id text NOT NULL,
        status text NOT NULL,
        created_by text NOT NULL
      );
      INSERT INTO quotations VALUES ('quote-1', 'company-1', 'draft', 'user-1');
    `);
    const migration = await readFile(
      migrationPath("zz_20261208_quotation_approval_attribution.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      UPDATE quotations
      SET submitted_by = 'user-2', approved_by = 'user-3', approved_at = now()
      WHERE id = 'quote-1';
    `);
    assert.deepEqual(
      (await db.query(`
        SELECT submitted_by, approved_by, approved_at IS NOT NULL AS approved
        FROM quotations WHERE id = 'quote-1'
      `)).rows,
      [{ submitted_by: "user-2", approved_by: "user-3", approved: true }],
    );
  } finally {
    await db.close();
  }
});

test("quote allocation migration is repeatable and constrained", async () => {
  const db = new PGlite();
  try {
    const migration = await readFile(
      migrationPath("zz_20261209_quote_allocations.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      INSERT INTO quote_allocations
        (id, company_id, quote_id, child_type, child_id, source_line_id, qty_milli)
      VALUES
        ('alloc-1', 'company-1', 'quote-1', 'job', 'job-1', 'line-1', 5000),
        ('alloc-2', 'company-1', 'quote-1', 'delivery', 'delivery-1', 'line-1', 3000);
    `);
    assert.deepEqual(
      (await db.query(`
        SELECT child_type, source_line_id, qty_milli
        FROM quote_allocations
        WHERE quote_id = 'quote-1'
        ORDER BY child_type
      `)).rows,
      [
        { child_type: "delivery", source_line_id: "line-1", qty_milli: 3000 },
        { child_type: "job", source_line_id: "line-1", qty_milli: 5000 },
      ],
    );
  } finally {
    await db.close();
  }
});

test("dynamic roles migration creates repeatable custom-role definitions", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE memberships (
        company_id text NOT NULL,
        user_id text NOT NULL,
        role text NOT NULL
      );
      CREATE TABLE allowed_emails (
        id text PRIMARY KEY,
        company_id text NOT NULL,
        email text NOT NULL,
        role text NOT NULL
      );
    `);
    const migration = await readFile(
      migrationPath("zz_20261208_dynamic_roles.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      INSERT INTO company_roles
        (id, company_id, name, slug, permissions_json)
      VALUES ('role-1', 'company-1', 'Field Supervisor', 'field-supervisor', '{"write":true,"viewCommercialPricing":true}');
    `);
    assert.deepEqual(
      (await db.query(`
        SELECT name, slug, is_system, active
        FROM company_roles WHERE id = 'role-1'
      `)).rows,
      [{ name: "Field Supervisor", slug: "field-supervisor", is_system: false, active: true }],
    );
  } finally {
    await db.close();
  }
});

test("quotation share events are repeatable and constrain customer delivery channels", async () => {
  const db = new PGlite();
  try {
    const migration = await readFile(
      migrationPath("zz_20261216_quote_share_events.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`
      INSERT INTO quote_share_events
        (company_id, quote_id, recipient_email, channel, sent_by)
      VALUES ('company-1', 'quote-1', 'customer@example.test', 'email', 'staff-1');
    `);

    assert.deepEqual(
      (await db.query(`
        SELECT company_id, quote_id, recipient_email, channel, sent_by
        FROM quote_share_events
      `)).rows,
      [{
        company_id: "company-1",
        quote_id: "quote-1",
        recipient_email: "customer@example.test",
        channel: "email",
        sent_by: "staff-1",
      }],
    );
    await assert.rejects(
      db.exec(`
        INSERT INTO quote_share_events
          (company_id, quote_id, recipient_email, channel, sent_by)
        VALUES ('company-1', 'quote-1', 'customer@example.test', 'sms', 'staff-1');
      `),
      /check constraint/i,
    );
  } finally {
    await db.close();
  }
});
