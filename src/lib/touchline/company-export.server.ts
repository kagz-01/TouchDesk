import type { Sql } from "@/lib/db";
import { assertPermission } from "./permissions.ts";
import type { Role } from "./types.ts";

type ExportRow = Record<string, unknown>;

const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

const COMPANY_SCOPED_TABLES = [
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
  "files",
  "audit_log",
] as const;

function exportJson(value: unknown): string {
  return JSON.stringify(
    value,
    (_key, item: unknown) => (typeof item === "bigint" ? item.toString() : item),
    2,
  );
}

export async function buildCompanyExport(
  sql: Sql,
  companyId: string,
  role: Role,
  controlSql: Sql = sql,
): Promise<string> {
  assertPermission(role, "manageCompany");

  const attachmentSizes = await sql.query<ExportRow>(
    "select coalesce(sum(length(data_base64)), 0) as total_bytes from files where company_id = $1",
    [companyId],
  );
  if (Number(attachmentSizes[0]?.["total_bytes"] ?? 0) > MAX_ATTACHMENT_BYTES) {
    throw new Error("Company attachments exceed the 25 MB export limit.");
  }

  const companyRows = await sql.query<ExportRow>(
    "select * from companies where id = $1",
    [companyId],
  );
  const companyRow = companyRows[0];
  if (!companyRow) throw new Error("Company settings are missing.");
  const company = Object.fromEntries(
    Object.entries(companyRow).filter(([key]) => key !== "public_request_token"),
  );

  const tables: Record<string, ExportRow[]> = {};
  for (const table of COMPANY_SCOPED_TABLES) {
    const rows = await sql.query<ExportRow>(
      `select * from ${table} where company_id = $1`,
      [companyId],
    );
    tables[table] = rows.map((row) =>
      table === "audit_log" && row["entity"] === "share_link"
        ? { ...row, entity_id: "[redacted]", detail: "[redacted]" }
        : row,
    );
  }

  tables["share_links"] = await sql.query<ExportRow>(
    `select company_id, kind, doc_id, created_at, expires_at, revoked_at
     from share_links where company_id = $1`,
    [companyId],
  );
  tables["share_link_accesses"] = await sql.query<ExportRow>(
    `select sl.company_id, sl.kind, sl.doc_id, sl.created_at as link_created_at, a.accessed_at
     from share_link_accesses a
     join share_links sl on sl.token = a.token
     where sl.company_id = $1`,
    [companyId],
  );
  tables["quote_share_events"] = await controlSql.query<ExportRow>(
    `select * from quote_share_events where company_id = $1`,
    [companyId],
  );
  tables["customer_document_share_events"] = await controlSql.query<ExportRow>(
    `select * from customer_document_share_events where company_id = $1`,
    [companyId],
  );

  return exportJson({
    format: "TouchDesk company export",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    company,
    tables,
    excluded: [
      "Authentication accounts, password hashes, sessions, verification tokens, and passkeys",
      "Provider credentials and the company's public-request token",
      "Public-share bearer tokens",
    ],
  });
}
