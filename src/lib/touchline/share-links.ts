import type { Sql } from "@/lib/db";
import { assertModuleWrite, assertPermission, type Permission } from "./permissions.ts";

export const SHARE_DOCUMENT_KINDS = [
  "quote",
  "invoice",
  "delivery",
  "receipt",
  "statement",
  "jobcard",
  "ratecard",
] as const;

export type ShareDocumentKind = (typeof SHARE_DOCUMENT_KINDS)[number];
export type ShareLinkRow = Record<string, unknown>;

const SHARE_DOCUMENT_KIND_SET = new Set<string>(SHARE_DOCUMENT_KINDS);

export function isShareDocumentKind(kind: string): kind is ShareDocumentKind {
  return SHARE_DOCUMENT_KIND_SET.has(kind);
}

export function assertCanManageShareLink(
  permissions: Record<Permission, boolean>,
  kind: ShareDocumentKind,
): void {
  if (kind === "quote" || kind === "ratecard") {
    assertModuleWrite(permissions, "viewCommercialPricing");
  } else if (kind === "invoice" || kind === "receipt" || kind === "statement") {
    assertPermission(permissions, "manageFinance");
  } else {
    assertModuleWrite(permissions, "viewOperations");
  }
}

export async function findActiveShareLink(
  sql: Sql,
  shareToken: string,
): Promise<ShareLinkRow | undefined> {
  const rows = await sql<ShareLinkRow>`
    select * from share_links
    where token = ${shareToken}
      and revoked_at is null
      and (expires_at is null or expires_at > now())
  `;
  return rows[0];
}

export async function recordShareLinkAccess(sql: Sql, shareToken: string): Promise<void> {
  await sql`insert into share_link_accesses (token) values (${shareToken})`;
}

export async function createShareLinkRecord(
  sql: Sql,
  shareToken: string,
  companyId: string,
  kind: ShareDocumentKind,
  docId: string,
): Promise<{ token: string; expiresAt: string; replacedTokens: string[] }> {
  const existing = (await sql<ShareLinkRow>`
    select token, expires_at::text as expires_at from share_links
    where company_id = ${companyId} and kind = ${kind} and doc_id = ${docId}
      and revoked_at is null and (expires_at is null or expires_at > now())
    order by created_at desc
    limit 1
  `)[0];
  if (existing) {
    return {
      token: String(existing["token"] ?? ""),
      expiresAt: String(existing["expires_at"] ?? ""),
      replacedTokens: [],
    };
  }

  const created = await sql<ShareLinkRow>`
    insert into share_links (token, company_id, kind, doc_id, expires_at)
    values (${shareToken}, ${companyId}, ${kind}, ${docId}, now() + interval '90 days')
    returning expires_at::text as expires_at
  `;
  const row = created[0];
  if (!row) throw new Error("Could not create public link.");
  const expiresAt = String(row["expires_at"] ?? "");
  if (!expiresAt) throw new Error("Public link expiry was not recorded.");
  const replaced = await sql<ShareLinkRow>`
    update share_links set revoked_at = now()
    where company_id = ${companyId} and kind = ${kind} and doc_id = ${docId}
      and token <> ${shareToken} and revoked_at is null
      and (expires_at is null or expires_at > now())
    returning token
  `;
  return {
    token: shareToken,
    expiresAt,
    replacedTokens: replaced.map((previous) => String(previous["token"])),
  };
}

export async function assertShareTarget(
  sql: Sql,
  companyId: string,
  kind: ShareDocumentKind,
  docId: string,
): Promise<void> {
  let rows: ShareLinkRow[];
  switch (kind) {
    case "quote":
      rows = await sql<ShareLinkRow>`select id from quotations where id = ${docId} and company_id = ${companyId}`;
      break;
    case "invoice":
      rows = await sql<ShareLinkRow>`select id from invoices where id = ${docId} and company_id = ${companyId}`;
      break;
    case "delivery":
      rows = await sql<ShareLinkRow>`select id from delivery_notes where id = ${docId} and company_id = ${companyId}`;
      break;
    case "receipt":
      rows = await sql<ShareLinkRow>`select id from receipts where id = ${docId} and company_id = ${companyId}`;
      break;
    case "statement":
      rows = await sql<ShareLinkRow>`select id from clients where id = ${docId} and company_id = ${companyId}`;
      break;
    case "jobcard":
      rows = await sql<ShareLinkRow>`select id from job_cards where id = ${docId} and company_id = ${companyId}`;
      break;
    case "ratecard":
      rows = await sql<ShareLinkRow>`select id from rate_cards where id = ${docId} and company_id = ${companyId}`;
      break;
  }
  if (!rows.length) throw new Error("Document not found or access denied.");
}
