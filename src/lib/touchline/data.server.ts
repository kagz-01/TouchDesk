import { getSql, getTenantPostgresSql, type Sql } from "@/lib/db";
import { queuePushEvent } from "./push.server.ts";
import { transitionPurchaseToReceived } from "./purchase-receiving.ts";
import {
  assertCanRemoveTeammate,
  isConfiguredInitialOwner,
} from "./enrollment.ts";
import {
  acceptPendingTeamInvitations,
  grantTeamAccess,
  revokeTeamAccess,
} from "./team-access.ts";
import { calculate, type CalcResult, type DiscountKind, type PricingType, type VatCategory, type VatMode } from "./calc.ts";
import { submitToEtims, matchMpesaReference } from "./etims.ts";
import { addDays, amountInWords, mulDivRound, nairobiYear, todayNairobi } from "./money.ts";
import {
  assertCatalogRead,
  assertFilePermission,
  assertModuleWrite,
  assertPermission,
  assertPricingWrite,
  hasPermission,
  hideCommercialPrices,
  hideCosts,
  protectCatalogItemCosts,
  protectQuoteLineCosts,
  protectRateCardItemCosts,
} from "./permissions.ts";
import { buildCompanyExport } from "./company-export.server.ts";
import {
  clientDeletionBlockers,
  draftDocumentDeletionBlockers,
  quoteDeletionBlockers,
  quotePromotionBlockers,
} from "./deletion-guards.ts";
import { normalizeKraPin } from "./client-identity.ts";
import { divisionDisplayName, normalizeDivisionLabels } from "./division-labels.ts";
import {
  reviewClientImport,
  validateClientImportPayload,
} from "./client-import.ts";
import {
  reviewCatalogImport,
  validateCatalogImportPayload,
} from "./catalog-import.ts";
import {
  reviewOpenQuoteImport,
  validateOpenQuoteImportPayload,
} from "./open-quote-import.ts";
import {
  reviewOpenJobImport,
  validateOpenJobImportPayload,
} from "./open-job-import.ts";
import { insertImportedJobWithAllocations } from "./open-job-import.server.ts";
import { z } from "zod";
import {
  customerInvoiceStatus,
  customerRequestType,
  customerSafeDeliveryStatus,
  customerSafeJobStage,
  matchesCustomerPortalToken,
  normalizeCustomerEmail,
} from "./customer-portal.ts";
import { requireInvoicePercent } from "./invoice-terms.ts";
import {
  assertCanRecordJobReadinessProgress,
  assertCanDecideJobReadiness,
  parseJobReadinessApplicability,
  parseJobReadinessProgress,
} from "./job-readiness.ts";
import { parseJobQualityOutcome } from "./job-quality.ts";
import { duplicateRateCardImportRows } from "./rate-card-import-review.ts";
import {
  assertCanDecideJobArtwork,
  parseJobArtworkDecision,
  validateArtworkRevisionReference,
} from "./job-artwork.ts";
import {
  DEFAULT_JOB_STAGE_CONFIG,
  parseJobStageConfig,
  normalizeJobStageConfig,
  resolveJobStage,
} from "./job-stages.ts";
import { parseDeliveryStatus } from "./delivery-status.ts";
import { complianceWriteMode } from "./compliance.ts";
import { companyScopedWriteMode } from "./company-ownership.ts";
import {
  assertCanApproveQuotation,
  assertCanCreateFieldLead,
  assertRequestConvertible,
  assertQuotationApprover,
  assertQuotationStatusMutable,
  canTransitionQuotationStatus,
  assertQuoteSplitAllocation,
  remainingJobLineQuantity,
} from "./field-sales.ts";
import { parsePermissionMap, presetPermissions, normalizeRoleSlug } from "./dynamic-roles.ts";
import type { EffectivePermissions } from "./dynamic-roles.ts";
import { normalizeWorkspaceConfig } from "./workspace-config.ts";
import {
  normalizeCustomFormTemplate,
  normalizeCustomFormValues,
  parseCustomFormTemplateContent,
  parseCustomFormJson,
  parseStoredCustomFormSchema,
} from "./custom-form-engine.ts";
import type {
  CustomFormSubmission,
  CustomFormTemplateContent,
  CustomFormTemplate,
  CustomFormTemplateVersion,
  CustomFormValue,
} from "./custom-form-engine.ts";
import { selectedTenantCompanyId } from "./tenant-membership.ts";
import { dashboardDivisionStats } from "./dashboard-metrics.ts";
import {
  preparePublicAcceptance,
  preparePublicRateCardAcceptance,
  recordPublicAcceptance,
  recordPublicRateCardAcceptance,
  customerVisibleInvoice,
  customerVisibleJobCard,
  customerVisibleRateCard,
  customerVisibleQuotation,
} from "./public-acceptance.ts";
import {
  assertCanManageShareLink,
  assertShareTarget,
  createShareLinkRecord,
  findActiveShareLink,
  isShareDocumentKind,
  recordShareLinkAccess,
  type ShareDocumentKind,
} from "./share-links.ts";
import type {
  CatalogItem,
  Client,
  Company,
  ComplianceDoc,
  Contact,
  DeliveryLine,
  DeliveryNote,
  Division,
  DocLine,
  Expense,
  FileMeta,
  AlarmItem,
  Invoice,
  Job,
  JobArtworkDecision,
  JobArtworkRevision,
  JobCard,
  JobCardLine,
  JobQualityCheck,
  JobReadinessItem,
  PriceBreak,
  Purchase,
  Quotation,
  RateCard,
  RateCardItem,
  RateCardTier,
  OperationalForm,
  OperationalFormKind,
  OperationalFormLine,
  OperationalFormStatus,
  // Receipt, // removed unused import
  RequestRow,
  Role,
  Site,
  StatementLedgerEntry,
  StatementSummary,
  Supplier,
  Workspace,
  WorkspaceConfig,
} from "./types.ts";

type Row = Record<string, unknown>;

function s(row: Row, key: string): string {
  const v = row[key];
  return v == null ? "" : String(v);
}

function dashboardDivision(value: string): Division | undefined {
  return value === "branding" || value === "signage" ? value : undefined;
}
function n(row: Row, key: string): number {
  const v = row[key];
  const num = typeof v === "number" ? v : typeof v === "bigint" ? Number(v) : Number(v ?? 0);
  return Number.isFinite(num) ? Math.trunc(num) : 0;
}
function b(row: Row, key: string): boolean {
  const v = row[key];
  return v === true || v === "t" || v === "true" || v === 1;
}
function j<T>(value: unknown, fallback: T): T {
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  if (value && typeof value === "object") return value as T;
  return fallback;
}
function id(): string {
  return crypto.randomUUID();
}
function token(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return [...bytes].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function dateOrNull(value: string): string | null {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}
function clip(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}
function must(value: unknown, label: string, max = 240): string {
  const text = clip(value, max);
  if (!text) throw new Error(`${label} is required`);
  return text;
}
function divisionOf(value: unknown): Division {
  return value === "signage" ? "signage" : "branding";
}
function int(value: unknown, fallback = 0): number {
  const num = Math.trunc(Number(value));
  return Number.isSafeInteger(num) ? num : fallback;
}

const PRICING = new Set(["piece", "sqm", "letter", "linear", "lump", "apparel"]);
const VAT = new Set(["standard", "zero", "exempt"]);
const CustomerPortalEmailSchema = z.string().trim().email().max(254);

export type Ctx = {
  sql: Sql;
  userId: string;
  companyId: string;
  role: Role;
  effectivePermissions: EffectivePermissions;
  company: Company;
  workspaceConfig: WorkspaceConfig;
  userName: string;
  email: string;
};

function mapCompany(row: Row): Company {
  const mode = s(row, "etims_mode");
  return {
    id: s(row, "id"),
    legalName: s(row, "legal_name"),
    tradingName: s(row, "trading_name"),
    slogan: s(row, "slogan"),
    poBox: s(row, "po_box"),
    city: s(row, "city"),
    country: s(row, "country"),
    phones: s(row, "phones"),
    email: s(row, "email"),
    website: s(row, "website"),
    kraPin: s(row, "kra_pin"),
    vatNumber: s(row, "vat_number"),
    vatRateBps: n(row, "vat_rate_bps") || 1600,
    currencyCode: s(row, "currency_code") || "KES",
    currencySymbol: s(row, "currency_symbol"),
    bankName: s(row, "bank_name"),
    bankBranch: s(row, "bank_branch"),
    bankPoBox: s(row, "bank_po_box"),
    bankAccountName: s(row, "bank_account_name"),
    bankAccountNumber: s(row, "bank_account_number"),
    bankCode: s(row, "bank_code"),
    mpesaPaybill: s(row, "mpesa_paybill"),
    mpesaAccount: s(row, "mpesa_account"),
    mpesaBusinessName: s(row, "mpesa_business_name"),
    mpesaContact: s(row, "mpesa_contact"),
    defaultTerms: s(row, "default_terms"),
    defaultValidityDays: n(row, "default_validity_days") || 14,
    defaultDepositPercent: n(row, "default_deposit_percent") || 50,
    sessionIdleMinutes: n(row, "session_idle_minutes") || 60,
    adminApprovalLimitCents: n(row, "admin_approval_limit_cents") || 0,
    quotePrefixBranding: s(row, "quote_prefix_branding") || "TBR-Q",
    quotePrefixSignage: s(row, "quote_prefix_signage") || "TSG-Q",
    divisionBrandingLabel: s(row, "division_branding_label") || "Branding",
    divisionSignageLabel: s(row, "division_signage_label") || "Signage",
    jobStages: parseJobStageConfig(s(row, "job_stage_config_json")),
    jobPrefix: s(row, "job_prefix") || "JOB",
    jcPrefix: s(row, "jc_prefix") || "JC",
    dnPrefix: s(row, "dn_prefix") || "DN",
    invPrefix: s(row, "inv_prefix") || "INV",
    rctPrefix: s(row, "rct_prefix") || "RCT",
    cnPrefix: s(row, "cn_prefix") || "CN",
    poPrefix: s(row, "po_prefix") || "PO",
    publicRequestToken: s(row, "public_request_token"),
    etimsMode: mode === "off" || mode === "live" ? mode : "mock",
    logoCompany: s(row, "logo_company"),
    logoBranding: s(row, "logo_branding"),
    logoSignage: s(row, "logo_signage"),
  };
}

function asLines(value: unknown): DocLine[] {
  const rows = j<unknown[]>(value, []);
  if (!Array.isArray(rows)) return [];
  return rows.slice(0, 200).map((raw, index) => {
    const o = (raw ?? {}) as Partial<DocLine>;
    const pricing = PRICING.has(String(o.pricingType)) ? (o.pricingType as PricingType) : "piece";
    const vat = VAT.has(String(o.vatCategory)) ? (o.vatCategory as VatCategory) : "standard";
    const kind = o.lineDiscountKind === "percent" || o.lineDiscountKind === "fixed" ? o.lineDiscountKind : "none";
    return {
      id: clip(o.id, 80) || `line-${index + 1}`,
      description: clip(o.description, 400),
      spec: clip(o.spec, 240),
      pricingType: pricing,
      qtyMilli: Math.max(0, int(o.qtyMilli)),
      unitPriceCents: Math.max(0, int(o.unitPriceCents)),
      widthMm: Math.max(0, int(o.widthMm)),
      heightMm: Math.max(0, int(o.heightMm)),
      lengthMm: Math.max(0, int(o.lengthMm)),
      letterCount: Math.max(0, int(o.letterCount)),
      unit: clip(o.unit, 24) || "pcs",
      vatCategory: vat,
      lineDiscountKind: kind,
      lineDiscountValue:
        kind === "percent" ? int(o.lineDiscountValue) : Math.max(0, int(o.lineDiscountValue)),
      optional: Boolean(o.optional),
      optionGroup: clip(o.optionGroup, 12).toUpperCase(),
      setupFeeCents: Math.max(0, int(o.setupFeeCents)),
      unitCostCents: Math.max(0, int(o.unitCostCents)),
      siteId: clip(o.siteId, 80),
      siteName: clip(o.siteName, 160),
      apparel: Array.isArray(o.apparel)
        ? o.apparel.slice(0, 40).map((a) => ({
            size: clip(a.size, 24),
            color: clip(a.color, 40),
            qtyMilli: Math.max(0, int(a.qtyMilli)),
          }))
        : [],
    };
  });
}

function asBreaks(value: unknown): PriceBreak[] {
  const rows = j<PriceBreak[]>(value, []);
  if (!Array.isArray(rows)) return [];
  return rows.slice(0, 12).map((b) => ({
    minQtyMilli: Math.max(0, int(b.minQtyMilli)),
    maxQtyMilli: b.maxQtyMilli == null ? null : Math.max(0, int(b.maxQtyMilli)),
    unitPriceCents: Math.max(0, int(b.unitPriceCents)),
  }));
}

function asTotals(value: unknown): CalcResult {
  return j<CalcResult>(value, calculate({
    lines: [],
    vatMode: "exclusive",
    vatRateBps: 1600,
    discountKind: "none",
    discountValue: 0,
    selectedOptions: [],
    withholdingBps: 0,
    withholdingVatBps: 0,
    paymentsCents: 0,
    creditsCents: 0,
  }));
}

function mapClient(row: Row): Client {
  return {
    id: s(row, "id"),
    name: s(row, "name"),
    tradingName: s(row, "trading_name"),
    kraPin: s(row, "kra_pin"),
    vatStatus: s(row, "vat_status"),
    clientType: s(row, "client_type"),
    physicalAddress: s(row, "physical_address"),
    postalAddress: s(row, "postal_address"),
    town: s(row, "town"),
    industry: s(row, "industry"),
    notes: s(row, "notes"),
    paymentTermsDays: n(row, "payment_terms_days"),
    creditLimitCents: row.credit_limit_cents == null ? null : n(row, "credit_limit_cents"),
    whtEnabled: b(row, "wht_enabled"),
    whtRateBps: n(row, "wht_rate_bps"),
    whtVatEnabled: b(row, "wht_vat_enabled"),
    whtVatRateBps: n(row, "wht_vat_rate_bps"),
    flag: (s(row, "flag") || "active") as Client["flag"],
    logoUrl: s(row, "logo_url") || undefined,
  };
}

function mapContact(row: Row): Contact {
  return {
    id: s(row, "id"),
    clientId: s(row, "client_id"),
    name: s(row, "name"),
    jobTitle: s(row, "job_title"),
    phone: s(row, "phone"),
    whatsapp: s(row, "whatsapp"),
    email: s(row, "email"),
    primaryQuotes: b(row, "primary_quotes"),
    primaryInvoices: b(row, "primary_invoices"),
  };
}

function mapSite(row: Row): Site {
  return {
    id: s(row, "id"),
    clientId: s(row, "client_id"),
    name: s(row, "name"),
    address: s(row, "address"),
    contactName: s(row, "contact_name"),
    phone: s(row, "phone"),
  };
}

function mapQuote(row: Row): Quotation {
  const options = s(row, "selected_options")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  return {
    id: s(row, "id"),
    rootId: s(row, "root_id"),
    number: s(row, "number"),
    revision: n(row, "revision") || 1,
    division: divisionOf(s(row, "division")),
    clientId: s(row, "client_id"),
    contactId: s(row, "contact_id"),
    projectTitle: s(row, "project_title"),
    clientRef: s(row, "client_ref"),
    status: s(row, "status"),
    vatMode: s(row, "vat_mode") === "inclusive" ? "inclusive" : s(row, "vat_mode") === "exempt" ? "exempt" : "exclusive",
    discountKind: (["percent", "fixed"].includes(s(row, "discount_kind"))
      ? s(row, "discount_kind")
      : "none") as DiscountKind,
    discountValue: n(row, "discount_value"),
    selectedOptions: options.length ? options : ["A"],
    validityUntil: s(row, "validity_until"),
    terms: s(row, "terms"),
    internalNotes: s(row, "internal_notes"),
    costNotes: s(row, "cost_notes"),
    preparedBy: s(row, "prepared_by"),
    createdBy: s(row, "created_by"),
    submittedBy: s(row, "submitted_by"),
    approvedBy: s(row, "approved_by"),
    approvedByName: s(row, "approved_by_name"),
    approvedAt: s(row, "approved_at"),
    acceptedBy: s(row, "accepted_by"),
    acceptedAt: s(row, "accepted_at"),
    acceptedLpo: s(row, "accepted_lpo"),
    acceptedNotes: s(row, "accepted_notes"),
    acceptedSignature: s(row, "accepted_signature"),
    acceptedStampData: s(row, "accepted_stamp_data"),
    lines: asLines(s(row, "lines_json")),
    totals: asTotals(s(row, "totals_json")),
    isTemplate: b(row, "is_template"),
    templateName: s(row, "template_name"),
    tender: b(row, "tender"),
    clientName: s(row, "client_name"),
    clientLogoUrl: s(row, "client_logo_url") || undefined,
    showClientLogo: row.show_client_logo == null ? true : b(row, "show_client_logo"),
    updatedAt: s(row, "updated_at"),
    breakdownDisplayMode: (s(row, "breakdown_display_mode") || "summary") as "detailed" | "summary",
    showUnitPrice: row.show_unit_price == null ? true : b(row, "show_unit_price"),
    showLineTotal: row.show_line_total == null ? true : b(row, "show_line_total"),
  };
}

async function audit(c: Ctx, action: string, entity: string, entityId: string, detail = "") {
  await c.sql`insert into audit_log (company_id, user_id, action, entity, entity_id, detail)
    values (${c.companyId}, ${c.userId}, ${action}, ${entity}, ${entityId}, ${detail.slice(0, 500)})`;
}

function assertWrite(permissions: EffectivePermissions) {
  assertPermission(permissions, "write");
}

function assertOperationsRead(permissions: EffectivePermissions) {
  assertPermission(permissions, "viewOperations");
}

function assertOperationsWrite(permissions: EffectivePermissions) {
  assertModuleWrite(permissions, "viewOperations");
}

function assertClientRead(permissions: EffectivePermissions) {
  const canViewClients = ([
    "viewRequests",
    "viewOperations",
    "viewCommercialPricing",
    "viewFinancials",
  ] as const).some((permission) => hasPermission(permissions, permission));
  if (!canViewClients) throw new Error("Client records are not available for this role.");
}

function assertQuoteRead(permissions: EffectivePermissions) {
  const canViewQuotes = (["viewCommercialPricing", "viewOperations", "viewFinancials"] as const)
    .some((permission) => hasPermission(permissions, permission));
  if (!canViewQuotes) throw new Error("Quotation records are not available for this role.");
}

function assertFileAccess(
  permissions: EffectivePermissions,
  entity: string,
  write = false,
): string {
  const safeEntity = clip(entity, 40);
  return assertFilePermission(permissions, safeEntity, write);
}

async function nextNumber(sql: Sql, companyId: string, prefix: string): Promise<string> {
  const key = `${prefix}-${nairobiYear()}`;
  const rows = await sql<{ next_no: number }>`
    insert into doc_sequences (company_id, seq_key, next_no)
    values (${companyId}, ${key}, 1)
    on conflict (company_id, seq_key)
    do update set next_no = doc_sequences.next_no + 1
    returning next_no`;
  const allocated = n(rows[0] as Row, "next_no");
  return `${key}-${String(allocated).padStart(4, "0")}`;
}

function quoteCalc(company: Company, lines: DocLine[], vatMode: VatMode, discountKind: DiscountKind, discountValue: number, selected: string[]) {
  return calculate({
    lines,
    vatMode,
    vatRateBps: company.vatRateBps,
    discountKind,
    discountValue,
    selectedOptions: selected,
    withholdingBps: 0,
    withholdingVatBps: 0,
    paymentsCents: 0,
    creditsCents: 0,
  });
}

function invoiceCalc(company: Company, client: Client, lines: DocLine[], vatMode: VatMode, discountKind: DiscountKind, discountValue: number) {
  return calculate({
    lines,
    vatMode,
    vatRateBps: company.vatRateBps,
    discountKind,
    discountValue,
    selectedOptions: [],
    withholdingBps: client.whtEnabled ? client.whtRateBps : 0,
    withholdingVatBps: client.whtVatEnabled ? client.whtVatRateBps : 0,
    paymentsCents: 0,
    creditsCents: 0,
  });
}

const DEFAULT_TERMS = `Payment terms and any deposit, purchase-order, or artwork-approval requirements are agreed per job before production begins.
Prices exclude VAT unless this document says otherwise.
This quotation is valid for 14 days, and longer when it is marked as a tender.
Material or supplier prices may change if the order is confirmed after the validity date.
Installation needs site access and power.
E&OE.`;

async function insertCompany(sql: Sql, companyId: string) {
  await sql`insert into companies (
    id, legal_name, trading_name, slogan, po_box, city, country, phones, email, website,
    kra_pin, vat_number, vat_rate_bps, bank_name, bank_branch, bank_po_box, bank_account_name,
    bank_account_number, bank_code, mpesa_paybill, mpesa_account, mpesa_business_name, mpesa_contact,
    default_terms, default_validity_days, default_deposit_percent, session_idle_minutes,
    quote_prefix_branding, quote_prefix_signage, division_branding_label, division_signage_label,
    job_prefix, dn_prefix, inv_prefix, rct_prefix, cn_prefix, po_prefix,
    public_request_token, etims_mode
  ) values (
    ${companyId},
    ${"Touchline Branding Limited"},
    ${"Touchline"},
    ${"YOUR IMAGE . YOUR SUCCESS"},
    ${"P.O. Box 43903 - 00100"},
    ${"Nairobi"},
    ${"Kenya"},
    ${"+254 722 668 696 / +254 700 485400"},
    ${"info@touchlinebrandingltd.co.ke"},
    ${"touchlineltd.co.ke"},
    ${"P051549952X"},
    ${""},
    ${1600},
    ${"Family Bank"},
    ${"Donholm Branch"},
    ${"P.O. Box 74145-0020 Nairobi"},
    ${"TOUCHLINE BRANDING LIMITED"},
    ${"033000036952"},
    ${"70-033"},
    ${"222111"},
    ${"2058527"},
    ${"TOUCHLINE BRANDING"},
    ${"0703 095 445"},
    ${DEFAULT_TERMS},
    ${14},
    ${50},
    ${60},
    ${"TBR-Q"},
    ${"TSG-Q"},
    ${"Touchline Branding"},
    ${"Touchline Signage"},
    ${"JOB"},
    ${"DN"},
    ${"INV"},
    ${"RCT"},
    ${"CN"},
    ${"PO"},
    ${token()},
    ${"mock"}
  )`;
}

export async function seed(sql: Sql, companyId: string, userName: string) {
  const companyRows = await sql<Row>`select * from companies where id = ${companyId}`;
  const company = mapCompany(companyRows[0]!);
  const existingSeedClient = await sql<Row>`select id from clients
    where company_id = ${companyId} and lower(name) = ${"family bank kenya"}
    order by created_at asc, id asc limit 1`;
  if (existingSeedClient[0]) {
    return;
  }
  const clientId = id();
  await sql`insert into clients (
    id, company_id, name, kra_pin, vat_status, client_type, physical_address, postal_address, town, industry,
    payment_terms_days, flag, notes
  ) values (
    ${clientId}, ${companyId}, ${"Family Bank Kenya"}, ${"P051123456A"}, ${"registered"}, ${"Corporate"},
    ${"Four Ways Towers, Muindi Mbingu Street"}, ${"P.O. Box 74145 - 00200 Nairobi"}, ${"Nairobi"}, ${"Banking & Finance"},
    ${30}, ${"active"}, ${"Branch fascia signage and corporate apparel rollout."}
  )`;

  const contactId = id();
  await sql`insert into contacts (id, company_id, client_id, name, job_title, phone, whatsapp, email, primary_quotes, primary_invoices)
    values (${contactId}, ${companyId}, ${clientId}, ${"Sarah Mwangi"}, ${"Procurement Officer"}, ${"+254 722 310 450"}, ${"+254 722 310 450"}, ${"smwangi@familybank.co.ke"}, ${true}, ${true})`;

  await sql`insert into sites (id, company_id, client_id, name, address, contact_name, phone)
    values (${id()}, ${companyId}, ${clientId}, ${"Kamukunji Branch"}, ${"Kamukunji Road, Nairobi"}, ${"Branch Operations"}, ${"+254 722 310 451"})`;

  const existingCatalog = await sql<{ count: number }>`select count(*)::int as count from catalog_items where company_id = ${companyId}`;
  if ((existingCatalog[0]?.count ?? 0) === 0) {
    const items: Array<[Division, string, string, PricingType, string, number, number, number]> = [
      ["branding", "Branded polo shirt", "Apparel", "apparel", "pcs", 850, 420, 0],
      ["branding", "Ceramic mug", "Merchandise", "piece", "pcs", 450, 180, 0],
      ["branding", "Embroidered cap", "Apparel", "piece", "pcs", 650, 250, 0],
      ["branding", "Screen setup", "Production", "lump", "job", 3500, 1500, 0],
      ["signage", "Fascia sign", "Signboards", "sqm", "sqm", 6500, 2800, 0],
      ["signage", "Installation", "Installation", "lump", "job", 8000, 3500, 0],
      ["signage", "3D channel letter", "Letters", "letter", "letter", 2200, 900, 0],
      ["signage", "Vehicle wrap vinyl", "Vehicle graphics", "sqm", "sqm", 4800, 2100, 0],
      ["signage", "Transport", "Logistics", "lump", "trip", 5000, 4000, 0],
    ];
    for (const [division, name, category, pricing, unit, price, cost] of items) {
      const breaks =
        name === "Branded polo shirt"
          ? JSON.stringify([
              { minQtyMilli: 1000, maxQtyMilli: 49000, unitPriceCents: 95000 },
              { minQtyMilli: 50000, maxQtyMilli: 99000, unitPriceCents: 85000 },
              { minQtyMilli: 100000, maxQtyMilli: null, unitPriceCents: 75000 },
            ])
          : "[]";
      await sql`insert into catalog_items (
        id, company_id, division, name, description, category, pricing_type, unit,
        default_price_cents, default_cost_cents, vat_category, setup_fee_cents, breaks_json, active
      ) values (
        ${id()}, ${companyId}, ${division}, ${name}, ${name}, ${category}, ${pricing}, ${unit},
        ${price * 100}, ${cost * 100}, ${"standard"}, ${0}, ${breaks}, ${true}
      )`;
    }
  }

  const lines: DocLine[] = [
    {
      id: id(),
      description: "3D Illuminated Fascia Sign",
      spec: "4.0 m × 1.0 m ACM cladding with LED channel letters",
      pricingType: "sqm",
      qtyMilli: 1000,
      unitPriceCents: 650000,
      widthMm: 4000,
      heightMm: 1000,
      lengthMm: 0,
      letterCount: 0,
      unit: "sqm",
      vatCategory: "standard",
      lineDiscountKind: "none",
      lineDiscountValue: 0,
      optional: false,
      optionGroup: "",
      setupFeeCents: 0,
      unitCostCents: 280000,
      siteId: "",
      siteName: "",
      apparel: [],
    },
    {
      id: id(),
      description: "Site Installation & Rigging",
      spec: "Kamukunji Branch — scaffolding & electrical hookup",
      pricingType: "lump",
      qtyMilli: 1000,
      unitPriceCents: 800000,
      widthMm: 0,
      heightMm: 0,
      lengthMm: 0,
      letterCount: 0,
      unit: "job",
      vatCategory: "standard",
      lineDiscountKind: "none",
      lineDiscountValue: 0,
      optional: false,
      optionGroup: "",
      setupFeeCents: 0,
      unitCostCents: 350000,
      siteId: "",
      siteName: "",
      apparel: [],
    },
    {
      id: id(),
      description: "Embroidered Corporate Polo Shirts",
      spec: "260gsm Navy Cotton — left chest logo embroidery",
      pricingType: "apparel",
      qtyMilli: 100000,
      unitPriceCents: 85000,
      widthMm: 0,
      heightMm: 0,
      lengthMm: 0,
      letterCount: 0,
      unit: "pcs",
      vatCategory: "standard",
      lineDiscountKind: "none",
      lineDiscountValue: 0,
      optional: false,
      optionGroup: "",
      setupFeeCents: 0,
      unitCostCents: 42000,
      siteId: "",
      siteName: "",
      apparel: [
        { size: "M", color: "Navy", qtyMilli: 40000 },
        { size: "L", color: "Navy", qtyMilli: 40000 },
        { size: "XL", color: "Navy", qtyMilli: 20000 },
      ],
    },
  ];
  const totals = quoteCalc(company, lines, "exclusive", "none", 0, ["A"]);
  const quoteId = id();
  const quoteNo = await nextNumber(sql, companyId, company.quotePrefixSignage);
  const today = todayNairobi();
  await sql`insert into quotations (
    id, company_id, root_id, number, revision, division, client_id, contact_id, project_title, client_ref,
    status, vat_mode, discount_kind, discount_value, selected_options, validity_until, terms, internal_notes,
    cost_notes, prepared_by, lines_json, totals_json, is_template, template_name, tender, created_by
  ) values (
    ${quoteId}, ${companyId}, ${quoteId}, ${quoteNo}, ${1}, ${"signage"}, ${clientId}, ${contactId},
    ${"Kamukunji Branch Fascia & Staff Polos"}, ${"FBK-LPO-2026-014"},
    ${"approved"}, ${"exclusive"}, ${"none"}, ${0}, ${"A"}, ${addDays(today, 14)}, ${company.defaultTerms},
    ${"Approved branch branding & fascia signage package."},
    ${"Standard 3mm ACM + 12V waterproof LEDs."}, ${userName || "Kenneth"},
    ${JSON.stringify(lines)}, ${JSON.stringify(totals)}, ${false}, ${""}, ${false}, ${"seed"}
  )`;

  const jobId = id();
  const jobNo = await nextNumber(sql, companyId, company.jobPrefix);
  await sql`insert into jobs (
    id, company_id, number, quote_id, client_id, division, title, lpo_number, stage, deadline, priority, assignee, notes, created_at, updated_at
  ) values (
    ${jobId}, ${companyId}, ${jobNo}, ${quoteId}, ${clientId}, ${"signage"},
    ${"Kamukunji Branch Fascia & Staff Polos"}, ${"FBK-LPO-2026-014"},
    ${"Production / Sourcing"}, ${addDays(today, 14)}, ${"normal"}, ${userName || "Kenneth"},
    ${"Fascia fabrication and polo embroidery underway."}, now(), now()
  )`;

  const jobCardId = id();
  const jobCardNo = await nextNumber(sql, companyId, "JC");
  const jcLines = lines.map((l) => {
    const sqmQty = l.pricingType === "sqm" ? Math.round((((l.widthMm ?? 0) * (l.heightMm ?? 0)) / 1_000_000) * l.qtyMilli) : l.qtyMilli;
    return {
      id: id(),
      description: l.description,
      spec: l.spec,
      qtyMilli: sqmQty,
      unit: l.unit,
      unitPriceCents: l.unitPriceCents,
      lineTotalCents: Math.round((sqmQty / 1000) * l.unitPriceCents),
    };
  });
  await sql`insert into job_cards (
    id, company_id, number, job_id, quote_id, client_id, division, status, doc_date, date_work_ready,
    repairs_works, company_rep, company_rep_date, pricing_mode, lines_json,
    subtotal_cents, vat_cents, grand_cents, internal_notes
  ) values (
    ${jobCardId}, ${companyId}, ${jobCardNo}, ${jobId}, ${quoteId}, ${clientId}, ${"signage"}, ${"issued"}, ${today},
    ${addDays(today, 10)}, ${"Fabricate 4.0m x 1.0m illuminated fascia and embroider 100 polo shirts."},
    ${userName || "Kenneth"}, ${today}, ${"with_prices"}, ${JSON.stringify(jcLines)},
    ${totals.subtotalCents}, ${totals.vatCents}, ${totals.grandCents}, ${"Workshop production sheet for Kamukunji branch."}
  )`;

  const dnLines = lines.map((l) => ({
    id: id(),
    description: l.description,
    spec: l.spec,
    qtyMilli: l.pricingType === "sqm" ? Math.round((((l.widthMm ?? 0) * (l.heightMm ?? 0)) / 1_000_000) * l.qtyMilli) : l.qtyMilli,
    unit: l.unit,
    deliveredQtyMilli: 0,
    remarks: "Pending dispatch",
  }));
  const dnNo = await nextNumber(sql, companyId, company.dnPrefix);
  await sql`insert into delivery_notes (
    id, company_id, number, job_id, client_id, division, status, doc_date, lpo_number,
    recipient_name, delivery_address, driver_name, driver_phone, vehicle_reg, lines_json, goods_condition
  ) values (
    ${id()}, ${companyId}, ${dnNo}, ${jobId}, ${clientId}, ${"signage"}, ${"draft"}, ${today}, ${"FBK-LPO-2026-014"},
    ${"Sarah Mwangi"}, ${"Kamukunji Road, Nairobi"}, ${"Joseph Kamau"}, ${"+254 720 555 101"}, ${"KDM 418C"},
    ${JSON.stringify(dnLines)}, ${"Good condition"}
  )`;

  const invLines = lines.map((line) => ({ ...line, id: id() }));
  const invTotals = invoiceCalc(company, mapClient({
    id: clientId,
    name: "Family Bank Kenya",
    wht_enabled: false,
    wht_rate_bps: 0,
    wht_vat_enabled: false,
    wht_vat_rate_bps: 0,
    payment_terms_days: 30,
    flag: "active",
  }), invLines, "exclusive", "none", 0);
  const invoiceId = id();
  const invoiceNo = await nextNumber(sql, companyId, company.invPrefix);
  await sql`insert into invoices (
    id, company_id, number, kind, status, division, client_id, contact_id, quote_id, job_id, project_title,
    lpo_number, doc_date, due_date, vat_mode, discount_kind, discount_value, lines_json, totals_json, terms,
    etims_control, etims_qr, etims_provider, created_by
  ) values (
    ${invoiceId}, ${companyId}, ${invoiceNo}, ${"full"}, ${"partial"}, ${"signage"}, ${clientId}, ${contactId},
    ${quoteId}, ${jobId}, ${"Kamukunji Branch Fascia & Staff Polos"}, ${"FBK-LPO-2026-014"},
    ${today}, ${addDays(today, 30)}, ${"exclusive"}, ${"none"}, ${0},
    ${JSON.stringify(invLines)}, ${JSON.stringify(invTotals)}, ${"50% deposit received; balance due on installation."},
    ${`ETIMS-${invoiceNo}`}, ${""}, ${"mock"}, ${"seed"}
  )`;

  const payId = id();
  const depositCents = Math.round(invTotals.grandCents / 2);
  await sql`insert into payments (id, company_id, client_id, invoice_id, amount_cents, method, reference, paid_on, status, created_by)
    values (${payId}, ${companyId}, ${clientId}, ${invoiceId}, ${depositCents}, ${"bank"}, ${"FBK-EFT-8841"}, ${today}, ${"posted"}, ${"seed"})`;
  const receiptNo = await nextNumber(sql, companyId, company.rctPrefix);
  const snapshot = { ...invTotals, paymentsCents: depositCents, balanceCents: invTotals.grandCents - depositCents };
  await sql`insert into receipts (id, company_id, number, payment_id, client_id, invoice_id, amount_cents, status, snapshot_json)
    values (${id()}, ${companyId}, ${receiptNo}, ${payId}, ${clientId}, ${invoiceId}, ${depositCents}, ${"issued"}, ${JSON.stringify(snapshot)})`;

  await sql`insert into requests (id, company_id, source, contact_name, company_name, phone, email, product, quantity, deadline, message, division, status)
    values (${id()}, ${companyId}, ${"website"}, ${"Peter Otieno"}, ${"Harbour Logistics"}, ${"+254 722 100 200"}, ${"peter@harbourlogistics.co.ke"},
      ${"Vehicle branding for 6 vans"}, ${"6"}, ${addDays(today, 30)}, ${"Please quote full vinyl wraps and door logos."}, ${"signage"}, ${"new"})`;

  const supplierId = id();
  await sql`insert into suppliers (id, company_id, name, category, kra_pin, phone, email, address, materials, notes) values
    (${supplierId}, ${companyId}, ${"Nairobi Flex & Acrylics Ltd"}, ${"Materials & Acrylics"}, ${"P051889900K"}, ${"+254 700 111 222"}, ${"sales@nairobiflex.co.ke"}, ${"Kirinyaga Road, Nairobi"}, ${"3mm ACM, Cast Vinyl, 12V LEDs"}, ${"Primary signage materials supplier."})`;

  const poNo = await nextNumber(sql, companyId, "PO");
  await sql`insert into purchases (id, company_id, number, supplier_id, job_id, description, amount_cents, status) values
    (${id()}, ${companyId}, ${poNo}, ${supplierId}, ${jobId}, ${"2 sheets 3mm White ACM + 12V waterproof LED modules"}, ${1850000}, ${"issued"})`;

  const existingDocs = await sql<{ count: number }>`select count(*)::int as count from compliance_docs where company_id = ${companyId}`;
  if ((existingDocs[0]?.count ?? 0) === 0) {
    await sql`insert into compliance_docs (id, company_id, name, reference, notes) values
      (${id()}, ${companyId}, ${"Tax compliance certificate"}, ${""}, ${"Add the certificate and its expiry."}),
      (${id()}, ${companyId}, ${"Single business permit"}, ${""}, ${"Add the permit and its expiry."}),
      (${id()}, ${companyId}, ${"Certificate of incorporation"}, ${""}, ${"Touchline Branding Limited."})`;
  }
  await sql`insert into audit_log (company_id, user_id, action, entity, entity_id, detail)
    values (${companyId}, ${"seed"}, ${"seed"}, ${"company"}, ${companyId}, ${"Clean 1-of-each baseline data seeded."})`;
}

async function tenantSqlForCompany(controlSql: Sql, companyId: string): Promise<Sql> {
  const mapping = (
    await controlSql<Row>`select database_secret_ref, status
      from company_databases where company_id = ${companyId}`
  )[0];
  if (!mapping) return controlSql;
  if (s(mapping, "status") !== "active") {
    throw new Error(`Tenant database is ${s(mapping, "status")}; routing is blocked.`);
  }
  return getTenantPostgresSql(s(mapping, "database_secret_ref"), process.env);
}

export async function contextFor(userId: string): Promise<Ctx> {
  const controlSql = await getSql();
  const people = await controlSql<Row>`select name, email from "user" where id = ${userId}`;
  const userName = s(people[0] ?? {}, "name");
  const email = s(people[0] ?? {}, "email").toLowerCase();
  const isBootstrapOwner = isConfiguredInitialOwner(email, process.env.TOUCHLINE_OWNER_EMAIL);

  let members = await controlSql<Row>`select company_id, role from memberships where user_id = ${userId} order by created_at, company_id`;
  let member = members[0];
  if (!member) {
    await acceptPendingTeamInvitations(controlSql, email);
    members = await controlSql<Row>`select company_id, role from memberships where user_id = ${userId} order by created_at, company_id`;
    member = members[0];
  }
  if (!member) {
    const existingCompanies = await controlSql<Row>`select id from companies order by created_at, id`;
    if (existingCompanies.length === 0) {
      if (!isBootstrapOwner) {
        throw new Error("Touchline is not initialized. Configure the designated owner's sign-in email before the first sign-in.");
      }
      const companyId = id();
      await insertCompany(controlSql, companyId);
      const existing = (await controlSql<Row>`select id from companies where id = ${companyId}`)[0];
      if (!existing) {
        throw new Error("Touchline company initialization failed.");
      }
      if (process.env.NODE_ENV !== "production") {
        await seed(controlSql, s(existing, "id"), userName);
      }
      const companyIdSafe = s(existing, "id");
      await controlSql`insert into allowed_emails (id, company_id, email, role)
        values (${id()}, ${companyIdSafe}, ${email}, ${"boss"})
        on conflict (company_id, email) do update set role = ${"boss"}`;
      await controlSql`insert into memberships (user_id, company_id, role)
        values (${userId}, ${companyIdSafe}, ${"boss"})
        on conflict (company_id, user_id) do update set role = ${"boss"}`;
      members = await controlSql<Row>`select company_id, role from memberships where user_id = ${userId} order by created_at, company_id`;
      member = members[0];
    }
  }
  if (!member) {
    throw new Error("This account is not on the Touchline team. Ask the boss to add your email in Settings.");
  }
  const selection = (
    await controlSql<Row>`select company_id from company_membership_selection where user_id = ${userId}`
  )[0];
  const selectedCompanyId = selectedTenantCompanyId(selection);
  member = members.find((candidate) => s(candidate, "company_id") === selectedCompanyId) ?? member;
  const companyId = s(member, "company_id");
  const role = (s(member, "role") || "viewer") as Role;
  let sql = controlSql;
  const tenantMapping = (
    await controlSql<Row>`select company_id, database_secret_ref, status
      from company_databases where company_id = ${companyId}`
  )[0];
  if (tenantMapping) {
    const status = s(tenantMapping, "status");
    if (status !== "active") {
      throw new Error(`Tenant database is ${status}; routing is blocked.`);
    }
    sql = await getTenantPostgresSql(s(tenantMapping, "database_secret_ref"), process.env);
  }
  const systemRoles = new Set(["boss", "admin", "sales", "operations", "finance", "viewer"]);
  let effectivePermissions: EffectivePermissions;
  if (systemRoles.has(role)) {
    effectivePermissions = presetPermissions(role);
  } else {
    const customRole = (
      await controlSql<Row>`select permissions_json, active
        from company_roles
        where company_id = ${companyId} and slug = ${role} and active = true`
    )[0];
    effectivePermissions = customRole
      ? parsePermissionMap(s(customRole, "permissions_json"))
      : parsePermissionMap({});
  }
  const companyRow = (await sql<Row>`select * from companies where id = ${companyId}`)[0];
  if (!companyRow) throw new Error("Company settings are missing.");
  if (!s(companyRow, "kra_pin")) {
    await sql`update companies set kra_pin = ${"P051549952X"} where id = ${companyId} and coalesce(kra_pin, '') = ''`;
    companyRow.kra_pin = "P051549952X";
  }
  await sql`update quotations set status = 'expired', updated_at = now()
    where company_id = ${companyId} and is_template = false and status in ('sent', 'viewed')
      and validity_until is not null and validity_until < ${todayNairobi()}::date`;
  return {
    sql,
    userId,
    companyId,
    role,
    effectivePermissions,
    company: mapCompany(companyRow),
    workspaceConfig: normalizeWorkspaceConfig(s(companyRow, "workspace_config_json")),
    userName,
    email,
  };
}

export async function loadWorkspace(userId: string): Promise<Workspace> {
  const c = await contextFor(userId);
  const company = { ...c.company };
  if (c.role !== "boss") company.publicRequestToken = "";
  const controlSql = await getSql();
  const memberships = await controlSql<Row>`
    select m.company_id, m.role, coalesce(comp.legal_name, comp.trading_name, comp.id) as company_name
    from memberships m
    left join companies comp on comp.id = m.company_id
    where m.user_id = ${userId}
    order by m.created_at, m.company_id
  `;
  const customRoles = await controlSql<Row>`
    select id, company_id, name, slug, is_system, active, permissions_json
    from company_roles
    where company_id = ${c.companyId} and active = true
    order by is_system desc, name, slug
  `;
  const formAvailability = (await c.sql<Row>`select exists (
    select 1 from custom_form_templates
    where company_id = ${c.companyId} and active = true and published = true
  ) as available`)[0];
  return {
    role: c.role,
    userName: c.userName,
    email: c.email,
    company,
    activeCompanyId: c.companyId,
    effectivePermissions: c.effectivePermissions,
    workspaceConfig: c.workspaceConfig,
    hasPublishedCustomForms: formAvailability ? b(formAvailability, "available") : false,
    customRoles: customRoles.map((role) => ({
      id: s(role, "id"),
      companyId: s(role, "company_id"),
      name: s(role, "name"),
      slug: s(role, "slug"),
      isSystem: b(role, "is_system"),
      active: b(role, "active"),
      permissions: parsePermissionMap(s(role, "permissions_json")),
    })),
    memberships: memberships.map((membership) => ({
      companyId: s(membership, "company_id"),
      companyName: s(membership, "company_name"),
      role: s(membership, "role") as Role,
    })),
  };
}

export async function listCompanyMemberships(userId: string) {
  const controlSql = await getSql();
  const memberships = await controlSql<Row>`
    select m.company_id, m.role, coalesce(comp.legal_name, comp.trading_name, comp.id) as company_name
    from memberships m
    left join companies comp on comp.id = m.company_id
    where m.user_id = ${userId}
    order by m.created_at, m.company_id
  `;
  return memberships.map((membership) => ({
    companyId: s(membership, "company_id"),
    companyName: s(membership, "company_name"),
    role: s(membership, "role") as Role,
  }));
}

export async function selectCompanyMembership(userId: string, companyId: string) {
  const controlSql = await getSql();
  const companyIdSafe = must(companyId, "Company", 80);
  const membership = (
    await controlSql<Row>`select role from memberships
      where user_id = ${userId} and company_id = ${companyIdSafe}`
  )[0];
  if (!membership) throw new Error("This account is not a member of the selected company.");
  await controlSql`
    insert into company_membership_selection (user_id, company_id)
    values (${userId}, ${companyIdSafe})
    on conflict (user_id) do update set
      company_id = ${companyIdSafe},
      updated_at = now()
  `;
  return loadWorkspace(userId);
}

export async function listCompanyRoles(userId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageTeam");
  const controlSql = await getSql();
  const rows = await controlSql<Row>`
    select id, company_id, name, slug, is_system, active, permissions_json
    from company_roles
    where company_id = ${c.companyId}
    order by is_system desc, name, slug
  `;
  return rows.map((role) => ({
    id: s(role, "id"),
    companyId: s(role, "company_id"),
    name: s(role, "name"),
    slug: s(role, "slug"),
    isSystem: b(role, "is_system"),
    active: b(role, "active"),
    permissions: parsePermissionMap(s(role, "permissions_json")),
  }));
}

export async function saveCompanyRole(
  userId: string,
  input: { id?: string; name: string; permissions: Record<string, boolean> },
) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageTeam");
  const name = must(input.name, "Role name", 80);
  const slug = normalizeRoleSlug(name);
  const presetSlugs = new Set(["boss", "admin", "sales", "operations", "finance", "viewer"]);
  if (presetSlugs.has(slug)) throw new Error("Use the preset role catalog or choose a distinct custom role name.");
  const roleId = clip(input.id, 80) || id();
  const permissions = parsePermissionMap(input.permissions);
  const controlSql = await getSql();
  await controlSql`
    insert into company_roles (
      id, company_id, name, slug, is_system, active, permissions_json
    ) values (
      ${roleId}, ${c.companyId}, ${name}, ${slug}, ${false}, ${true}, ${JSON.stringify(permissions)}
    )
    on conflict (company_id, slug) do update set
      name = ${name},
      permissions_json = ${JSON.stringify(permissions)},
      active = true,
      updated_at = now()
  `;
  await audit(c, "save", "role", roleId, name);
  return listCompanyRoles(userId);
}

export async function deleteCompanyRole(userId: string, roleId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageTeam");
  const controlSql = await getSql();
  const role = (
    await controlSql<Row>`select slug, name, is_system
      from company_roles where id = ${roleId} and company_id = ${c.companyId}`
  )[0];
  if (!role) throw new Error("Role not found.");
  if (b(role, "is_system")) throw new Error("Preset roles cannot be deleted.");
  const slug = s(role, "slug");
  const memberCount = n((
    await controlSql<Row>`select count(*)::int as count
      from memberships where company_id = ${c.companyId} and role = ${slug}`
  )[0], "count");
  if (memberCount > 0) throw new Error("Assign active members to another role before deleting this role.");
  await controlSql`update company_roles set active = false, updated_at = now()
    where id = ${roleId} and company_id = ${c.companyId}`;
  await audit(c, "delete", "role", roleId, s(role, "name"));
  return listCompanyRoles(userId);
}

export async function noteLogin(userId: string) {
  const c = await contextFor(userId);
  await audit(c, "login", "session", c.userId, c.email);
  return { ok: true };
}

function publicCompany(company: Company): Company {
  return { ...company, publicRequestToken: "", adminApprovalLimitCents: 0 };
}

export async function saveCompany(userId: string, patch: Partial<Company>) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageCompany");
  if (patch.adminApprovalLimitCents !== undefined && c.role !== "boss") {
    throw new Error("Only the boss can change the admin approval limit.");
  }
  const cur = c.company;
  const divisionLabels = normalizeDivisionLabels(
    patch.divisionBrandingLabel ?? cur.divisionBrandingLabel,
    patch.divisionSignageLabel ?? cur.divisionSignageLabel,
  );
  const next = {
    legalName: must(patch.legalName ?? cur.legalName, "Legal name"),
    tradingName: must(patch.tradingName ?? cur.tradingName, "Trading name"),
    slogan: clip(patch.slogan ?? cur.slogan, 120),
    poBox: clip(patch.poBox ?? cur.poBox, 160),
    city: clip(patch.city ?? cur.city, 80),
    country: clip(patch.country ?? cur.country, 80),
    phones: clip(patch.phones ?? cur.phones, 160),
    email: clip(patch.email ?? cur.email, 160),
    website: clip(patch.website ?? cur.website, 160),
    kraPin: clip(patch.kraPin ?? cur.kraPin, 40),
    vatNumber: clip(patch.vatNumber ?? cur.vatNumber, 40),
    vatRateBps: Math.min(10000, Math.max(0, int(patch.vatRateBps ?? cur.vatRateBps, cur.vatRateBps))),
    currencyCode: (patch.currencyCode ?? cur.currencyCode).trim().toUpperCase(),
    currencySymbol: clip(patch.currencySymbol ?? cur.currencySymbol, 12),
    bankName: clip(patch.bankName ?? cur.bankName, 120),
    bankBranch: clip(patch.bankBranch ?? cur.bankBranch, 120),
    bankPoBox: clip(patch.bankPoBox ?? cur.bankPoBox, 160),
    bankAccountName: clip(patch.bankAccountName ?? cur.bankAccountName, 160),
    bankAccountNumber: clip(patch.bankAccountNumber ?? cur.bankAccountNumber, 40),
    bankCode: clip(patch.bankCode ?? cur.bankCode, 40),
    mpesaPaybill: clip(patch.mpesaPaybill ?? cur.mpesaPaybill, 20),
    mpesaAccount: clip(patch.mpesaAccount ?? cur.mpesaAccount, 40),
    mpesaBusinessName: clip(patch.mpesaBusinessName ?? cur.mpesaBusinessName, 160),
    mpesaContact: clip(patch.mpesaContact ?? cur.mpesaContact, 40),
    defaultTerms: clip(patch.defaultTerms ?? cur.defaultTerms, 4000),
    defaultValidityDays: Math.max(1, int(patch.defaultValidityDays ?? cur.defaultValidityDays, 14)),
    defaultDepositPercent: Math.min(100, Math.max(0, int(patch.defaultDepositPercent ?? cur.defaultDepositPercent, 50))),
    sessionIdleMinutes: Math.min(24 * 60, Math.max(15, int(patch.sessionIdleMinutes ?? cur.sessionIdleMinutes, 60))),
    adminApprovalLimitCents: Math.max(0, int(patch.adminApprovalLimitCents ?? cur.adminApprovalLimitCents, cur.adminApprovalLimitCents)),
    quotePrefixBranding: clip(patch.quotePrefixBranding ?? cur.quotePrefixBranding, 16) || "TBR-Q",
    quotePrefixSignage: clip(patch.quotePrefixSignage ?? cur.quotePrefixSignage, 16) || "TSG-Q",
    ...divisionLabels,
    jobStages: patch.jobStages === undefined
      ? cur.jobStages ?? DEFAULT_JOB_STAGE_CONFIG
      : normalizeJobStageConfig(patch.jobStages),
    etimsMode: patch.etimsMode === "off" || patch.etimsMode === "live" || patch.etimsMode === "mock" ? patch.etimsMode : cur.etimsMode,
  };
  if (!/^[A-Z]{3}$/.test(next.currencyCode)) {
    throw new Error("Enter a valid three-letter ISO currency code.");
  }
  const currencyName = new Intl.DisplayNames(["en"], { type: "currency" }).of(next.currencyCode);
  if (!currencyName || currencyName.toUpperCase() === next.currencyCode) {
    throw new Error("Choose a supported ISO currency code.");
  }
  const currencyDigits = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: next.currencyCode,
  }).resolvedOptions().maximumFractionDigits;
  if (currencyDigits !== 2) {
    throw new Error("Choose a currency that uses two decimal places; TouchDesk stores monetary values in cents.");
  }
  if ([...next.currencySymbol].some((character) => {
    const code = character.charCodeAt(0);
    return code < 32 || code === 127;
  })) {
    throw new Error("Currency symbol cannot contain control characters.");
  }
  await c.sql`update companies set
    legal_name = ${next.legalName}, trading_name = ${next.tradingName}, slogan = ${next.slogan},
    po_box = ${next.poBox}, city = ${next.city}, country = ${next.country}, phones = ${next.phones},
    email = ${next.email}, website = ${next.website}, kra_pin = ${next.kraPin}, vat_number = ${next.vatNumber},
    vat_rate_bps = ${next.vatRateBps}, currency_code = ${next.currencyCode}, currency_symbol = ${next.currencySymbol},
    bank_name = ${next.bankName}, bank_branch = ${next.bankBranch},
    bank_po_box = ${next.bankPoBox}, bank_account_name = ${next.bankAccountName},
    bank_account_number = ${next.bankAccountNumber}, bank_code = ${next.bankCode},
    mpesa_paybill = ${next.mpesaPaybill}, mpesa_account = ${next.mpesaAccount},
    mpesa_business_name = ${next.mpesaBusinessName}, mpesa_contact = ${next.mpesaContact},
    default_terms = ${next.defaultTerms}, default_validity_days = ${next.defaultValidityDays},
    default_deposit_percent = ${next.defaultDepositPercent}, session_idle_minutes = ${next.sessionIdleMinutes},
    admin_approval_limit_cents = ${next.adminApprovalLimitCents},
    quote_prefix_branding = ${next.quotePrefixBranding}, quote_prefix_signage = ${next.quotePrefixSignage},
    division_branding_label = ${next.divisionBrandingLabel}, division_signage_label = ${next.divisionSignageLabel},
    job_stage_config_json = ${JSON.stringify(next.jobStages)},
    etims_mode = ${next.etimsMode}
    where id = ${c.companyId}`;
  await audit(c, "update", "company", c.companyId, "Company settings");
  return loadWorkspace(userId);
}

export async function saveWorkspaceConfig(userId: string, input: unknown) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageWorkspace");
  const config = normalizeWorkspaceConfig(input);
  await c.sql`update companies
    set workspace_config_json = ${JSON.stringify(config)}
    where id = ${c.companyId}`;
  await audit(c, "update", "workspace_configuration", c.companyId, "Workspace layout and dashboard cards");
  return loadWorkspace(userId);
}

export async function exportCompanyData(userId: string) {
  const c = await contextFor(userId);
  return buildCompanyExport(c.sql, c.companyId, c.role, await getSql());
}

export async function saveLogo(userId: string, slot: "company" | "branding" | "signage", dataUrl: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageCompany");
  if (dataUrl && !dataUrl.startsWith("data:image/")) throw new Error("Upload a PNG or JPG logo.");
  if (dataUrl.length > 2_500_000) throw new Error("Logo is too large.");
  const value = dataUrl || null;
  if (slot === "company") await c.sql`update companies set logo_company = ${value} where id = ${c.companyId}`;
  if (slot === "branding") await c.sql`update companies set logo_branding = ${value} where id = ${c.companyId}`;
  if (slot === "signage") await c.sql`update companies set logo_signage = ${value} where id = ${c.companyId}`;
  await audit(c, "update", "logo", slot, slot);
  return { ok: true };
}

export async function listTeam(userId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageTeam");
  const controlSql = await getSql();
  const allowed = await controlSql<Row>`select id, email, role from allowed_emails where company_id = ${c.companyId} order by email`;
  const members = await controlSql<Row>`select m.user_id, m.role, u.name, u.email from memberships m
    left join "user" u on u.id = m.user_id where m.company_id = ${c.companyId}`;
  return {
    members: members.map((row) => ({ userId: s(row, "user_id"), name: s(row, "name"), email: s(row, "email"), role: s(row, "role") })),
    allowed: allowed.map((row) => ({ id: s(row, "id"), email: s(row, "email"), role: s(row, "role") })),
  };
}

export async function addTeammate(userId: string, email: string, role: Role | string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageTeam");
  const controlSql = await getSql();
  const clean = must(email, "Email", 160).toLowerCase();
  if (!clean.includes("@")) throw new Error("Enter a valid email.");
  const presetRoles = new Set(["boss", "admin", "sales", "operations", "finance", "viewer"]);
  const safeRole = String(role);
  if (!presetRoles.has(safeRole)) {
    const customRole = (
      await controlSql<Row>`select slug
        from company_roles
        where company_id = ${c.companyId} and slug = ${safeRole} and active = true`
    )[0];
    if (!customRole) throw new Error("Choose a valid preset or custom role.");
  }
  await grantTeamAccess(controlSql, {
    invitationId: id(),
    companyId: c.companyId,
    email: clean,
    role: safeRole,
  });
  await audit(c, "update", "team", clean, safeRole);
  return listTeam(userId);
}

export async function removeTeammate(userId: string, email: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageTeam");
  const controlSql = await getSql();
  const clean = must(email, "Email", 160).toLowerCase();
  const target = (
    await controlSql<Row>`select m.role from memberships m
      join "user" u on u.id = m.user_id
      where m.company_id = ${c.companyId} and lower(u.email) = ${clean}
      limit 1`
  )[0];
  const bossCount = target && s(target, "role") === "boss"
    ? n((await controlSql<Row>`select count(*)::int as count from memberships
        where company_id = ${c.companyId} and role = ${"boss"}`)[0] ?? {}, "count")
    : 0;
  assertCanRemoveTeammate({
    email: clean,
    currentEmail: c.email,
    configuredOwnerEmail: process.env.TOUCHLINE_OWNER_EMAIL,
    role: target ? s(target, "role") : undefined,
    bossCount,
  });

  await revokeTeamAccess(controlSql, { companyId: c.companyId, userId: c.userId, email: clean });
  return listTeam(userId);
}

async function outstandingMap(c: Ctx): Promise<Map<string, number>> {
  const invoices = await c.sql<Row>`select id, client_id, status, kind, totals_json from invoices where company_id = ${c.companyId}`;
  const payments = await c.sql<Row>`select invoice_id, amount_cents from payments where company_id = ${c.companyId} and status = 'posted'`;
  const credits = await c.sql<Row>`select invoice_id, amount_cents from credit_notes where company_id = ${c.companyId} and status = 'issued'`;
  const paid = new Map<string, number>();
  const credited = new Map<string, number>();
  for (const row of payments) paid.set(s(row, "invoice_id"), (paid.get(s(row, "invoice_id")) ?? 0) + n(row, "amount_cents"));
  for (const row of credits) credited.set(s(row, "invoice_id"), (credited.get(s(row, "invoice_id")) ?? 0) + n(row, "amount_cents"));
  const map = new Map<string, number>();
  for (const row of invoices) {
    if (["draft", "void", "proforma"].includes(s(row, "status")) || s(row, "kind") === "proforma") continue;
    const totals = asTotals(s(row, "totals_json"));
    const balance = totals.grandCents - totals.withholdingCents - totals.withholdingVatCents - (paid.get(s(row, "id")) ?? 0) - (credited.get(s(row, "id")) ?? 0);
    if (balance > 0) map.set(s(row, "client_id"), (map.get(s(row, "client_id")) ?? 0) + balance);
  }
  return map;
}

export async function listClients(userId: string, query: string) {
  const c = await contextFor(userId);
  assertClientRead(c.effectivePermissions);
  const canViewFinancials = hasPermission(c.effectivePermissions, "viewFinancials");
  const q = clip(query, 80).toLowerCase();
  const rows = await c.sql<Row>`select cl.*,
      (select name from contacts where client_id = cl.id order by primary_quotes desc, id asc limit 1) as contact_name,
      (select phone from contacts where client_id = cl.id order by primary_quotes desc, id asc limit 1) as contact_phone,
      (select email from contacts where client_id = cl.id order by primary_quotes desc, id asc limit 1) as contact_email
    from clients cl
    where cl.company_id = ${c.companyId}
    order by cl.name`;
  const uniqueRows = [];
  const namesSeen = new Set<string>();
  for (const row of rows) {
    const normalizedName = s(row, "name").trim().toLowerCase();
    if (!normalizedName || namesSeen.has(normalizedName)) continue;
    namesSeen.add(normalizedName);
    uniqueRows.push(row);
  }
  return uniqueRows
    .map((row) => {
      const client = mapClient(row);
      return {
        ...client,
        creditLimitCents: canViewFinancials ? client.creditLimitCents : null,
        primaryContactName: s(row, "contact_name") || undefined,
        primaryPhone: s(row, "contact_phone") || undefined,
        primaryEmail: s(row, "contact_email") || undefined,
      };
    })
    .filter((client) => !q || `${client.name} ${client.town} ${client.kraPin} ${client.clientType} ${client.primaryContactName || ""} ${client.primaryPhone || ""}`.toLowerCase().includes(q));
}

export async function getClient(userId: string, clientId: string) {
  const c = await contextFor(userId);
  assertClientRead(c.effectivePermissions);
  const canViewFinancials = hasPermission(c.effectivePermissions, "viewFinancials");
  const row = (await c.sql<Row>`select * from clients where company_id = ${c.companyId} and id = ${clientId}`)[0];
  if (!row) throw new Error("Client not found.");
  const contacts = (await c.sql<Row>`select * from contacts where company_id = ${c.companyId} and client_id = ${clientId} order by name`).map(mapContact);
  const sites = (await c.sql<Row>`select * from sites where company_id = ${c.companyId} and client_id = ${clientId} order by name`).map(mapSite);
  const owing = canViewFinancials ? await outstandingMap(c) : new Map<string, number>();
  const quotes = canViewFinancials ? await c.sql<Row>`select id, number, revision, status, project_title, totals_json, division from quotations
    where company_id = ${c.companyId} and client_id = ${clientId} and is_template = false order by created_at desc` : [];
  const invoices = canViewFinancials ? await c.sql<Row>`select id, number, status, kind, totals_json, doc_date from invoices
    where company_id = ${c.companyId} and client_id = ${clientId} order by created_at desc` : [];
  const payments = canViewFinancials ? await c.sql<Row>`select id, amount_cents, method, reference, paid_on, status, invoice_id from payments
    where company_id = ${c.companyId} and client_id = ${clientId} order by paid_on desc` : [];
  const client = mapClient(row);
  return {
    client: {
      ...client,
      creditLimitCents: canViewFinancials ? client.creditLimitCents : null,
      outstandingCents: owing.get(clientId) ?? 0,
      contacts,
      sites,
    },
    quotes: quotes.map((q) => ({
      id: s(q, "id"),
      number: s(q, "number"),
      revision: n(q, "revision"),
      status: s(q, "status"),
      projectTitle: s(q, "project_title"),
      division: s(q, "division"),
      grandCents: asTotals(s(q, "totals_json")).grandCents,
    })),
    invoices: invoices.map((inv) => ({
      id: s(inv, "id"),
      number: s(inv, "number") || "Draft",
      status: s(inv, "status"),
      kind: s(inv, "kind"),
      docDate: s(inv, "doc_date"),
      grandCents: asTotals(s(inv, "totals_json")).grandCents,
    })),
    payments: payments.map((p) => ({
      id: s(p, "id"),
      amountCents: n(p, "amount_cents"),
      method: s(p, "method"),
      reference: s(p, "reference"),
      paidOn: s(p, "paid_on"),
      status: s(p, "status"),
      invoiceId: s(p, "invoice_id"),
    })),
  };
}

type SaveClientInput = Partial<Client> & {
  id?: string;
  contactName?: string;
  phone?: string;
  email?: string;
};

async function saveClientInContext(c: Ctx, input: SaveClientInput): Promise<string> {
  assertModuleWrite(c.effectivePermissions, "viewRequests");
  const name = must(input.name, "Company name");
  let clientId = clip(input.id, 80);
  if (clientId) {
    const owned = await c.sql`select id from clients where id = ${clientId} and company_id = ${c.companyId}`;
    if (!owned[0]) throw new Error("Client not found.");
  } else {
    const duplicate = await c.sql<Row>`select id from clients
      where company_id = ${c.companyId} and lower(trim(name)) = ${name.trim().toLowerCase()}
      limit 1`;
    if (duplicate[0]) {
      throw new Error("A client with this company name already exists.");
    }
  }
  const kraPin = clip(input.kraPin, 40).trim();
  const normalizedKraPin = normalizeKraPin(kraPin);
  if (normalizedKraPin) {
    const duplicate = await c.sql<Row>`select id from clients
      where company_id = ${c.companyId}
        and id <> ${clientId || ""}
        and regexp_replace(upper(kra_pin), '[^A-Z0-9]', '', 'g') = ${normalizedKraPin}
      limit 1`;
    if (duplicate[0]) {
      throw new Error("A client with this KRA PIN already exists.");
    }
  }
  const flag = input.flag === "slow" || input.flag === "hold" ? input.flag : "active";
  const payload = {
    tradingName: clip(input.tradingName, 200),
    kraPin,
    vatStatus: clip(input.vatStatus, 40) || (normalizedKraPin ? "registered" : "unknown"),
    clientType: clip(input.clientType, 80) || "Corporate",
    physicalAddress: clip(input.physicalAddress, 300),
    postalAddress: clip(input.postalAddress, 300),
    town: clip(input.town, 80) || "Nairobi",
    industry: clip(input.industry, 80),
    notes: clip(input.notes, 2000),
    paymentTermsDays: Math.max(0, int(input.paymentTermsDays, 30)),
    creditLimitCents: input.creditLimitCents == null ? null : Math.max(0, int(input.creditLimitCents)),
    whtEnabled: Boolean(input.whtEnabled),
    whtRateBps: Math.min(10000, Math.max(0, int(input.whtRateBps))),
    whtVatEnabled: Boolean(input.whtVatEnabled),
    whtVatRateBps: Math.min(10000, Math.max(0, int(input.whtVatRateBps))),
    logoUrl: input.logoUrl ? String(input.logoUrl) : "",
    flag,
  };
  if (clientId) {
    await c.sql`update clients set name = ${name}, trading_name = ${payload.tradingName}, kra_pin = ${payload.kraPin},
      vat_status = ${payload.vatStatus}, client_type = ${payload.clientType}, physical_address = ${payload.physicalAddress},
      postal_address = ${payload.postalAddress}, town = ${payload.town}, industry = ${payload.industry}, notes = ${payload.notes},
      payment_terms_days = ${payload.paymentTermsDays}, credit_limit_cents = ${payload.creditLimitCents},
      wht_enabled = ${payload.whtEnabled}, wht_rate_bps = ${payload.whtRateBps},
      wht_vat_enabled = ${payload.whtVatEnabled}, wht_vat_rate_bps = ${payload.whtVatRateBps},
      logo_url = coalesce(${input.logoUrl !== undefined ? payload.logoUrl : null}, logo_url),
      flag = ${payload.flag}, updated_at = now() where id = ${clientId} and company_id = ${c.companyId}`;
    if (input.contactName || input.phone || input.email) {
      const existing = await c.sql<Row>`select id from contacts where client_id = ${clientId} and company_id = ${c.companyId} order by primary_quotes desc, id asc limit 1`;
      if (existing[0]) {
        await c.sql`update contacts set
          name = coalesce(nullif(${clip(input.contactName, 160)}, ''), name),
          phone = coalesce(nullif(${clip(input.phone, 40)}, ''), phone),
          whatsapp = coalesce(nullif(${clip(input.phone, 40)}, ''), whatsapp),
          email = coalesce(nullif(${clip(input.email, 160)}, ''), email)
          where id = ${s(existing[0], "id")} and company_id = ${c.companyId} and client_id = ${clientId}`;
      } else {
        await c.sql`insert into contacts (id, company_id, client_id, name, job_title, phone, whatsapp, email, primary_quotes, primary_invoices)
          values (${id()}, ${c.companyId}, ${clientId}, ${clip(input.contactName, 160) || name}, '', ${clip(input.phone, 40)}, ${clip(input.phone, 40)}, ${clip(input.email, 160)}, true, true)`;
      }
    }
    await audit(c, "update", "client", clientId, name);
  } else {
    clientId = id();
    await c.sql`insert into clients (
      id, company_id, name, trading_name, kra_pin, vat_status, client_type, physical_address, postal_address,
      town, industry, notes, payment_terms_days, credit_limit_cents, wht_enabled, wht_rate_bps, wht_vat_enabled, wht_vat_rate_bps, logo_url, flag
    ) values (
      ${clientId}, ${c.companyId}, ${name}, ${payload.tradingName}, ${payload.kraPin}, ${payload.vatStatus}, ${payload.clientType},
      ${payload.physicalAddress}, ${payload.postalAddress}, ${payload.town}, ${payload.industry}, ${payload.notes},
      ${payload.paymentTermsDays}, ${payload.creditLimitCents}, ${payload.whtEnabled}, ${payload.whtRateBps},
      ${payload.whtVatEnabled}, ${payload.whtVatRateBps}, ${payload.logoUrl}, ${payload.flag}
    )`;
    if (input.contactName || input.phone || input.email) {
      await c.sql`insert into contacts (id, company_id, client_id, name, job_title, phone, whatsapp, email, primary_quotes, primary_invoices)
        values (${id()}, ${c.companyId}, ${clientId}, ${clip(input.contactName, 160) || name}, '', ${clip(input.phone, 40)}, ${clip(input.phone, 40)}, ${clip(input.email, 160)}, true, true)`;
    }
    await audit(c, "create", "client", clientId, name);
  }
  return clientId;
}

export async function saveClient(userId: string, input: SaveClientInput) {
  const c = await contextFor(userId);
  const clientId = await saveClientInContext(c, input);
  return getClient(userId, clientId);
}

export async function importClients(userId: string, input: unknown) {
  const c = await contextFor(userId);
  assertModuleWrite(c.effectivePermissions, "viewRequests");
  const candidates = validateClientImportPayload(input);
  const existingRows = await c.sql<Row>`
    select name, kra_pin from clients where company_id = ${c.companyId}
  `;
  const reviewed = reviewClientImport(
    candidates,
    existingRows.map((row) => ({
      name: s(row, "name"),
      kraPin: s(row, "kra_pin"),
    })),
  );
  const results: {
    rowNumber: number;
    status: "imported" | "duplicate" | "invalid" | "failed" | "not_attempted";
    message: string;
  }[] = reviewed.map((row) => ({
    rowNumber: row.rowNumber,
    status:
      row.status === "invalid"
        ? "invalid"
        : row.status === "duplicate"
          ? "duplicate"
          : "not_attempted",
    message:
      row.status === "invalid"
        ? row.issues.join(" ")
        : row.status === "duplicate"
          ? (row.duplicateReason ?? "Client already exists.")
          : "Not attempted.",
  }));

  for (let index = 0; index < reviewed.length; index += 1) {
    const row = reviewed[index];
    if (row.status !== "ready") continue;
    try {
      await saveClientInContext(c, {
        ...row.values,
        paymentTermsDays: row.values.paymentTermsDays ?? 30,
        flag: "active",
      });
      results[index] = {
        rowNumber: row.rowNumber,
        status: "imported",
        message: "Client created.",
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (
        message === "A client with this company name already exists." ||
        message === "A client with this KRA PIN already exists."
      ) {
        results[index] = {
          rowNumber: row.rowNumber,
          status: "duplicate",
          message,
        };
        continue;
      }

      results[index] = {
        rowNumber: row.rowNumber,
        status: "failed",
        message: "The save failed. Import stopped; review the Clients register before retrying.",
      };
      for (let remaining = index + 1; remaining < reviewed.length; remaining += 1) {
        if (reviewed[remaining].status === "ready") {
          results[remaining] = {
            rowNumber: reviewed[remaining].rowNumber,
            status: "not_attempted",
            message: "Not attempted because an earlier row failed.",
          };
        }
      }
      break;
    }
  }

  return {
    results,
    importedCount: results.filter((result) => result.status === "imported").length,
  };
}

export async function deleteClient(userId: string, clientId: string) {
  const c = await contextFor(userId);
  assertModuleWrite(c.effectivePermissions, "viewRequests");
  const clientRow = (await c.sql<Row>`select name from clients where id = ${clientId} and company_id = ${c.companyId}`)[0];
  if (!clientRow) throw new Error("Client not found.");

  const dependencies = (await c.sql<Row>`
    select
      (select count(*) from quotations where client_id = ${clientId} and company_id = ${c.companyId}) as quotations,
      (select count(*) from invoices where client_id = ${clientId} and company_id = ${c.companyId}) as invoices,
      (select count(*) from jobs where client_id = ${clientId} and company_id = ${c.companyId}) as jobs,
      (select count(*) from delivery_notes where client_id = ${clientId} and company_id = ${c.companyId}) as deliveries,
      (select count(*) from job_cards where client_id = ${clientId} and company_id = ${c.companyId}) as job_cards,
      (select count(*) from payments where client_id = ${clientId} and company_id = ${c.companyId}) as payments,
      (select count(*) from receipts where client_id = ${clientId} and company_id = ${c.companyId}) as receipts,
      (select count(*) from credit_notes where client_id = ${clientId} and company_id = ${c.companyId}) as credit_notes,
      (select count(*) from files where entity_id = ${clientId} and company_id = ${c.companyId}) as files,
      (select count(*) from rate_cards where client_id = ${clientId} and company_id = ${c.companyId}) as rate_cards,
      (select count(*) from share_links where doc_id = ${clientId} and company_id = ${c.companyId}) as share_links
  `)[0]!;
  const blockers = clientDeletionBlockers({
    quotations: n(dependencies, "quotations"),
    invoices: n(dependencies, "invoices"),
    jobs: n(dependencies, "jobs"),
    deliveries: n(dependencies, "deliveries"),
    jobCards: n(dependencies, "job_cards"),
    payments: n(dependencies, "payments"),
    receipts: n(dependencies, "receipts"),
    creditNotes: n(dependencies, "credit_notes"),
    files: n(dependencies, "files"),
    rateCards: n(dependencies, "rate_cards"),
    shareLinks: n(dependencies, "share_links"),
  });
  if (blockers.length > 0) {
    throw new Error(`Cannot delete client "${s(clientRow, "name")}". ${blockers.join(", ")}. Archive or reassign the linked records first.`);
  }

  // Remove contacts and sites for this client
  await c.sql`delete from contacts where client_id = ${clientId} and company_id = ${c.companyId}`;
  await c.sql`delete from sites where client_id = ${clientId} and company_id = ${c.companyId}`;
  await c.sql`delete from clients where id = ${clientId} and company_id = ${c.companyId}`;
  await audit(c, "delete", "client", clientId, s(clientRow, "name"));
  return listClients(userId, "");
}

export async function saveContact(userId: string, input: Partial<Contact> & { clientId: string }) {
  const c = await contextFor(userId);
  assertModuleWrite(c.effectivePermissions, "viewRequests");
  const clientId = must(input.clientId, "Client", 80);
  const name = must(input.name, "Contact name");
  const contactId = clip(input.id, 80) || id();
  const client = (await c.sql<Row>`select id from clients where id = ${clientId} and company_id = ${c.companyId}`)[0];
  if (!client) throw new Error("Client not found.");
  const existing = (await c.sql<Row>`select company_id, client_id from contacts where id = ${contactId}`)[0];
  const mode = companyScopedWriteMode(existing ? s(existing, "company_id") : null, c.companyId, "Contact");
  if (mode === "update" && s(existing, "client_id") !== clientId) {
    throw new Error("Contact not found.");
  }
  if (input.primaryQuotes) {
    await c.sql`update contacts set primary_quotes = false where company_id = ${c.companyId} and client_id = ${clientId}`;
  }
  if (input.primaryInvoices) {
    await c.sql`update contacts set primary_invoices = false where company_id = ${c.companyId} and client_id = ${clientId}`;
  }
  if (mode === "insert") {
    await c.sql`insert into contacts (id, company_id, client_id, name, job_title, phone, whatsapp, email, primary_quotes, primary_invoices)
      values (${contactId}, ${c.companyId}, ${clientId}, ${name}, ${clip(input.jobTitle, 80)}, ${clip(input.phone, 40)},
        ${clip(input.whatsapp, 40)}, ${clip(input.email, 160)}, ${Boolean(input.primaryQuotes)}, ${Boolean(input.primaryInvoices)})`;
  } else {
    await c.sql`update contacts set name = ${name}, job_title = ${clip(input.jobTitle, 80)},
      phone = ${clip(input.phone, 40)}, whatsapp = ${clip(input.whatsapp, 40)},
      email = ${clip(input.email, 160)}, primary_quotes = ${Boolean(input.primaryQuotes)},
      primary_invoices = ${Boolean(input.primaryInvoices)}
      where id = ${contactId} and company_id = ${c.companyId} and client_id = ${clientId}`;
  }
  await audit(c, mode === "insert" ? "create" : "update", "contact", contactId, name);
  return getClient(userId, clientId);
}

export async function deleteContact(userId: string, contactId: string) {
  const c = await contextFor(userId);
  assertModuleWrite(c.effectivePermissions, "viewRequests");
  const row = (await c.sql<Row>`select client_id, name from contacts where id = ${contactId} and company_id = ${c.companyId}`)[0];
  if (!row) throw new Error("Contact not found.");
  await c.sql`delete from contacts where id = ${contactId} and company_id = ${c.companyId}`;
  await audit(c, "delete", "contact", contactId, s(row, "name"));
  return getClient(userId, s(row, "client_id"));
}

export async function saveSite(userId: string, input: Partial<Site> & { clientId: string }) {
  const c = await contextFor(userId);
  assertModuleWrite(c.effectivePermissions, "viewRequests");
  const clientId = must(input.clientId, "Client", 80);
  const name = must(input.name, "Site name");
  const siteId = clip(input.id, 80) || id();
  const client = (await c.sql<Row>`select id from clients where id = ${clientId} and company_id = ${c.companyId}`)[0];
  if (!client) throw new Error("Client not found.");
  const existing = (await c.sql<Row>`select company_id, client_id from sites where id = ${siteId}`)[0];
  const mode = companyScopedWriteMode(existing ? s(existing, "company_id") : null, c.companyId, "Site");
  if (mode === "update" && s(existing, "client_id") !== clientId) {
    throw new Error("Site not found.");
  }
  if (mode === "insert") {
    await c.sql`insert into sites (id, company_id, client_id, name, address, contact_name, phone)
      values (${siteId}, ${c.companyId}, ${clientId}, ${name}, ${clip(input.address, 300)},
        ${clip(input.contactName, 120)}, ${clip(input.phone, 40)})`;
  } else {
    await c.sql`update sites set name = ${name}, address = ${clip(input.address, 300)},
      contact_name = ${clip(input.contactName, 120)}, phone = ${clip(input.phone, 40)}
      where id = ${siteId} and company_id = ${c.companyId} and client_id = ${clientId}`;
  }
  await audit(c, mode === "insert" ? "create" : "update", "site", siteId, name);
  return getClient(userId, clientId);
}

export async function deleteSite(userId: string, siteId: string) {
  const c = await contextFor(userId);
  assertModuleWrite(c.effectivePermissions, "viewRequests");
  const row = (await c.sql<Row>`select client_id from sites where id = ${siteId} and company_id = ${c.companyId}`)[0];
  if (!row) throw new Error("Site not found.");
  await c.sql`delete from sites where id = ${siteId} and company_id = ${c.companyId}`;
  await audit(c, "delete", "site", siteId, "");
  return getClient(userId, s(row, "client_id"));
}

function mapCatalog(row: Row, permissions: EffectivePermissions): CatalogItem {
  const canViewCommercialPricing = hasPermission(permissions, "viewCommercialPricing");
  const breakdownItems = j<CatalogItem["breakdownItems"]>(s(row, "breakdown_items_json"), undefined);
  return {
    id: s(row, "id"),
    division: divisionOf(s(row, "division")),
    name: s(row, "name"),
    description: s(row, "description"),
    category: s(row, "category"),
    pricingType: (PRICING.has(s(row, "pricing_type")) ? s(row, "pricing_type") : "piece") as PricingType,
    unit: s(row, "unit"),
    defaultPriceCents: canViewCommercialPricing ? n(row, "default_price_cents") : 0,
    defaultCostCents: hasPermission(permissions, "viewCosts") ? n(row, "default_cost_cents") : 0,
    vatCategory: (VAT.has(s(row, "vat_category")) ? s(row, "vat_category") : "standard") as VatCategory,
    setupFeeCents: canViewCommercialPricing ? n(row, "setup_fee_cents") : 0,
    priceBreaks: canViewCommercialPricing ? asBreaks(s(row, "breaks_json")) : [],
    breakdownItems: hasPermission(permissions, "viewCosts")
      ? breakdownItems
      : breakdownItems?.map((item) => ({ ...item, unitPriceCents: 0 })),
    active: b(row, "active"),
  };
}

export async function listCatalog(userId: string) {
  const c = await contextFor(userId);
  assertCatalogRead(c.effectivePermissions);
  const rows = await c.sql<Row>`select * from catalog_items where company_id = ${c.companyId} order by division, name`;
  return rows.map((row) => mapCatalog(row, c.effectivePermissions));
}

export async function saveCatalogItem(userId: string, input: Partial<CatalogItem> & { name?: string }) {
  const c = await contextFor(userId);
  assertModuleWrite(c.effectivePermissions, "viewCommercialPricing");
  const name = must(input.name, "Item name");
  const itemId = clip(input.id, 80) || id();
  const existingRow = (await c.sql<Row>`select * from catalog_items where id = ${itemId}`)[0];
  const mode = companyScopedWriteMode(
    existingRow ? s(existingRow, "company_id") : null,
    c.companyId,
    "Catalog item",
  );
  const existing = mode === "update" ? existingRow : undefined;
  const canEditPricing = hasPermission(c.effectivePermissions, "editPricing");
  if (!existing && !canEditPricing) throw new Error("Only the boss can add priced catalog items.");
  const submittedBreakdownItems =
    input.breakdownItems !== undefined
      ? input.breakdownItems
      : existing
        ? j(s(existing, "breakdown_items_json"), [])
        : [];
  const costFields = protectCatalogItemCosts(
    c.effectivePermissions,
    {
      defaultCostCents: Math.max(0, int(input.defaultCostCents)),
      breakdownItems: submittedBreakdownItems,
    },
    existing
      ? {
          defaultCostCents: n(existing, "default_cost_cents"),
          breakdownItems: j(s(existing, "breakdown_items_json"), []),
        }
      : undefined,
  );
  const division = canEditPricing || !existing ? divisionOf(input.division) : divisionOf(s(existing, "division"));
  const pricing = canEditPricing || !existing
    ? PRICING.has(String(input.pricingType)) ? String(input.pricingType) : "piece"
    : s(existing, "pricing_type");
  const unit = canEditPricing || !existing ? clip(input.unit, 24) || "pcs" : s(existing, "unit");
  const price = canEditPricing || !existing ? Math.max(0, int(input.defaultPriceCents)) : n(existing, "default_price_cents");
  const cost = canEditPricing || !existing ? costFields.defaultCostCents : n(existing, "default_cost_cents");
  const vat = canEditPricing || !existing
    ? VAT.has(String(input.vatCategory)) ? String(input.vatCategory) : "standard"
    : s(existing, "vat_category");
  const setupFee = canEditPricing || !existing ? Math.max(0, int(input.setupFeeCents)) : n(existing, "setup_fee_cents");
  const priceBreaks = canEditPricing || !existing
    ? asBreaks(input.priceBreaks ?? [])
    : asBreaks(s(existing, "breaks_json"));
  const breakdownItems = canEditPricing || !existing
    ? costFields.breakdownItems ?? []
    : j(s(existing, "breakdown_items_json"), []);
  const active = canEditPricing || !existing ? input.active !== false : b(existing, "active");
  if (mode === "insert") {
    await c.sql`insert into catalog_items (
      id, company_id, division, name, description, category, pricing_type, unit, default_price_cents,
      default_cost_cents, vat_category, setup_fee_cents, breaks_json, breakdown_items_json, active
    ) values (
      ${itemId}, ${c.companyId}, ${division}, ${name}, ${clip(input.description, 400)},
      ${clip(input.category, 80)}, ${pricing}, ${unit}, ${price},
      ${cost}, ${vat}, ${setupFee}, ${JSON.stringify(priceBreaks)},
      ${JSON.stringify(breakdownItems)}, ${active}
    )`;
  } else {
    await c.sql`update catalog_items set division = ${division}, name = ${name},
      description = ${clip(input.description, 400)}, category = ${clip(input.category, 80)},
      pricing_type = ${pricing}, unit = ${unit}, default_price_cents = ${price},
      default_cost_cents = ${cost}, vat_category = ${vat}, setup_fee_cents = ${setupFee},
      breaks_json = ${JSON.stringify(priceBreaks)}, breakdown_items_json = ${JSON.stringify(breakdownItems)},
      active = ${active} where id = ${itemId} and company_id = ${c.companyId}`;
  }
  await audit(c, mode === "insert" ? "create" : "update", "catalog", itemId, name);
  return { items: await listCatalog(userId), id: itemId };
}

export async function importCatalogItems(userId: string, input: unknown) {
  const c = await contextFor(userId);
  assertPricingWrite(c.effectivePermissions);
  const candidates = validateCatalogImportPayload(input, c.company);
  const existingRows = await c.sql<Row>`
    select division, name from catalog_items where company_id = ${c.companyId}
  `;
  const reviewed = reviewCatalogImport(
    candidates,
    existingRows.map((row) => ({
      division: divisionOf(s(row, "division")),
      name: s(row, "name"),
    })),
  );
  if (
    reviewed.some(
      (row) =>
        row.status === "ready" &&
        (row.values.defaultCostCents > 0 || row.values.breakdownItems.length > 0),
    )
  ) {
    assertPermission(c.effectivePermissions, "editCosts");
  }
  const results: {
    rowNumber: number;
    status: "imported" | "duplicate" | "invalid" | "failed" | "not_attempted";
    message: string;
  }[] = reviewed.map((row) => ({
    rowNumber: row.rowNumber,
    status:
      row.status === "invalid"
        ? "invalid"
        : row.status === "duplicate"
          ? "duplicate"
          : "not_attempted",
    message:
      row.status === "invalid"
        ? row.issues.join(" ")
        : row.status === "duplicate"
          ? (row.duplicateReason ?? "Catalog item already exists.")
          : "Not attempted.",
  }));

  for (let index = 0; index < reviewed.length; index += 1) {
    const row = reviewed[index];
    if (row.status !== "ready") continue;
    try {
      const duplicate = (
        await c.sql<Row>`
          select id from catalog_items
          where company_id = ${c.companyId}
            and division = ${row.values.division}
            and lower(regexp_replace(btrim(name), '[[:space:]]+', ' ', 'g')) = ${row.values.name.trim().toLowerCase().replace(/\s+/g, " ")}
          limit 1
        `
      )[0];
      if (duplicate) {
        results[index] = {
          rowNumber: row.rowNumber,
          status: "duplicate",
          message: "An item with this name already exists in this division.",
        };
        continue;
      }

      const itemId = id();
      await c.sql`insert into catalog_items (
        id, company_id, division, name, description, category, pricing_type, unit,
        default_price_cents, default_cost_cents, vat_category, setup_fee_cents,
        breaks_json, breakdown_items_json, active
      ) values (
        ${itemId}, ${c.companyId}, ${row.values.division}, ${row.values.name},
        ${row.values.description}, ${row.values.category}, ${row.values.pricingType},
        ${row.values.unit}, ${row.values.defaultPriceCents}, ${row.values.defaultCostCents},
        ${row.values.vatCategory}, ${row.values.setupFeeCents}, '[]',
        ${JSON.stringify(row.values.breakdownItems)}, ${row.values.active}
      )`;
      await audit(c, "create", "catalog", itemId, row.values.name);
      results[index] = {
        rowNumber: row.rowNumber,
        status: "imported",
        message: "Catalog item created.",
      };
    } catch {
      results[index] = {
        rowNumber: row.rowNumber,
        status: "failed",
        message: "The save failed. Import stopped; review the Catalog before retrying.",
      };
      for (let remaining = index + 1; remaining < reviewed.length; remaining += 1) {
        if (reviewed[remaining].status === "ready") {
          results[remaining] = {
            rowNumber: reviewed[remaining].rowNumber,
            status: "not_attempted",
            message: "Not attempted because an earlier row failed.",
          };
        }
      }
      break;
    }
  }

  return {
    results,
    importedCount: results.filter((result) => result.status === "imported").length,
  };
}

export async function deleteCatalogItem(userId: string, itemId: string) {
  const c = await contextFor(userId);
  assertPricingWrite(c.effectivePermissions);
  const row = (await c.sql<Row>`select name from catalog_items where id = ${itemId} and company_id = ${c.companyId}`)[0];
  if (!row) throw new Error("Catalog item not found.");

  // Delete product photos from files storage
  await c.sql`delete from files where entity = 'catalog' and entity_id = ${itemId} and company_id = ${c.companyId}`;
  await c.sql`delete from catalog_items where id = ${itemId} and company_id = ${c.companyId}`;
  await audit(c, "delete", "catalog", itemId, s(row, "name"));
  return listCatalog(userId);
}

async function quoteById(c: Ctx, quoteId: string): Promise<Quotation> {
  const row = (
    await c.sql<Row>`select q.*, cl.name as client_name, cl.logo_url as client_logo_url from quotations q
      left join clients cl on cl.id = q.client_id
      where q.company_id = ${c.companyId} and q.id = ${quoteId}`
  )[0];
  if (!row) throw new Error("Quotation not found.");
  return mapQuote(row);
}

export async function listQuotes(userId: string) {
  const c = await contextFor(userId);
  assertQuoteRead(c.effectivePermissions);
  const canViewCommercialPricing = hasPermission(c.effectivePermissions, "viewCommercialPricing");
  const rows = await c.sql<Row>`select q.id, q.number, q.revision, q.division, q.status, q.project_title, q.totals_json,
      q.validity_until, q.is_template, q.template_name, q.updated_at, cl.name as client_name
    from quotations q left join clients cl on cl.id = q.client_id
    where q.company_id = ${c.companyId}
    order by q.updated_at desc`;
  return rows.map((row) => ({
    id: s(row, "id"),
    number: s(row, "number"),
    revision: n(row, "revision") || 1,
    division: s(row, "division"),
    status: s(row, "status"),
    projectTitle: s(row, "project_title"),
    clientName: s(row, "client_name"),
    grandCents: canViewCommercialPricing ? asTotals(s(row, "totals_json")).grandCents : 0,
    validityUntil: s(row, "validity_until"),
    isTemplate: b(row, "is_template"),
    templateName: s(row, "template_name"),
    updatedAt: s(row, "updated_at"),
  }));
}

export type QuoteInput = {
  id?: string;
  division: Division;
  clientId: string;
  contactId?: string;
  projectTitle?: string;
  clientRef?: string;
  vatMode?: VatMode;
  discountKind?: DiscountKind;
  discountValue?: number;
  selectedOptions?: string[];
  validityUntil?: string;
  terms?: string;
  internalNotes?: string;
  costNotes?: string;
  preparedBy?: string;
  approvedByName?: string;
  tender?: boolean;
  lines: DocLine[];
  asTemplate?: boolean;
  templateName?: string;
  breakdownDisplayMode?: "detailed" | "summary";
  showUnitPrice?: boolean;
  showLineTotal?: boolean;
  showClientLogo?: boolean;
};

async function writeQuote(c: Ctx, quoteId: string, input: QuoteInput, existing?: Quotation) {
  const client = (await c.sql<Row>`select id, name from clients where id = ${input.clientId} and company_id = ${c.companyId}`)[0];
  if (!client) throw new Error("Choose a client.");
  const contactId = clip(input.contactId, 80);
  if (contactId) {
    const contact = (
      await c.sql<Row>`select id from contacts
        where id = ${contactId} and company_id = ${c.companyId} and client_id = ${input.clientId}`
    )[0];
    if (!contact) throw new Error("Contact not found for this client.");
  }
  const lines = asLines(input.lines).filter((line) => line.description || line.unitPriceCents || line.qtyMilli);
  if (!lines.length) throw new Error("Add at least one line.");
  const vatMode: VatMode = input.vatMode === "inclusive" ? "inclusive" : input.vatMode === "exempt" ? "exempt" : "exclusive";
  const discountKind: DiscountKind = input.discountKind === "percent" || input.discountKind === "fixed" ? input.discountKind : "none";
  const preparedBy = clip(input.preparedBy, 120) || existing?.preparedBy || c.userName || "Touchline";
  const approvedByName = input.approvedByName === undefined
    ? existing?.approvedByName ?? ""
    : clip(input.approvedByName, 120);
  const submittedDiscountValue = int(input.discountValue);
  const discountValue = discountKind === "percent" ? submittedDiscountValue : Math.max(0, submittedDiscountValue);
  const selected = (input.selectedOptions ?? ["A"]).map((x) => clip(x, 12).toUpperCase()).filter(Boolean);
  const canEditCosts = hasPermission(c.effectivePermissions, "editCosts");
  const linesToStore = lines.map((line) => {
    const previous = existing?.lines.find((old) => old.id === line.id);
    return protectQuoteLineCosts(c.effectivePermissions, line, previous);
  });
  const totals = quoteCalc(c.company, linesToStore, vatMode, discountKind, discountValue, selected);
  const validity = dateOrNull(clip(input.validityUntil, 10)) ?? addDays(todayNairobi(), c.company.defaultValidityDays);
  const template = Boolean(input.asTemplate);
  let number = existing?.number ?? "";
  const revision = existing?.revision ?? 1;
  let rootId = existing?.rootId ?? quoteId;
  if (!existing && !template) {
    const prefix = divisionOf(input.division) === "signage" ? c.company.quotePrefixSignage : c.company.quotePrefixBranding;
    number = await nextNumber(c.sql, c.companyId, prefix);
    rootId = quoteId;
  }
  const costNotes = canEditCosts ? clip(input.costNotes, 4000) : existing?.costNotes ?? "";
  await c.sql`insert into quotations (
    id, company_id, root_id, number, revision, division, client_id, contact_id, project_title, client_ref, status,
    vat_mode, discount_kind, discount_value, selected_options, validity_until, terms, internal_notes, cost_notes,
    prepared_by, approved_by_name, lines_json, totals_json, is_template, template_name, tender, created_by, breakdown_display_mode, show_client_logo, show_unit_price, show_line_total
  ) values (
    ${quoteId}, ${c.companyId}, ${rootId}, ${template ? "" : number}, ${revision}, ${divisionOf(input.division)},
    ${input.clientId}, ${contactId || null}, ${clip(input.projectTitle, 200)}, ${clip(input.clientRef, 80)},
    ${template ? "draft" : existing?.status ?? "draft"}, ${vatMode}, ${discountKind}, ${discountValue},
    ${selected.join(",")}, ${validity}, ${clip(input.terms, 4000) || c.company.defaultTerms}, ${clip(input.internalNotes, 4000)},
    ${costNotes}, ${preparedBy}, ${approvedByName}, ${JSON.stringify(linesToStore)}, ${JSON.stringify(totals)},
    ${template}, ${clip(input.templateName, 120)}, ${Boolean(input.tender)}, ${c.userId}, ${input.breakdownDisplayMode ?? existing?.breakdownDisplayMode ?? "summary"},
    ${input.showClientLogo !== undefined ? input.showClientLogo : existing?.showClientLogo ?? true},
    ${input.showUnitPrice ?? existing?.showUnitPrice ?? true},
    ${input.showLineTotal ?? existing?.showLineTotal ?? true}
  ) on conflict (id) do update set division = ${divisionOf(input.division)}, client_id = ${input.clientId},
    contact_id = ${contactId || null}, project_title = ${clip(input.projectTitle, 200)},
    client_ref = ${clip(input.clientRef, 80)}, vat_mode = ${vatMode}, discount_kind = ${discountKind},
    discount_value = ${discountValue}, selected_options = ${selected.join(",")},
    validity_until = ${validity}, terms = ${clip(input.terms, 4000) || c.company.defaultTerms},
    internal_notes = ${clip(input.internalNotes, 4000)}, cost_notes = ${costNotes},
    prepared_by = ${preparedBy}, approved_by_name = ${approvedByName},
    lines_json = ${JSON.stringify(linesToStore)}, totals_json = ${JSON.stringify(totals)},
    is_template = ${template}, template_name = ${clip(input.templateName, 120)}, tender = ${Boolean(input.tender)},
    breakdown_display_mode = coalesce(${input.breakdownDisplayMode ?? null}, quotations.breakdown_display_mode),
    show_unit_price = coalesce(${input.showUnitPrice ?? null}, quotations.show_unit_price),
    show_line_total = coalesce(${input.showLineTotal ?? null}, quotations.show_line_total),
    show_client_logo = coalesce(${input.showClientLogo ?? null}, quotations.show_client_logo),
    updated_at = now()`;
  return quoteById(c, quoteId);
}

export async function getQuote(userId: string, quoteId: string) {
  const c = await contextFor(userId);
  assertQuoteRead(c.effectivePermissions);
  const quoteWithCostsHidden = hideCosts(c.effectivePermissions, await quoteById(c, quoteId));
  const canViewCommercialPricing = hasPermission(c.effectivePermissions, "viewCommercialPricing");
  const quote = canViewCommercialPricing
    ? quoteWithCostsHidden
    : hideCommercialPrices(quoteWithCostsHidden);
  const family = await c.sql<Row>`select id, revision, status, updated_at from quotations
    where company_id = ${c.companyId} and root_id = ${quote.rootId} order by revision`;
  return {
    quote,
    words: canViewCommercialPricing ? amountInWords(quote.totals.grandCents, c.company.currencyCode) : "",
    history: family.map((row) => ({ id: s(row, "id"), revision: n(row, "revision"), status: s(row, "status") })),
  };
}

export async function getQuoteTraceability(userId: string, quoteId: string) {
  const c = await contextFor(userId);
  assertQuoteRead(c.effectivePermissions);
  const quote = await quoteById(c, quoteId);
  const canViewOperations = hasPermission(c.effectivePermissions, "viewOperations");
  const canViewFinancials = hasPermission(c.effectivePermissions, "viewFinancials");

  const jobs = canViewOperations
    ? await c.sql<Row>`select id, number, title, stage from jobs
        where company_id = ${c.companyId} and quote_id = ${quote.id}
        order by created_at`
    : [];
  const deliveries = canViewOperations
    ? await c.sql<Row>`select d.id, d.number, d.status, d.doc_date, j.number as job_number
        from delivery_notes d
        left join jobs j on j.id = d.job_id and j.company_id = d.company_id
        where d.company_id = ${c.companyId}
          and (d.source_quote_id = ${quote.id} or j.quote_id = ${quote.id})
        order by d.created_at`
    : [];
  const invoices = canViewFinancials
    ? await c.sql<Row>`select i.id, i.number, i.status, i.due_date
        from invoices i
        where i.company_id = ${c.companyId}
          and (i.quote_id = ${quote.id} or exists (
            select 1 from jobs j
            where j.company_id = i.company_id and j.id = i.job_id and j.quote_id = ${quote.id}
          ))
        order by i.created_at`
    : [];
  const payments = canViewFinancials
    ? await c.sql<Row>`select p.id, p.amount_cents, p.method, p.paid_on, p.verification_status,
          p.invoice_id, i.number as invoice_number, r.id as receipt_id, r.number as receipt_number
        from payments p
        join invoices i on i.id = p.invoice_id and i.company_id = p.company_id
        left join receipts r on r.payment_id = p.id and r.company_id = p.company_id
        where p.company_id = ${c.companyId}
          and (i.quote_id = ${quote.id} or exists (
            select 1 from jobs j
            where j.company_id = i.company_id and j.id = i.job_id and j.quote_id = ${quote.id}
          ))
        order by p.paid_on desc, p.created_at desc`
    : [];

  return {
    jobs: jobs.map((row) => ({
      id: s(row, "id"),
      number: s(row, "number"),
      title: s(row, "title"),
      stage: s(row, "stage"),
    })),
    deliveries: deliveries.map((row) => ({
      id: s(row, "id"),
      number: s(row, "number"),
      status: s(row, "status"),
      docDate: s(row, "doc_date"),
      jobNumber: s(row, "job_number"),
    })),
    invoices: invoices.map((row) => ({
      id: s(row, "id"),
      number: s(row, "number") || "Draft",
      status: s(row, "status"),
      dueDate: s(row, "due_date"),
    })),
    payments: payments.map((row) => ({
      id: s(row, "id"),
      receiptId: s(row, "receipt_id"),
      receiptNumber: s(row, "receipt_number"),
      invoiceId: s(row, "invoice_id"),
      invoiceNumber: s(row, "invoice_number"),
      amountCents: n(row, "amount_cents"),
      method: s(row, "method"),
      paidOn: s(row, "paid_on"),
      verificationStatus: s(row, "verification_status") === "verified" ? "verified" as const : "recorded" as const,
    })),
  };
}

export async function saveQuote(userId: string, input: QuoteInput) {
  const c = await contextFor(userId);
  assertPricingWrite(c.effectivePermissions);
  if (input.id) {
    const current = await quoteById(c, input.id);
    if (!current.isTemplate && !["draft", "rejected"].includes(current.status)) {
      if (input.showUnitPrice !== undefined || input.showLineTotal !== undefined) {
        await c.sql`update quotations set
          show_unit_price = coalesce(${input.showUnitPrice ?? null}, show_unit_price),
          show_line_total = coalesce(${input.showLineTotal ?? null}, show_line_total),
          updated_at = now()
          where id = ${current.id} and company_id = ${c.companyId}`;
        return getQuote(userId, current.id);
      }
      throw new Error("This quotation is locked. Create a revision to change it.");
    }
    const saved = await writeQuote(c, current.id, { ...input, asTemplate: current.isTemplate }, current);
    await audit(c, "update", "quotation", saved.id, saved.number);
    return getQuote(userId, saved.id);
  }
  const quoteId = id();
  const saved = await writeQuote(c, quoteId, input);
  await audit(c, "create", "quotation", saved.id, saved.number || saved.templateName);
  return getQuote(userId, saved.id);
}

async function reviewOpenQuoteImportInContext(c: Ctx, input: unknown) {
  const candidates = validateOpenQuoteImportPayload(input, c.company);
  const clientRows = await c.sql<Row>`
    select id, name from clients where company_id = ${c.companyId}
  `;
  const existingRows = await c.sql<Row>`
    select client_id, client_ref from quotations
    where company_id = ${c.companyId} and is_template = false
  `;
  return reviewOpenQuoteImport(
    candidates,
    clientRows.map((row) => ({ id: s(row, "id"), name: s(row, "name") })),
    existingRows.map((row) => ({
      clientId: s(row, "client_id"),
      clientRef: s(row, "client_ref"),
    })),
  );
}

export async function previewOpenQuoteImport(userId: string, input: unknown) {
  const c = await contextFor(userId);
  assertPricingWrite(c.effectivePermissions);
  return reviewOpenQuoteImportInContext(c, input);
}

export async function importOpenQuotes(userId: string, input: unknown) {
  const c = await contextFor(userId);
  assertPricingWrite(c.effectivePermissions);
  const reviewed = await reviewOpenQuoteImportInContext(c, input);
  const results: {
    rowNumber: number;
    rowNumbers: number[];
    status: "imported" | "duplicate" | "invalid" | "failed" | "not_attempted";
    message: string;
    quoteId?: string;
    quoteNumber?: string;
    sourceTotalCents?: number;
    importedTotalCents?: number;
  }[] = reviewed.map((row) => ({
    rowNumber: row.rowNumber,
    rowNumbers: row.rowNumbers,
    status:
      row.status === "invalid"
        ? "invalid"
        : row.status === "duplicate"
          ? "duplicate"
          : "not_attempted",
    message:
      row.status === "invalid"
        ? row.issues.join(" ")
        : row.status === "duplicate"
          ? (row.duplicateReason ?? "Quotation source reference already exists.")
          : "Not attempted.",
  }));

  for (let index = 0; index < reviewed.length; index += 1) {
    const row = reviewed[index];
    if (row.status !== "ready") continue;
    try {
      const clientId = row.resolvedClientId;
      if (!clientId) {
        results[index] = {
          rowNumber: row.rowNumber,
          rowNumbers: row.rowNumbers,
          status: "invalid",
          message: "Client could not be matched to an existing company record.",
        };
        continue;
      }
      const client = (
        await c.sql<Row>`
          select id from clients where id = ${clientId} and company_id = ${c.companyId}
        `
      )[0];
      if (!client) {
        results[index] = {
          rowNumber: row.rowNumber,
          rowNumbers: row.rowNumbers,
          status: "invalid",
          message: "The matched client changed before import; preview the batch again.",
        };
        continue;
      }
      const duplicate = (
        await c.sql<Row>`
          select id from quotations
          where company_id = ${c.companyId}
            and client_id = ${clientId}
            and lower(regexp_replace(btrim(client_ref), '[[:space:]]+', ' ', 'g')) =
              ${row.values.sourceReference.trim().toLowerCase().replace(/\s+/g, " ")}
            and is_template = false
          limit 1
        `
      )[0];
      if (duplicate) {
        results[index] = {
          rowNumber: row.rowNumber,
          rowNumbers: row.rowNumbers,
          status: "duplicate",
          message: "A quotation with this client and source reference already exists.",
        };
        continue;
      }

      const quoteId = id();
      const lines: DocLine[] = row.values.lines.map((line) => ({
        id: id(),
        description: line.description,
        spec: "",
        pricingType: "piece",
        qtyMilli: line.qtyMilli,
        unitPriceCents: line.unitPriceCents,
        widthMm: 0,
        heightMm: 0,
        lengthMm: 0,
        letterCount: 0,
        unit: line.unit,
        vatCategory: line.vatCategory,
        lineDiscountKind: "none",
        lineDiscountValue: 0,
        optional: false,
        optionGroup: "",
        setupFeeCents: line.setupFeeCents,
        unitCostCents: 0,
        siteId: "",
        siteName: "",
        apparel: [],
      }));
      const saved = await writeQuote(c, quoteId, {
        division: row.values.division,
        clientId,
        projectTitle: row.values.projectTitle,
        clientRef: row.values.sourceReference,
        vatMode: row.values.vatMode,
        discountKind: "none",
        discountValue: 0,
        selectedOptions: ["A"],
        internalNotes:
          `Migration source reference: ${row.values.sourceReference}. ` +
          `Source status: ${row.values.sourceStatus}. ` +
          (row.values.sourceTotalCents === undefined
            ? ""
            : `Source total: ${row.values.sourceTotalCents} cents. `) +
          "Imported as a TouchDesk draft for reconciliation; it is not approved or accepted. " +
          "Verify source lines, totals, tax, terms, and validity before sending.",
        lines,
      });
      await audit(c, "create", "quotation", saved.id, saved.number);
      results[index] = {
        rowNumber: row.rowNumber,
        rowNumbers: row.rowNumbers,
        status: "imported",
        message: "Created as a draft for reconciliation.",
        quoteId: saved.id,
        quoteNumber: saved.number,
        sourceTotalCents: row.values.sourceTotalCents,
        importedTotalCents: saved.totals.grandCents,
      };
    } catch {
      results[index] = {
        rowNumber: row.rowNumber,
        rowNumbers: row.rowNumbers,
        status: "failed",
        message: "The save failed. Import stopped; review Quotations before retrying.",
      };
      for (let remaining = index + 1; remaining < reviewed.length; remaining += 1) {
        if (reviewed[remaining].status === "ready") {
          results[remaining] = {
            rowNumber: reviewed[remaining].rowNumber,
            rowNumbers: reviewed[remaining].rowNumbers,
            status: "not_attempted",
            message: "Not attempted because an earlier quotation failed.",
          };
        }
      }
      break;
    }
  }

  return {
    results,
    importedCount: results.filter((result) => result.status === "imported").length,
  };
}

export async function setQuoteStatus(userId: string, quoteId: string, status: string) {
  const c = await contextFor(userId);
  assertModuleWrite(c.effectivePermissions, "viewCommercialPricing");
  const allowed = ["draft", "sent", "viewed", "approved", "rejected", "expired"];
  if (!allowed.includes(status)) throw new Error("Unknown status.");
  const current = await quoteById(c, quoteId);
  if (current.status === status) return getQuote(userId, quoteId);
  if (!canTransitionQuotationStatus(c.role, current.status, status)) {
    if (["approved", "rejected"].includes(status)) assertCanApproveQuotation(c.role);
    if (c.role === "sales") {
      throw new Error("Sales staff can save drafts or submit quotations for approval.");
    }
    if (["approved", "accepted"].includes(current.status)) {
      assertQuotationStatusMutable(current.status);
    }
    if (current.status === "revised") {
      assertQuotationStatusMutable(current.status);
    }
    throw new Error("This role cannot change the quotation status.");
  }
  assertQuotationStatusMutable(current.status);
  if (["approved", "rejected"].includes(status)) {
    if (status === "approved" && c.role === "admin") {
      assertQuotationApprover(
        c.role,
        current.totals.grandCents,
        c.company.adminApprovalLimitCents,
      );
    }
  }
  await c.sql`update quotations set
      status = ${status},
      submitted_by = ${status === "sent" ? c.userId : current.submittedBy},
      approved_by = ${status === "approved" ? c.userId : current.approvedBy},
      approved_by_name = ${status === "approved" ? current.approvedByName || c.userName || "Touchline" : current.approvedByName},
      approved_at = ${status === "approved" ? new Date().toISOString() : current.approvedAt || null},
      updated_at = now()
    where id = ${quoteId} and company_id = ${c.companyId}`;
  await audit(c, "update", "quotation", quoteId, status);
  return getQuote(userId, quoteId);
}

export async function deleteQuote(userId: string, quoteId: string) {
  const c = await contextFor(userId);
  assertModuleWrite(c.effectivePermissions, "viewCommercialPricing");
  const current = await quoteById(c, quoteId);

  const dependencies = (await c.sql<Row>`
    select
      (select count(*) from quotations where company_id = ${c.companyId} and root_id = ${current.rootId}) as revision_family_count,
      (select count(*) from jobs where quote_id = ${quoteId} and company_id = ${c.companyId}) as jobs,
      (select count(*) from invoices where quote_id = ${quoteId} and company_id = ${c.companyId}) as invoices,
      (select count(*) from delivery_notes where source_quote_id = ${quoteId} and company_id = ${c.companyId}) as deliveries,
      (select count(*) from job_cards where quote_id = ${quoteId} and company_id = ${c.companyId}) as job_cards,
      (select count(*) from requests where quote_id = ${quoteId} and company_id = ${c.companyId}) as requests,
      (select count(*) from files where entity_id = ${quoteId} and company_id = ${c.companyId}) as files,
      (select count(*) from share_links where doc_id = ${quoteId} and company_id = ${c.companyId}) as share_links,
      (select count(*) from quote_share_events where quote_id = ${quoteId} and company_id = ${c.companyId}) as share_events
  `)[0]!;
  const blockers = quoteDeletionBlockers({
    status: current.status,
    revisionFamilyCount: n(dependencies, "revision_family_count"),
    jobs: n(dependencies, "jobs"),
    invoices: n(dependencies, "invoices"),
    deliveries: n(dependencies, "deliveries"),
    jobCards: n(dependencies, "job_cards"),
    requests: n(dependencies, "requests"),
    files: n(dependencies, "files"),
    shareLinks: n(dependencies, "share_links"),
    shareEvents: n(dependencies, "share_events"),
  });
  if (blockers.length > 0) {
    throw new Error(`Cannot delete quotation ${current.number || "draft"}. ${blockers.join(", ")}.`);
  }

  // Delete quote
  await c.sql`delete from quotations where id = ${quoteId} and company_id = ${c.companyId}`;
  await audit(c, "delete", "quotation", quoteId, current.number || "draft");
  return listQuotes(userId);
}

export async function promoteQuoteRevision(userId: string, quoteId: string) {
  const c = await contextFor(userId);
  assertModuleWrite(c.effectivePermissions, "viewCommercialPricing");
  await c.sql.transaction(async (sql) => {
    const tx = { ...c, sql };
    const snapshot = await quoteById(tx, quoteId);

    const family = await sql<Row>`select id, revision, status from quotations
      where company_id = ${c.companyId} and root_id = ${snapshot.rootId}
      order by revision for update`;
    const current = await quoteById(tx, quoteId);
    if (current.rootId !== snapshot.rootId) {
      throw new Error("Quotation history changed before promotion; refresh and try again.");
    }
    if (current.isTemplate) throw new Error("Templates are edited directly.");
    const familyStatuses = family.map((row) => s(row, "status"));
    const dependencies = (await sql<Row>`
      select
        count(*) as family_count,
        coalesce(max(revision), 0) as latest_revision,
        (select count(*) from jobs where company_id = ${c.companyId} and quote_id in (
          select id from quotations where company_id = ${c.companyId} and root_id = ${current.rootId}
        )) as jobs,
        (select count(*) from invoices where company_id = ${c.companyId} and quote_id in (
          select id from quotations where company_id = ${c.companyId} and root_id = ${current.rootId}
        )) as invoices,
        (select count(*) from delivery_notes where company_id = ${c.companyId} and source_quote_id in (
          select id from quotations where company_id = ${c.companyId} and root_id = ${current.rootId}
        )) as deliveries,
        (select count(*) from job_cards where company_id = ${c.companyId} and quote_id in (
          select id from quotations where company_id = ${c.companyId} and root_id = ${current.rootId}
        )) as job_cards,
        (select count(*) from requests where company_id = ${c.companyId} and quote_id in (
          select id from quotations where company_id = ${c.companyId} and root_id = ${current.rootId}
        )) as requests,
        (select count(*) from quote_allocations where company_id = ${c.companyId} and quote_id in (
          select id from quotations where company_id = ${c.companyId} and root_id = ${current.rootId}
        )) as allocations,
        (select count(*) from files where company_id = ${c.companyId} and entity_id in (
          select id from quotations where company_id = ${c.companyId} and root_id = ${current.rootId}
        )) as files,
        (select count(*) from share_links where company_id = ${c.companyId} and doc_id in (
          select id from quotations where company_id = ${c.companyId} and root_id = ${current.rootId}
        )) as share_links,
        (select count(*) from quote_share_events where company_id = ${c.companyId} and quote_id in (
          select id from quotations where company_id = ${c.companyId} and root_id = ${current.rootId}
        )) as share_events
      from quotations
      where company_id = ${c.companyId} and root_id = ${current.rootId}
    `)[0];
    if (!dependencies) throw new Error("Quotation history could not be checked.");

    const blockers = quotePromotionBlockers({
      status: current.status,
      revision: current.revision,
      latestRevision: n(dependencies, "latest_revision"),
      familyStatuses,
      jobs: n(dependencies, "jobs"),
      invoices: n(dependencies, "invoices"),
      deliveries: n(dependencies, "deliveries"),
      jobCards: n(dependencies, "job_cards"),
      requests: n(dependencies, "requests"),
      allocations: n(dependencies, "allocations"),
      files: n(dependencies, "files"),
      shareLinks: n(dependencies, "share_links"),
      shareEvents: n(dependencies, "share_events"),
    });
    if (blockers.length > 0) {
      throw new Error(`Cannot promote quotation revision. ${blockers.join(", ")}.`);
    }

    const removed = await sql<Row>`delete from quotations
      where company_id = ${c.companyId} and root_id = ${current.rootId} and id <> ${quoteId}
      returning id`;
    const promoted = await sql<Row>`update quotations set root_id = ${quoteId}, revision = 1, updated_at = now()
      where id = ${quoteId} and company_id = ${c.companyId} and root_id = ${current.rootId}
      returning id`;
    if (promoted.length !== 1 || removed.length === 0) {
      throw new Error("Quotation history changed before promotion; refresh and try again.");
    }
    for (const previous of removed) {
      await audit(tx, "delete", "quotation", s(previous, "id"), "Prior revision removed during promotion");
    }
    await audit(tx, "promote", "quotation", quoteId, "Latest draft revision promoted to original");
  });
  return getQuote(userId, quoteId);
}

export async function reviseQuote(userId: string, quoteId: string) {
  const c = await contextFor(userId);
  assertModuleWrite(c.effectivePermissions, "viewCommercialPricing");
  const current = await quoteById(c, quoteId);
  if (current.isTemplate) throw new Error("Templates are edited directly.");
  const freshId = id();
  const revision = current.revision + 1;
  await c.sql`update quotations set status = 'revised', updated_at = now()
    where id = ${quoteId} and company_id = ${c.companyId}`;
  await c.sql`insert into quotations (
    id, company_id, root_id, number, revision, division, client_id, contact_id, project_title, client_ref, status,
    vat_mode, discount_kind, discount_value, selected_options, validity_until, terms, internal_notes, cost_notes,
    prepared_by, lines_json, totals_json, is_template, tender, created_by, breakdown_display_mode
  ) select ${freshId}, company_id, root_id, number, ${revision}, division, client_id, contact_id, project_title, client_ref, 'draft',
    vat_mode, discount_kind, discount_value, selected_options, validity_until, terms, internal_notes, cost_notes,
    ${c.userName}, lines_json, totals_json, false, tender, ${c.userId}, breakdown_display_mode
    from quotations where id = ${quoteId} and company_id = ${c.companyId}`;
  await audit(c, "revise", "quotation", freshId, `${current.number} Rev ${revision}`);
  return getQuote(userId, freshId);
}

export async function duplicateQuote(userId: string, quoteId: string) {
  const c = await contextFor(userId);
  assertModuleWrite(c.effectivePermissions, "viewCommercialPricing");
  const current = await quoteById(c, quoteId);
  const full = (await c.sql<Row>`select * from quotations where id = ${quoteId} and company_id = ${c.companyId}`)[0]!;
  const saved = await saveQuote(userId, {
    division: current.division,
    clientId: current.clientId,
    contactId: current.contactId,
    projectTitle: current.projectTitle,
    clientRef: current.clientRef,
    vatMode: current.vatMode,
    discountKind: current.discountKind,
    discountValue: current.discountValue,
    selectedOptions: current.selectedOptions,
    validityUntil: addDays(todayNairobi(), c.company.defaultValidityDays),
    terms: current.terms,
    internalNotes: current.internalNotes,
    costNotes: c.role === "boss" ? s(full, "cost_notes") : "",
    tender: current.tender,
    breakdownDisplayMode: current.breakdownDisplayMode,
    lines: asLines(s(full, "lines_json")).map((line) => ({ ...line, id: id() })),
  });
  await audit(c, "duplicate", "quotation", saved.quote.id, current.number);
  return saved;
}

function balanceOf(totals: CalcResult, paid: number, credited: number) {
  return totals.grandCents - totals.withholdingCents - totals.withholdingVatCents - paid - credited;
}

async function paidMaps(c: Ctx) {
  const payments = await c.sql<Row>`select invoice_id, amount_cents from payments where company_id = ${c.companyId} and status = 'posted'`;
  const credits = await c.sql<Row>`select invoice_id, amount_cents from credit_notes where company_id = ${c.companyId} and status = 'issued'`;
  const paid = new Map<string, number>();
  const credited = new Map<string, number>();
  for (const row of payments) paid.set(s(row, "invoice_id"), (paid.get(s(row, "invoice_id")) ?? 0) + n(row, "amount_cents"));
  for (const row of credits) credited.set(s(row, "invoice_id"), (credited.get(s(row, "invoice_id")) ?? 0) + n(row, "amount_cents"));
  return { paid, credited };
}

function mapInvoice(row: Row, paid = 0, credited = 0): Invoice {
  const totals = asTotals(s(row, "totals_json"));
  return {
    id: s(row, "id"),
    number: s(row, "number"),
    kind: s(row, "kind"),
    status: s(row, "status"),
    division: divisionOf(s(row, "division")),
    clientId: s(row, "client_id"),
    contactId: s(row, "contact_id"),
    quoteId: s(row, "quote_id"),
    jobId: s(row, "job_id"),
    projectTitle: s(row, "project_title"),
    lpoNumber: s(row, "lpo_number"),
    deliveryNoteNumber: s(row, "delivery_note_number"),
    docDate: s(row, "doc_date"),
    dueDate: s(row, "due_date"),
    vatMode: s(row, "vat_mode") === "inclusive" ? "inclusive" : s(row, "vat_mode") === "exempt" ? "exempt" : "exclusive",
    discountKind: (["percent", "fixed"].includes(s(row, "discount_kind")) ? s(row, "discount_kind") : "none") as DiscountKind,
    discountValue: n(row, "discount_value"),
    lines: asLines(s(row, "lines_json")),
    totals,
    terms: s(row, "terms"),
    preparedBy: s(row, "prepared_by"),
    approvedByName: s(row, "approved_by_name"),
    etimsControl: s(row, "etims_control"),
    etimsQr: s(row, "etims_qr"),
    etimsProvider: s(row, "etims_provider"),
    voidReason: s(row, "void_reason"),
    clientName: s(row, "client_name"),
    clientLogoUrl: s(row, "client_logo_url") || undefined,
    quoteNumber: s(row, "quote_number"),
    paidCents: paid,
    creditedCents: credited,
    balanceCents: balanceOf(totals, paid, credited),
    breakdownDisplayMode: (s(row, "breakdown_display_mode") || "summary") as "detailed" | "summary",
    showUnitPrice: row.show_unit_price == null ? true : b(row, "show_unit_price"),
    showLineTotal: row.show_line_total == null ? true : b(row, "show_line_total"),
  };
}

async function refreshInvoiceStatus(c: Ctx, invoice: Invoice) {
  if (invoice.status === "draft" || invoice.status === "void" || invoice.kind === "proforma") return invoice.status;
  const today = todayNairobi();
  const balance = invoice.balanceCents ?? 0;
  const paid = (invoice.paidCents ?? 0) + (invoice.creditedCents ?? 0);
  let status = "issued";
  if (balance <= 0) status = "paid";
  else if (invoice.dueDate && invoice.dueDate < today) status = "overdue";
  else if (paid > 0) status = "partial";
  if (status !== invoice.status) {
    await c.sql`update invoices set status = ${status}, updated_at = now()
      where id = ${invoice.id} and company_id = ${c.companyId}`;
  }
  return status;
}

export async function listJobs(userId: string) {
  const c = await contextFor(userId);
  assertOperationsRead(c.effectivePermissions);
  const rows = await c.sql<Row>`select j.*, cl.name as client_name, q.number as quote_number from jobs j
    left join clients cl on cl.id = j.client_id left join quotations q on q.id = j.quote_id
    where j.company_id = ${c.companyId} order by j.updated_at desc`;
  return rows.map((row) => ({
    id: s(row, "id"),
    number: s(row, "number"),
    title: s(row, "title"),
    stage: s(row, "stage"),
    division: s(row, "division"),
    clientName: s(row, "client_name"),
    deadline: s(row, "deadline"),
    priority: s(row, "priority"),
    assignee: s(row, "assignee"),
    lpoNumber: s(row, "lpo_number"),
    quoteNumber: s(row, "quote_number"),
  }));
}

export async function getJob(userId: string, jobId: string) {
  const c = await contextFor(userId);
  assertOperationsRead(c.effectivePermissions);
  return getJobForContext(userId, c, jobId);
}

async function getJobForContext(userId: string, c: Ctx, jobId: string) {
  const row = (
    await c.sql<Row>`select j.*, cl.name as client_name, q.number as quote_number from jobs j
      left join clients cl on cl.id = j.client_id left join quotations q on q.id = j.quote_id
      where j.company_id = ${c.companyId} and j.id = ${jobId}`
  )[0];
  if (!row) throw new Error("Job not found.");
  const job: Job = {
    id: s(row, "id"),
    number: s(row, "number"),
    quoteId: s(row, "quote_id"),
    clientId: s(row, "client_id"),
    division: divisionOf(s(row, "division")),
    title: s(row, "title"),
    lpoNumber: s(row, "lpo_number"),
    stage: s(row, "stage"),
    deadline: s(row, "deadline"),
    priority: s(row, "priority"),
    assignee: s(row, "assignee"),
    notes: s(row, "notes"),
    artworkApproved: b(row, "artwork_approved"),
    artworkApprovedAt: s(row, "artwork_approved_at"),
    measurements: s(row, "measurements"),
    paymentDueDate: s(row, "payment_due_date") || undefined,
    isTender: b(row, "is_tender"),
    clientName: s(row, "client_name"),
    clientLogoUrl: s(row, "client_logo_url") || undefined,
    quoteNumber: s(row, "quote_number"),
  };
  const readinessItems = (
    await c.sql<Row>`select item.*,
        coalesce(nullif(applicability_actor.name, ''), '') as applicability_updated_by_name,
        coalesce(nullif(progress_actor.name, ''), '') as progress_updated_by_name
      from job_readiness_items item
      left join "user" applicability_actor on applicability_actor.id = item.applicability_updated_by
      left join "user" progress_actor on progress_actor.id = item.progress_updated_by
      where item.company_id = ${c.companyId} and item.job_id = ${jobId} and item.archived_at is null
      order by item.created_at, item.id`
  ).map((item): JobReadinessItem => ({
    id: s(item, "id"),
    jobId,
    label: s(item, "label"),
    applicability: parseJobReadinessApplicability(s(item, "applicability")),
    progress: parseJobReadinessProgress(s(item, "progress")),
    notes: s(item, "notes"),
    applicabilityUpdatedByName: s(item, "applicability_updated_by_name"),
    progressUpdatedByName: s(item, "progress_updated_by_name"),
    applicabilityUpdatedAt: s(item, "applicability_updated_at"),
    progressUpdatedAt: s(item, "progress_updated_at"),
  }));
  const artworkRevisions = (
    await c.sql<Row>`select revision.*, file.filename as file_name,
        coalesce(nullif(submitted_actor.name, ''), '') as submitted_by_name,
        coalesce(nullif(decided_actor.name, ''), '') as decided_by_name
      from job_artwork_revisions revision
      left join files file on file.id = revision.file_id and file.company_id = revision.company_id
      left join "user" submitted_actor on submitted_actor.id = revision.submitted_by
      left join "user" decided_actor on decided_actor.id = revision.decided_by
      where revision.company_id = ${c.companyId} and revision.job_id = ${jobId}
      order by revision.submitted_at, revision.id`
  ).map((revision): JobArtworkRevision => ({
    id: s(revision, "id"),
    jobId,
    revision: s(revision, "revision"),
    fileId: s(revision, "file_id"),
    fileName: s(revision, "file_name"),
    externalUrl: s(revision, "external_url"),
    decision: parseJobArtworkDecision(s(revision, "decision")),
    decisionNote: s(revision, "decision_note"),
    isCurrent: b(revision, "is_current"),
    submittedByName: s(revision, "submitted_by_name"),
    decidedByName: s(revision, "decided_by_name"),
    submittedAt: s(revision, "submitted_at"),
    decidedAt: s(revision, "decided_at"),
  }));
  const artworkFiles = await listFiles(userId, "job", jobId);
  const deliveries = await c.sql<Row>`select id, number, status, doc_date from delivery_notes where job_id = ${jobId} and company_id = ${c.companyId} order by created_at desc`;
  const jobCards = (
    await c.sql<Row>`select id, number, status, doc_date, pricing_mode, client_signature, date_work_ready
      from job_cards where job_id = ${jobId} and company_id = ${c.companyId} order by created_at desc`
  ).map((jc) => ({
    id: s(jc, "id"),
    number: s(jc, "number"),
    status: s(jc, "status"),
    docDate: s(jc, "doc_date"),
    pricingMode: s(jc, "pricing_mode"),
    hasSignature: Boolean(s(jc, "client_signature")),
    dateWorkReady: s(jc, "date_work_ready"),
  }));
  const invoices = (
    await c.sql<Row>`select id, number, kind, status, totals_json, due_date, doc_date
      from invoices where job_id = ${jobId} and company_id = ${c.companyId} order by created_at desc`
  ).map((inv) => {
    const totals = asTotals(s(inv, "totals_json"));
    return {
      id: s(inv, "id"),
      number: s(inv, "number"),
      kind: s(inv, "kind"),
      status: s(inv, "status"),
      grandCents: hasPermission(c.effectivePermissions, "viewFinancials") ? totals.grandCents : 0,
      docDate: s(inv, "doc_date"),
      dueDate: s(inv, "due_date"),
    };
  });
  const expenses = (await c.sql<Row>`select * from expenses where job_id = ${jobId} and company_id = ${c.companyId} order by spent_on`).map(
    (e): Expense => ({
      id: s(e, "id"),
      jobId,
      category: s(e, "category"),
      description: s(e, "description"),
      amountCents: n(e, "amount_cents"),
      spentOn: s(e, "spent_on"),
    }),
  );
  const purchases = await c.sql<Row>`select p.*, s.name as supplier_name from purchases p left join suppliers s on s.id = p.supplier_id
    where p.company_id = ${c.companyId} and p.job_id = ${jobId}`;
  const qualityChecks = (
    await c.sql<Row>`select qc.*, coalesce(nullif(actor.name, ''), '') as recorded_by_name
      from job_quality_checks qc
      left join "user" actor on actor.id = qc.recorded_by
      where qc.company_id = ${c.companyId} and qc.job_id = ${jobId}
      order by qc.recorded_at, qc.id`
  ).map((qualityCheck): JobQualityCheck => ({
    id: s(qualityCheck, "id"),
    jobId,
    checkPoint: s(qualityCheck, "check_point"),
    outcome: parseJobQualityOutcome(s(qualityCheck, "outcome")),
    notes: s(qualityCheck, "notes"),
    recordedByName: s(qualityCheck, "recorded_by_name"),
    recordedAt: s(qualityCheck, "recorded_at"),
    updatedAt: s(qualityCheck, "updated_at"),
  }));
  let profit: {
    revenueCents: number;
    estimatedCostCents: number;
    actualCostCents: number;
    costCents: number;
    profitCents: number;
  } | null = null;
  if (hasPermission(c.effectivePermissions, "viewCosts")) {
    const quote = job.quoteId ? await quoteById(c, job.quoteId).catch(() => null) : null;
    const inv = await c.sql<Row>`select totals_json, status, kind from invoices where company_id = ${c.companyId} and job_id = ${jobId}`;
    const revenue = inv
      .filter((r) => !["draft", "void"].includes(s(r, "status")) && s(r, "kind") !== "proforma")
      .reduce((sum, r) => sum + asTotals(s(r, "totals_json")).taxableNetCents, 0);
    const actualCost = expenses.reduce((sum, e) => sum + e.amountCents, 0)
      + purchases
        .filter((p) => s(p, "status") !== "void")
        .reduce((sum, p) => sum + n(p, "amount_cents"), 0);
    const estimatedCost = quote?.totals?.costCents ?? 0;
    const cost = estimatedCost + actualCost;
    profit = {
      revenueCents: revenue,
      estimatedCostCents: estimatedCost,
      actualCostCents: actualCost,
      costCents: cost,
      profitCents: revenue - cost,
    };
  }
  return {
    job,
    readinessItems,
    qualityChecks,
    artworkRevisions,
    artworkFiles,
    deliveries: deliveries.map((d) => ({ id: s(d, "id"), number: s(d, "number"), status: s(d, "status"), docDate: s(d, "doc_date") })),
    jobCards,
    invoices: hasPermission(c.effectivePermissions, "viewFinancials") ? invoices : [],
    expenses: hasPermission(c.effectivePermissions, "viewCosts") ? expenses : [],
    purchases: purchases.map((p) => ({
      id: s(p, "id"),
      number: s(p, "number"),
      description: s(p, "description"),
      amountCents: hasPermission(c.effectivePermissions, "viewCosts") ? n(p, "amount_cents") : 0,
      supplierName: s(p, "supplier_name"),
    })),
    profit,
    remaining: await remainingForJob(c, jobId),
  };
}

async function remainingForJob(c: Ctx, jobId: string): Promise<DeliveryLine[]> {
  const job = (await c.sql<Row>`select quote_id from jobs where id = ${jobId} and company_id = ${c.companyId}`)[0];
  if (!job || !s(job, "quote_id")) return [];
  const quote = await quoteById(c, s(job, "quote_id")).catch(() => null);
  if (!quote) return [];
  const included = new Set(quote.totals.lines.filter((line) => line.included).map((line) => line.id));
  const allocationRows = await c.sql<Row>`select source_line_id, qty_milli
    from quote_allocations
    where company_id = ${c.companyId} and quote_id = ${quote.id}
      and child_type = 'job' and child_id = ${jobId}`;
  const jobAllocations = new Map<string, number>();
  for (const row of allocationRows) {
    const sourceLineId = s(row, "source_line_id");
    jobAllocations.set(sourceLineId, (jobAllocations.get(sourceLineId) ?? 0) + n(row, "qty_milli"));
  }
  const notes = await c.sql<Row>`select lines_json from delivery_notes where job_id = ${jobId} and company_id = ${c.companyId} and status <> 'void'`;
  const used = new Map<string, number>();
  for (const note of notes) {
    const lines = j<DeliveryLine[]>(s(note, "lines_json"), []);
    for (const line of lines) used.set(line.sourceLineId, (used.get(line.sourceLineId) ?? 0) + int(line.qtyMilli));
  }
  return quote.lines
    .filter((line) => included.has(line.id))
    .map((line) => {
      const quantities = remainingJobLineQuantity(
        line.qtyMilli,
        allocationRows.length > 0 ? jobAllocations.get(line.id) ?? 0 : undefined,
        used.get(line.id) ?? 0,
      );
      return {
        id: line.id,
        sourceLineId: line.id,
        description: [line.description, line.spec].filter(Boolean).join(" — "),
        orderedMilli: quantities.orderedMilli,
        qtyMilli: quantities.qtyMilli,
        sectionTitle: line.sectionTitle || undefined,
      };
    });
}

async function quoteCommittedQuantities(c: Ctx, quoteId: string): Promise<Map<string, number>> {
  const committed = new Map<string, number>();
  const allocations = await c.sql<Row>`select source_line_id, qty_milli
    from quote_allocations
    where company_id = ${c.companyId} and quote_id = ${quoteId} and child_type = 'job'`;
  for (const row of allocations) {
    const sourceLineId = s(row, "source_line_id");
    committed.set(sourceLineId, (committed.get(sourceLineId) ?? 0) + n(row, "qty_milli"));
  }
  const directDeliveries = await c.sql<Row>`select lines_json from delivery_notes
    where company_id = ${c.companyId} and source_quote_id = ${quoteId}
      and coalesce(job_id, '') = '' and status <> 'void'`;
  for (const row of directDeliveries) {
    for (const line of j<DeliveryLine[]>(s(row, "lines_json"), [])) {
      const sourceLineId = clip(line.sourceLineId, 80);
      if (sourceLineId) {
        committed.set(sourceLineId, (committed.get(sourceLineId) ?? 0) + Math.max(0, int(line.qtyMilli)));
      }
    }
  }
  return committed;
}

async function withQuoteLock<T>(
  c: Ctx,
  quoteId: string,
  operation: (lockedContext: Ctx) => Promise<T>,
): Promise<T> {
  if (!c.sql.transaction) throw new Error("Database transactions are unavailable.");
  return c.sql.transaction(async (sql) => {
    const lockedContext = { ...c, sql };
    const quote = (
      await sql<Row>`select id from quotations
        where id = ${quoteId} and company_id = ${c.companyId}
        for update`
    )[0];
    if (!quote) throw new Error("Quotation not found.");
    return operation(lockedContext);
  });
}

export async function openJob(
  userId: string,
  quoteId: string,
  lpoNumber: string,
  title?: string,
  allocations?: { sourceLineId: string; qtyMilli: number }[],
) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const jobId = await withQuoteLock(c, quoteId, async (lockedContext) => {
    const quote = await quoteById(lockedContext, quoteId);
    if (quote.status !== "approved" && quote.status !== "accepted") {
      throw new Error("Approve or have the client accept the quotation before opening a job.");
    }
    const includedLines = quote.lines.filter((line) => {
      const summaryLine = quote.totals.lines.find((totalLine) => totalLine.id === line.id);
      return summaryLine ? summaryLine.included : true;
    });
    const allocated = await quoteCommittedQuantities(lockedContext, quote.id);
    const requested = allocations?.length
      ? allocations
      : includedLines.map((line) => ({
          sourceLineId: line.id,
          qtyMilli: Math.max(0, line.qtyMilli - (allocated.get(line.id) ?? 0)),
        }));
    assertQuoteSplitAllocation(
      includedLines.map((line) => ({
        id: line.id,
        description: line.description,
        qtyMilli: line.qtyMilli,
      })),
      Object.fromEntries(allocated.entries()),
      requested,
    );
    const createdJobId = id();
    const number = await nextNumber(lockedContext.sql, c.companyId, c.company.jobPrefix);
    await lockedContext.sql`insert into jobs (id, company_id, number, quote_id, client_id, division, title, lpo_number, stage, priority, assignee, notes)
      values (${createdJobId}, ${c.companyId}, ${number}, ${quoteId}, ${quote.clientId}, ${quote.division}, ${clip(title, 200) || quote.projectTitle || quote.number},
        ${clip(lpoNumber, 80)}, ${"Approved"}, ${"normal"}, ${c.userName}, ${""})`;
    for (const item of requested) {
      const sourceLineId = clip(item.sourceLineId, 80);
      const qtyMilli = Math.max(0, int(item.qtyMilli));
      if (!sourceLineId || qtyMilli <= 0) continue;
      await lockedContext.sql`insert into quote_allocations (
        id, company_id, quote_id, child_type, child_id, source_line_id, qty_milli
      ) values (
        ${id()}, ${c.companyId}, ${quote.id}, ${"job"}, ${createdJobId}, ${sourceLineId}, ${qtyMilli}
      )`;
    }
    await audit(lockedContext, "create", "job", createdJobId, number);
    return createdJobId;
  });
  return getJob(userId, jobId);
}

async function reviewOpenJobImportInContext(c: Ctx, input: unknown) {
  const candidates = validateOpenJobImportPayload(input);
  const clients = await c.sql<Row>`select id, name from clients where company_id = ${c.companyId}`;
  const quoteRows = await c.sql<Row>`
    select q.id, q.client_id, q.client_ref, q.number, q.lines_json, q.totals_json,
      (
        exists (
          select 1 from jobs j
          where j.company_id = q.company_id and j.quote_id = q.id
        )
        or exists (
          select 1 from quote_allocations allocation
          where allocation.company_id = q.company_id and allocation.quote_id = q.id
        )
        or exists (
          select 1 from delivery_notes delivery
          where delivery.company_id = q.company_id and delivery.source_quote_id = q.id
            and delivery.status <> 'void'
        )
      ) as occupied
    from quotations q
    where q.company_id = ${c.companyId} and q.is_template = false
  `;
  const existingJobs = await c.sql<Row>`
    select migration_source_ref from jobs
    where company_id = ${c.companyId} and btrim(migration_source_ref) <> ''
  `;
  const quotes = quoteRows.map((row) => {
    const lines = asLines(s(row, "lines_json"));
    const included = new Set(
      asTotals(s(row, "totals_json"))
        .lines.filter((line) => line.included)
        .map((line) => line.id),
    );
    return {
      id: s(row, "id"),
      clientId: s(row, "client_id"),
      clientRef: s(row, "client_ref"),
      number: s(row, "number"),
      lineCount: lines.filter((line) => included.has(line.id) && line.qtyMilli > 0).length,
      occupied: b(row, "occupied"),
    };
  });
  return reviewOpenJobImport(
    candidates,
    clients.map((row) => ({ id: s(row, "id"), name: s(row, "name") })),
    quotes,
    existingJobs.map((row) => s(row, "migration_source_ref")),
  );
}

export async function previewOpenJobImport(userId: string, input: unknown) {
  const c = await contextFor(userId);
  assertPricingWrite(c.effectivePermissions);
  assertOperationsWrite(c.effectivePermissions);
  return reviewOpenJobImportInContext(c, input);
}

export async function importOpenJobs(userId: string, input: unknown) {
  const c = await contextFor(userId);
  assertPricingWrite(c.effectivePermissions);
  assertOperationsWrite(c.effectivePermissions);
  const reviewed = await reviewOpenJobImportInContext(c, input);
  if (!c.sql.transaction) throw new Error("Database transactions are unavailable.");
  return c.sql.transaction(async (sql) => {
    const lockedContext = { ...c, sql };
    const quoteIds = reviewed
      .filter((row) => row.status === "ready")
      .map((row) => row.matchedQuote?.id)
      .filter((quoteId): quoteId is string => Boolean(quoteId));
    for (const quoteId of [...new Set(quoteIds)].sort()) {
      await sql<Row>`select id from quotations
      where id = ${quoteId} and company_id = ${c.companyId}
      for update`;
    }
    const results: {
      rowNumber: number;
      status: "imported" | "duplicate" | "invalid" | "failed" | "not_attempted";
      message: string;
      jobId?: string;
      jobNumber?: string;
    }[] = reviewed.map((row) => ({
      rowNumber: row.rowNumber,
      status:
        row.status === "invalid"
          ? "invalid"
          : row.status === "duplicate"
            ? "duplicate"
            : "not_attempted",
      message:
        row.status === "invalid"
          ? row.issues.join(" ")
          : row.status === "duplicate"
            ? (row.duplicateReason ?? "Job source reference already exists.")
            : "Not attempted.",
    }));

    for (let index = 0; index < reviewed.length; index += 1) {
      const row = reviewed[index];
      if (row.status !== "ready") continue;
      let savepointOpen = false;
      try {
        const clientId = row.resolvedClientId;
        const quoteId = row.matchedQuote?.id;
        if (!clientId || !quoteId) {
          results[index] = {
            rowNumber: row.rowNumber,
            status: "invalid",
            message: "Client or source quotation could not be matched; preview the batch again.",
          };
          continue;
        }

        const quote = await quoteById(lockedContext, quoteId);
        const sourceQuoteRef = row.values.sourceQuoteRef.trim().toLowerCase().replace(/\s+/g, " ");
        const matchedQuoteRef = quote.clientRef.trim().toLowerCase().replace(/\s+/g, " ");
        if (quote.clientId !== clientId || matchedQuoteRef !== sourceQuoteRef) {
          results[index] = {
            rowNumber: row.rowNumber,
            status: "invalid",
            message: "The source quotation changed before import; preview the batch again.",
          };
          continue;
        }

        const existingJob = (
          await lockedContext.sql<Row>`
          select id from jobs where company_id = ${c.companyId} and quote_id = ${quoteId} limit 1
        `
        )[0];
        const existingAllocation = (
          await lockedContext.sql<Row>`
          select id from quote_allocations where company_id = ${c.companyId} and quote_id = ${quoteId} limit 1
        `
        )[0];
        const existingDelivery = (
          await lockedContext.sql<Row>`
          select id from delivery_notes
          where company_id = ${c.companyId} and source_quote_id = ${quoteId} and status <> 'void'
          limit 1
        `
        )[0];
        const existingSource = (
          await lockedContext.sql<Row>`
          select id from jobs
          where company_id = ${c.companyId}
            and lower(regexp_replace(btrim(migration_source_ref), '[[:space:]]+', ' ', 'g')) =
              ${row.values.sourceJobRef.trim().toLowerCase().replace(/\s+/g, " ")}
          limit 1
        `
        )[0];
        if (existingJob || existingAllocation || existingDelivery || existingSource) {
          results[index] = {
            rowNumber: row.rowNumber,
            status: "duplicate",
            message: existingSource
              ? "Source job reference already exists."
              : "The source quotation gained linked work after preview; review it before importing.",
          };
          continue;
        }

        const included = new Set(
          quote.totals.lines.filter((line) => line.included).map((line) => line.id),
        );
        const allocations = quote.lines
          .filter((line) => included.has(line.id) && line.qtyMilli > 0)
          .map((line) => ({ sourceLineId: line.id, qtyMilli: line.qtyMilli }));
        if (allocations.length === 0) {
          results[index] = {
            rowNumber: row.rowNumber,
            status: "invalid",
            message: "The source quotation has no included lines to allocate.",
          };
          continue;
        }

        const jobId = id();
        await sql.query("SAVEPOINT open_job_import_row");
        savepointOpen = true;
        const number = await nextNumber(lockedContext.sql, c.companyId, c.company.jobPrefix);
        const migrationNotes = [
          `Migration source job: ${row.values.sourceJobRef}.`,
          `Source stage: ${row.values.sourceStage}.`,
          row.values.assignee ? `Source assignee: ${row.values.assignee}.` : "",
          row.values.notes ? `Source notes: ${row.values.notes}` : "",
          "Imported On Hold for reconciliation. The source stage and assignee are context only; verify this job before releasing it to work.",
        ]
          .filter(Boolean)
          .join("\n");
        await insertImportedJobWithAllocations(lockedContext.sql, {
          id: jobId,
          companyId: c.companyId,
          number,
          quoteId,
          clientId,
          division: quote.division,
          title: row.values.title,
          lpoNumber: row.values.lpoNumber,
          deadline: row.values.deadline || null,
          priority: row.values.priority,
          assignee: c.userName,
          notes: migrationNotes,
          sourceReference: row.values.sourceJobRef,
          allocations: allocations.map((allocation) => ({
            ...allocation,
            id: id(),
          })),
        });
        await audit(
          lockedContext,
          "create",
          "job",
          jobId,
          `${number} · migrated ${row.values.sourceJobRef}`,
        );
        await sql.query("RELEASE SAVEPOINT open_job_import_row");
        savepointOpen = false;
        results[index] = {
          rowNumber: row.rowNumber,
          status: "imported",
          message: "Created On Hold with quotation line allocations for reconciliation.",
          jobId,
          jobNumber: number,
        };
      } catch (error) {
        if (savepointOpen) {
          await sql.query("ROLLBACK TO SAVEPOINT open_job_import_row");
          await sql.query("RELEASE SAVEPOINT open_job_import_row");
        }
        const code =
          error && typeof error === "object" && "code" in error && typeof error.code === "string"
            ? error.code
            : "";
        if (code === "23505") {
          results[index] = {
            rowNumber: row.rowNumber,
            status: "duplicate",
            message:
              "A matching migration source or quotation was saved concurrently; preview again.",
          };
          continue;
        }
        results[index] = {
          rowNumber: row.rowNumber,
          status: "failed",
          message: "The save failed. Import stopped; review Jobs and Quotations before retrying.",
        };
        for (let remaining = index + 1; remaining < reviewed.length; remaining += 1) {
          if (reviewed[remaining].status === "ready") {
            results[remaining] = {
              rowNumber: reviewed[remaining].rowNumber,
              status: "not_attempted",
              message: "Not attempted because an earlier job failed.",
            };
          }
        }
        break;
      }
    }

    return {
      results,
      importedCount: results.filter((result) => result.status === "imported").length,
    };
  });
}

export async function createDirectJob(
  userId: string,
  input: {
    clientId: string;
    title: string;
    division?: "branding" | "signage";
    lpoNumber?: string;
    deadline?: string;
    priority?: string;
    assignee?: string;
    notes?: string;
    isTender?: boolean;
    paymentDueDate?: string;
  }
) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const clientId = must(input.clientId, "Client", 80);
  const title = must(input.title, "Job Title", 200);
  const client = (await c.sql<Row>`select id from clients where id = ${clientId} and company_id = ${c.companyId}`)[0];
  if (!client) throw new Error("Client not found.");

  const jobId = id();
  const number = await nextNumber(c.sql, c.companyId, c.company.jobPrefix);
  const division = divisionOf(input.division);
  const deadline = dateOrNull(clip(input.deadline, 10));
  const paymentDueDate = dateOrNull(clip(input.paymentDueDate, 10));
  const isTender = Boolean(input.isTender);

  await c.sql`insert into jobs (
    id, company_id, number, quote_id, client_id, division, title, lpo_number, stage, deadline, priority, assignee, notes, is_tender, payment_due_date
  ) values (
    ${jobId}, ${c.companyId}, ${number}, ${""}, ${clientId}, ${division}, ${title},
    ${clip(input.lpoNumber, 80)}, ${"Approved"}, ${deadline}, ${clip(input.priority, 20) || "normal"},
    ${clip(input.assignee, 120) || c.userName}, ${clip(input.notes, 4000)}, ${isTender}, ${paymentDueDate}
  )`;
  await audit(c, "create", "job", jobId, number);
  return getJob(userId, jobId);
}

export async function updateJob(userId: string, input: Partial<Job> & { id: string }) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const jobId = must(input.id, "Job", 80);
  const current = (
    await c.sql<Row>`select * from jobs where id = ${jobId} and company_id = ${c.companyId}`
  )[0];
  if (!current) throw new Error("Job not found.");

  const stage = resolveJobStage(input.stage, s(current, "stage"));
  const approved = b(current, "artwork_approved");
  if (input.artworkApproved !== undefined && Boolean(input.artworkApproved) !== approved) {
    throw new Error("Record artwork approval on the current artwork revision.");
  }
  const artworkApprovedAt = approved ? s(current, "artwork_approved_at") : "";
  const isTender = input.isTender === undefined ? b(current, "is_tender") : Boolean(input.isTender);
  await c.sql`update jobs set stage = ${stage},
    lpo_number = ${clip(input.lpoNumber ?? s(current, "lpo_number"), 80)},
    deadline = ${dateOrNull(clip(input.deadline ?? s(current, "deadline"), 10))},
    priority = ${clip(input.priority ?? s(current, "priority"), 20) || "normal"},
    assignee = ${clip(input.assignee ?? s(current, "assignee"), 120)},
    notes = ${clip(input.notes ?? s(current, "notes"), 4000)},
    artwork_approved = ${approved}, artwork_approved_at = ${artworkApprovedAt},
    measurements = ${clip(input.measurements ?? s(current, "measurements"), 4000)},
    is_tender = ${isTender},
    payment_due_date = ${dateOrNull(clip(input.paymentDueDate ?? s(current, "payment_due_date"), 10))},
    updated_at = now()
    where id = ${jobId} and company_id = ${c.companyId}`;
  await audit(c, "update", "job", jobId, stage);
  if (stage === "Completed" && s(current, "stage") !== "Completed") {
    await queuePushEvent(c.companyId, {
      type: "job_completed",
      recordId: jobId,
      targetPath: `/jobs/${encodeURIComponent(jobId)}`,
    });
  }
  return getJob(userId, jobId);
}

export async function createJobReadinessItem(userId: string, input: { jobId: string; label: string }) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const jobId = must(input.jobId, "Job", 80);
  const label = must(input.label, "Readiness item", 120);
  const job = (
    await c.sql<Row>`select id from jobs where id = ${jobId} and company_id = ${c.companyId}`
  )[0];
  if (!job) throw new Error("Job not found.");

  const itemId = id();
  await c.sql`insert into job_readiness_items (
    id, company_id, job_id, label, created_by, progress_updated_by
  ) values (${itemId}, ${c.companyId}, ${jobId}, ${label}, ${c.userId}, ${c.userId})`;
  await audit(c, "create", "job_readiness_item", itemId, label);
  return getJob(userId, jobId);
}

export async function updateJobReadinessItem(
  userId: string,
  input: {
    jobId: string;
    id: string;
    label?: string;
    applicability?: unknown;
    progress?: unknown;
    notes?: string;
  },
) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const jobId = must(input.jobId, "Job", 80);
  const itemId = must(input.id, "Readiness item", 80);
  const current = (
    await c.sql<Row>`select * from job_readiness_items
      where id = ${itemId} and company_id = ${c.companyId}
        and job_id = ${jobId} and archived_at is null`
  )[0];
  if (!current) throw new Error("Job-readiness item not found.");

  const currentApplicability = parseJobReadinessApplicability(s(current, "applicability"));
  const currentProgress = parseJobReadinessProgress(s(current, "progress"));
  const applicability = input.applicability === undefined
    ? currentApplicability
    : parseJobReadinessApplicability(input.applicability);
  const progress = input.progress === undefined
    ? currentProgress
    : parseJobReadinessProgress(input.progress);
  const applicabilityChanged = applicability !== currentApplicability;
  if (applicabilityChanged) assertCanDecideJobReadiness(c.role);

  const label = input.label === undefined ? s(current, "label") : must(input.label, "Readiness item", 120);
  const notes = input.notes === undefined ? s(current, "notes") : clip(input.notes, 1000);
  const labelChanged = label !== s(current, "label");
  const progressChanged = progress !== currentProgress;
  const notesChanged = notes !== s(current, "notes");
  if (progressChanged) assertCanRecordJobReadinessProgress(applicability);
  if (!applicabilityChanged && !progressChanged && !labelChanged && !notesChanged) {
    throw new Error("No job-readiness changes were provided.");
  }

  await c.sql`update job_readiness_items set
    label = ${label},
    applicability = ${applicability},
    progress = ${progress},
    notes = ${notes},
    applicability_updated_by = ${applicabilityChanged ? c.userId : s(current, "applicability_updated_by")},
    progress_updated_by = ${progressChanged ? c.userId : s(current, "progress_updated_by")},
    applicability_updated_at = CASE WHEN ${applicabilityChanged} THEN now() ELSE applicability_updated_at END,
    progress_updated_at = CASE WHEN ${progressChanged} THEN now() ELSE progress_updated_at END,
    updated_at = now()
    where id = ${itemId} and company_id = ${c.companyId} and job_id = ${jobId}`;

  const changes = [
    labelChanged ? `Label: ${label}` : "",
    applicabilityChanged ? `Requirement: ${applicability}` : "",
    progressChanged ? `Progress: ${progress}` : "",
    notesChanged ? "Notes updated" : "",
  ].filter(Boolean);
  await audit(c, "update", "job_readiness_item", itemId, changes.join("; "));
  return getJob(userId, jobId);
}

export async function archiveJobReadinessItem(userId: string, input: { jobId: string; id: string }) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  assertCanDecideJobReadiness(c.role);
  const jobId = must(input.jobId, "Job", 80);
  const itemId = must(input.id, "Readiness item", 80);
  const current = (
    await c.sql<Row>`select label from job_readiness_items
      where id = ${itemId} and company_id = ${c.companyId}
        and job_id = ${jobId} and archived_at is null`
  )[0];
  if (!current) throw new Error("Job-readiness item not found.");

  await c.sql`update job_readiness_items
    set archived_at = now(), archived_by = ${c.userId}, updated_at = now()
    where id = ${itemId} and company_id = ${c.companyId} and job_id = ${jobId}`;
  await audit(c, "archive", "job_readiness_item", itemId, s(current, "label"));
  return getJob(userId, jobId);
}

export async function createJobArtworkRevision(
  userId: string,
  input: { jobId: string; revision: string; fileId?: string; externalUrl?: string },
) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const jobId = must(input.jobId, "Job", 80);
  const revision = must(input.revision, "Artwork revision", 80);
  const fileId = clip(input.fileId, 80);
  const externalUrl = clip(input.externalUrl, 1200);
  validateArtworkRevisionReference(fileId, externalUrl);

  const job = (
    await c.sql<Row>`select id from jobs where id = ${jobId} and company_id = ${c.companyId}`
  )[0];
  if (!job) throw new Error("Job not found.");
  if (fileId) {
    const file = (
      await c.sql<Row>`select id from files
        where id = ${fileId} and company_id = ${c.companyId}
          and entity = 'job' and entity_id = ${jobId}`
    )[0];
    if (!file) throw new Error("Choose an attachment already linked to this job.");
  }
  const duplicate = (
    await c.sql<Row>`select id from job_artwork_revisions
      where company_id = ${c.companyId} and job_id = ${jobId} and revision = ${revision}`
  )[0];
  if (duplicate) throw new Error("That artwork revision already exists for this job.");

  const revisionId = id();
  await c.sql`
    with previous as (
      update job_artwork_revisions set is_current = false
      where company_id = ${c.companyId} and job_id = ${jobId} and is_current
      returning id
    )
    insert into job_artwork_revisions (
      id, company_id, job_id, revision, file_id, external_url, submitted_by
    ) values (
      ${revisionId}, ${c.companyId}, ${jobId}, ${revision}, ${fileId}, ${externalUrl}, ${c.userId}
    )`;
  await c.sql`update jobs set artwork_approved = false, artwork_approved_at = '', updated_at = now()
    where id = ${jobId} and company_id = ${c.companyId}`;
  await audit(c, "create", "job_artwork_revision", revisionId, `${revision} submitted for internal review`);
  return getJob(userId, jobId);
}

export async function decideJobArtworkRevision(
  userId: string,
  input: { jobId: string; revisionId: string; decision: unknown; decisionNote?: string },
) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  assertCanDecideJobArtwork(c.role);
  const jobId = must(input.jobId, "Job", 80);
  const revisionId = must(input.revisionId, "Artwork revision", 80);
  const decision: JobArtworkDecision = parseJobArtworkDecision(input.decision);
  const decisionNote = clip(input.decisionNote, 1000);
  const decidedAt = decision === "pending" ? null : new Date().toISOString();
  const decidedBy = decision === "pending" ? "" : c.userId;
  const approvedAt = decision === "approved" ? todayNairobi() : "";

  const updated = await c.sql<Row>`update job_artwork_revisions set
      decision = ${decision},
      decision_note = ${decisionNote},
      decided_by = ${decidedBy},
      decided_at = ${decidedAt}
    where id = ${revisionId} and company_id = ${c.companyId}
      and job_id = ${jobId} and is_current
    returning id`;
  if (!updated.length) throw new Error("Current artwork revision not found.");

  await c.sql`update jobs set
      artwork_approved = ${decision === "approved"},
      artwork_approved_at = ${approvedAt},
      updated_at = now()
    where id = ${jobId} and company_id = ${c.companyId}`;
  await audit(c, "update", "job_artwork_revision", revisionId, `Internal decision: ${decision}${decisionNote ? ` — ${decisionNote}` : ""}`);
  return getJob(userId, jobId);
}

export async function createJobQualityCheck(
  userId: string,
  input: { jobId: string; checkPoint: string },
) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const jobId = must(input.jobId, "Job", 80);
  const checkPoint = must(input.checkPoint, "Quality check point", 200);
  const job = (
    await c.sql<Row>`select id from jobs where id = ${jobId} and company_id = ${c.companyId}`
  )[0];
  if (!job) throw new Error("Job not found.");
  const checkId = id();
  await c.sql`insert into job_quality_checks (
    id, company_id, job_id, check_point, recorded_by
  ) values (${checkId}, ${c.companyId}, ${jobId}, ${checkPoint}, ${c.userId})`;
  await audit(c, "create", "job_quality_check", checkId, checkPoint);
  return getJob(userId, jobId);
}

export async function updateJobQualityCheck(
  userId: string,
  input: { jobId: string; id: string; checkPoint?: string; outcome?: unknown; notes?: string },
) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const jobId = must(input.jobId, "Job", 80);
  const checkId = must(input.id, "Quality check", 80);
  const current = (
    await c.sql<Row>`select * from job_quality_checks
      where id = ${checkId} and company_id = ${c.companyId} and job_id = ${jobId}`
  )[0];
  if (!current) throw new Error("Job quality check not found.");
  const checkPoint = input.checkPoint === undefined
    ? s(current, "check_point")
    : must(input.checkPoint, "Quality check point", 200);
  const outcome = input.outcome === undefined
    ? parseJobQualityOutcome(s(current, "outcome"))
    : parseJobQualityOutcome(input.outcome);
  const notes = input.notes === undefined ? s(current, "notes") : clip(input.notes, 2000);
  await c.sql`update job_quality_checks set
      check_point = ${checkPoint},
      outcome = ${outcome},
      notes = ${notes},
      updated_at = now()
    where id = ${checkId} and company_id = ${c.companyId} and job_id = ${jobId}`;
  await audit(
    c,
    "update",
    "job_quality_check",
    checkId,
    `${checkPoint}: ${outcome}${notes ? ` — ${notes}` : ""}`,
  );
  return getJob(userId, jobId);
}

export async function addExpense(userId: string, input: { jobId: string; category: string; description?: string; amountCents: number; spentOn?: string }) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  assertPermission(c.effectivePermissions, "editCosts");
  const jobId = must(input.jobId, "Job", 80);
  const job = (
    await c.sql<Row>`select id from jobs where id = ${jobId} and company_id = ${c.companyId}`
  )[0];
  if (!job) throw new Error("Job not found.");
  const expenseId = id();
  await c.sql`insert into expenses (id, company_id, job_id, category, description, amount_cents, spent_on, created_by)
    values (${expenseId}, ${c.companyId}, ${jobId}, ${must(input.category, "Category", 80)}, ${clip(input.description, 300)},
      ${Math.max(0, int(input.amountCents))}, ${dateOrNull(clip(input.spentOn, 10)) ?? todayNairobi()}, ${c.userId})`;
  await audit(c, "create", "expense", expenseId, jobId);
  return getJob(userId, jobId);
}

export async function listDeliveries(userId: string) {
  const c = await contextFor(userId);
  assertOperationsRead(c.effectivePermissions);
  const rows = await c.sql<Row>`select d.id, d.number, d.status, d.doc_date, d.job_id, d.driver_name, d.driver_phone, d.vehicle_reg, d.dispatched_at, d.signed_name, d.signed_at, cl.name as client_name, j.number as job_number
    from delivery_notes d left join clients cl on cl.id = d.client_id left join jobs j on j.id = d.job_id
    where d.company_id = ${c.companyId} order by d.created_at desc`;
  return rows.map((row) => ({
    id: s(row, "id"),
    number: s(row, "number"),
    status: s(row, "status"),
    docDate: s(row, "doc_date"),
    clientName: s(row, "client_name"),
    jobNumber: s(row, "job_number"),
    jobId: s(row, "job_id"),
    driverName: s(row, "driver_name"),
    driverPhone: s(row, "driver_phone"),
    vehicleReg: s(row, "vehicle_reg"),
    dispatchedAt: s(row, "dispatched_at"),
    signedName: s(row, "signed_name"),
    signedAt: s(row, "signed_at"),
  }));
}

function mapDelivery(row: Row): DeliveryNote {
  return {
    id: s(row, "id"),
    number: s(row, "number"),
    jobId: s(row, "job_id"),
    sourceQuoteId: s(row, "source_quote_id") || undefined,
    sourceQuoteNumber: s(row, "source_quote_number") || undefined,
    clientId: s(row, "client_id"),
    division: divisionOf(s(row, "division")),
    status: s(row, "status"),
    docDate: s(row, "doc_date"),
    lpoNumber: s(row, "lpo_number"),
    invoiceNumber: s(row, "invoice_number"),
    recipientName: s(row, "recipient_name"),
    deliveryAddress: s(row, "delivery_address"),
    driverName: s(row, "driver_name"),
    driverPhone: s(row, "driver_phone"),
    vehicleReg: s(row, "vehicle_reg"),
    dispatchedAt: s(row, "dispatched_at"),
    lines: j<DeliveryLine[]>(s(row, "lines_json"), []),
    signatureData: s(row, "signature_data"),
    signedName: s(row, "signed_name"),
    signedAt: s(row, "signed_at"),
    receiverTitle: s(row, "receiver_title"),
    stampData: s(row, "stamp_data"),
    goodsCondition: s(row, "goods_condition"),
    preparedBy: s(row, "prepared_by"),
    approvedByName: s(row, "approved_by_name"),
    clientName: s(row, "client_name"),
    clientLogoUrl: s(row, "client_logo_url") || undefined,
  };
}

export async function getDelivery(userId: string, deliveryId: string) {
  const c = await contextFor(userId);
  assertOperationsRead(c.effectivePermissions);
  const row = (
    await c.sql<Row>`select d.*, cl.name as client_name, cl.logo_url as client_logo_url, q.number as source_quote_number
      from delivery_notes d
      left join clients cl on cl.id = d.client_id
      left join quotations q on q.id = d.source_quote_id and q.company_id = d.company_id
      where d.company_id = ${c.companyId} and d.id = ${deliveryId}`
  )[0];
  if (!row) throw new Error("Delivery note not found.");
  return mapDelivery(row);
}

export async function createDelivery(userId: string, jobId: string) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const job = await getJob(userId, jobId);
  let lines = job.remaining.filter((line) => line.qtyMilli > 0).map((line) => ({ ...line, id: id() }));
  if (!lines.length && !job.job.quoteId) {
    lines = [{ id: id(), sourceLineId: "", description: job.job.title, qtyMilli: 1000, orderedMilli: 1000 }];
  }
  if (!lines.length) throw new Error("Nothing left to deliver on this job.");
  const deliveryId = id();
  const number = await nextNumber(c.sql, c.companyId, c.company.dnPrefix);
  await c.sql`insert into delivery_notes (
    id, company_id, number, job_id, source_quote_id, client_id, division, status, doc_date, lpo_number, recipient_name, delivery_address, lines_json, prepared_by
  ) values (
    ${deliveryId}, ${c.companyId}, ${number}, ${jobId}, ${job.job.quoteId || null}, ${job.job.clientId}, ${job.job.division}, ${"draft"}, ${todayNairobi()},
    ${job.job.lpoNumber}, ${job.job.clientName ?? ""}, ${""}, ${JSON.stringify(lines)}, ${c.userName || "Touchline"}
  )`;
  await audit(c, "create", "delivery", deliveryId, number);
  return getDelivery(userId, deliveryId);
}

export async function createDirectDelivery(
  userId: string,
  input: {
    clientId: string;
    division?: "branding" | "signage";
    jobId?: string;
    sourceQuoteId?: string;
    lpoNumber?: string;
    recipientName?: string;
    deliveryAddress?: string;
    driverName?: string;
    driverPhone?: string;
    vehicleReg?: string;
    preparedBy?: string;
    approvedByName?: string;
    lines: {
      sourceLineId?: string;
      description: string;
      qtyMilli: number;
      sectionTitle?: string;
    }[];
  },
) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  if (!input.clientId) throw new Error("Select a client first.");
  const selectedClient = (
    await c.sql<Row>`select id from clients
      where id = ${input.clientId} and company_id = ${c.companyId}`
  )[0];
  if (!selectedClient) throw new Error("Client not found.");
  if (input.sourceQuoteId && !input.jobId) {
    throw new Error(
      "Create quotation-based delivery notes from the quotation so remaining quantities are checked.",
    );
  }
  const linkedJob = input.jobId ? await getJobForContext(userId, c, input.jobId) : null;
  if (linkedJob && linkedJob.job.clientId !== input.clientId) {
    throw new Error("The selected job must belong to the selected client.");
  }
  if (input.sourceQuoteId && linkedJob?.job.quoteId !== input.sourceQuoteId) {
    throw new Error("The source quotation must match the selected job.");
  }
  const sourceQuoteId = linkedJob?.job.quoteId || null;
  const remainingByLine = new Map(
    (linkedJob?.remaining ?? []).map((line) => [line.sourceLineId, line]),
  );
  const requested = (input.lines || []).map((line) => ({
    sourceLineId: clip(line.sourceLineId, 80),
    qtyMilli: Math.max(0, int(line.qtyMilli)),
  }));
  if (linkedJob?.job.quoteId) {
    assertQuoteSplitAllocation(
      linkedJob.remaining.map((line) => ({
        id: line.sourceLineId,
        description: line.description,
        qtyMilli: line.qtyMilli,
      })),
      {},
      requested,
    );
  } else if (requested.some((line) => line.sourceLineId)) {
    throw new Error("A delivery line can only reference a quotation line through its linked job.");
  }
  const deliveryId = id();
  const number = await nextNumber(c.sql, c.companyId, c.company.dnPrefix);
  const division = linkedJob?.job.division ?? input.division ?? "branding";
  const lines: DeliveryLine[] = (input.lines || []).map((line, index) => {
    const sourceLineId = requested[index]?.sourceLineId ?? "";
    const qtyMilli = requested[index]?.qtyMilli ?? 0;
    return {
      id: id(),
      sourceLineId,
      description: clip(line.description, 400),
      qtyMilli,
      orderedMilli: remainingByLine.get(sourceLineId)?.orderedMilli ?? qtyMilli,
      sectionTitle: line.sectionTitle ? clip(line.sectionTitle, 120) : undefined,
    };
  });

  if (lines.length === 0) {
    throw new Error("Add at least one item to deliver.");
  }

  const driverName = clip(input.driverName, 120);
  const driverPhone = clip(input.driverPhone, 40);
  const vehicleReg = clip(input.vehicleReg, 40).toUpperCase();
  const status = driverName ? "dispatched" : "draft";
  const dispatchedAt = driverName ? new Date().toISOString() : "";

  await c.sql`insert into delivery_notes (
    id, company_id, number, job_id, source_quote_id, client_id, division, status, doc_date, lpo_number, recipient_name, delivery_address,
    driver_name, driver_phone, vehicle_reg, dispatched_at, lines_json, prepared_by, approved_by_name
  ) values (
    ${deliveryId}, ${c.companyId}, ${number}, ${linkedJob?.job.id || ""}, ${sourceQuoteId}, ${input.clientId}, ${division}, ${status}, ${todayNairobi()},
    ${clip(input.lpoNumber || linkedJob?.job.lpoNumber, 80)}, ${clip(input.recipientName, 160)}, ${clip(input.deliveryAddress, 300)},
    ${driverName}, ${driverPhone}, ${vehicleReg}, ${dispatchedAt}, ${JSON.stringify(lines)},
    ${clip(input.preparedBy, 120) || c.userName || "Touchline"}, ${clip(input.approvedByName, 120)}
  )`;
  await audit(c, "create", "delivery", deliveryId, number);
  return getDelivery(userId, deliveryId);
}

export async function createDeliveryFromQuote(
  userId: string,
  input: {
    quoteId: string;
    deliveryAddress?: string;
    recipientName?: string;
    driverName?: string;
    driverPhone?: string;
    vehicleReg?: string;
    lpoNumber?: string;
    preparedBy?: string;
    approvedByName?: string;
    lines?: { sourceLineId: string; qtyMilli: number }[];
  },
) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const deliveryId = await withQuoteLock(c, input.quoteId, async (lockedContext) => {
    const quote = await quoteById(lockedContext, input.quoteId);
    const clientRow = (
      await lockedContext.sql<Row>`select * from clients where id = ${quote.clientId} and company_id = ${c.companyId}`
    )[0];
    const client = clientRow ? mapClient(clientRow) : null;

    const includedIds = new Set(
      quote.lines
        .filter((line) => {
          const summaryLine = quote.totals.lines.find((t) => t.id === line.id);
          return summaryLine ? summaryLine.included : true;
        })
        .map((line) => line.id),
    );
    const allocated = await quoteCommittedQuantities(lockedContext, quote.id);

    const requested = input.lines?.length
      ? input.lines
      : quote.lines
          .filter((line) => includedIds.has(line.id))
          .map((line) => ({
            sourceLineId: line.id,
            qtyMilli: Math.max(0, line.qtyMilli - (allocated.get(line.id) ?? 0)),
          }));
    assertQuoteSplitAllocation(
      quote.lines
        .filter((line) => includedIds.has(line.id))
        .map((line) => ({
          id: line.id,
          description: line.description,
          qtyMilli: line.qtyMilli,
        })),
      Object.fromEntries(allocated.entries()),
      requested,
    );
    const requestedByLine = new Map<string, number>();
    for (const item of requested) {
      const sourceLineId = clip(item.sourceLineId, 80);
      const qtyMilli = Math.max(0, int(item.qtyMilli));
      if (!includedIds.has(sourceLineId))
        throw new Error("A delivery item is not billable on this quotation.");
      if (qtyMilli <= 0) continue;
      requestedByLine.set(sourceLineId, (requestedByLine.get(sourceLineId) ?? 0) + qtyMilli);
    }

    const lines: DeliveryLine[] = [];
    for (const line of quote.lines) {
      if (!includedIds.has(line.id)) continue;
      const qtyMilli = requestedByLine.get(line.id) ?? 0;
      if (qtyMilli <= 0) continue;
      const remaining = Math.max(0, line.qtyMilli - (allocated.get(line.id) ?? 0));
      if (qtyMilli > remaining) {
        throw new Error(
          `Delivery quantity exceeds the remaining quantity for "${line.description}".`,
        );
      }
      let desc = line.description;
      if (line.pricingType === "sqm" && line.widthMm && line.heightMm) {
        desc += ` [${line.widthMm}×${line.heightMm} mm]`;
      } else if (line.pricingType === "linear" && line.lengthMm) {
        desc += ` [${line.lengthMm} mm]`;
      }
      if (line.spec) desc += ` — ${line.spec}`;
      lines.push({
        id: id(),
        sourceLineId: line.id,
        description: desc,
        qtyMilli,
        orderedMilli: qtyMilli,
        sectionTitle: line.sectionTitle || undefined,
      });
    }

    if (lines.length === 0) {
      throw new Error("This quotation has no billable items to deliver.");
    }

    const deliveryId = id();
    const number = await nextNumber(lockedContext.sql, c.companyId, c.company.dnPrefix);
    const driverName = clip(input.driverName, 120);
    const driverPhone = clip(input.driverPhone, 40);
    const vehicleReg = clip(input.vehicleReg, 40).toUpperCase();
    const status = driverName ? "dispatched" : "draft";
    const dispatchedAt = driverName ? new Date().toISOString() : "";
    const recipient = input.recipientName || client?.primaryContactName || client?.name || "";
    const address =
      input.deliveryAddress || (client ? `${client.physicalAddress || client.town || ""}` : "");

    await lockedContext.sql`insert into delivery_notes (
    id, company_id, number, job_id, source_quote_id, client_id, division, status, doc_date, lpo_number,
    recipient_name, delivery_address, driver_name, driver_phone, vehicle_reg, dispatched_at, lines_json, prepared_by, approved_by_name
  ) values (
    ${deliveryId}, ${c.companyId}, ${number}, ${""}, ${quote.id}, ${quote.clientId}, ${quote.division}, ${status}, ${todayNairobi()},
    ${clip(input.lpoNumber !== undefined ? input.lpoNumber : quote.clientRef, 80)}, ${clip(recipient, 160)}, ${clip(address, 300)},
    ${driverName}, ${driverPhone}, ${vehicleReg}, ${dispatchedAt}, ${JSON.stringify(lines)},
    ${clip(input.preparedBy, 120) || c.userName || "Touchline"}, ${clip(input.approvedByName, 120)}
  )`;

    for (const line of lines) {
      await lockedContext.sql`insert into quote_allocations (
      id, company_id, quote_id, child_type, child_id, source_line_id, qty_milli
    ) values (
      ${id()}, ${c.companyId}, ${quote.id}, ${"delivery"}, ${deliveryId}, ${line.sourceLineId}, ${line.qtyMilli}
    )`;
    }

    await audit(lockedContext, "create", "delivery", deliveryId, number);
    return deliveryId;
  });
  return getDelivery(userId, deliveryId);
}

export async function updateDeliveryDispatch(
  userId: string,
  input: {
    id: string;
    driverName?: string;
    driverPhone?: string;
    vehicleReg?: string;
    status?: string;
  }
) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const current = await getDelivery(userId, input.id);
  const driverName = input.driverName !== undefined ? clip(input.driverName, 120) : (current.driverName ?? "");
  const driverPhone = input.driverPhone !== undefined ? clip(input.driverPhone, 40) : (current.driverPhone ?? "");
  const vehicleReg = input.vehicleReg !== undefined ? clip(input.vehicleReg, 40).toUpperCase() : (current.vehicleReg ?? "");
  let status = current.status;
  let dispatchedAt = current.dispatchedAt ?? "";

  if (input.status) {
    const nextStatus = parseDeliveryStatus(input.status);
    if (nextStatus !== "signed") {
      status = nextStatus;
      if ((status === "dispatched" || status === "in_transit") && !dispatchedAt) {
        dispatchedAt = new Date().toISOString();
      }
    }
  } else if (driverName && status === "draft") {
    status = "dispatched";
    dispatchedAt = new Date().toISOString();
  }

  await c.sql`update delivery_notes set
    driver_name = ${driverName},
    driver_phone = ${driverPhone},
    vehicle_reg = ${vehicleReg},
    status = ${status},
    dispatched_at = ${dispatchedAt}
    where id = ${current.id} and company_id = ${c.companyId}`;

  await audit(c, "update", "delivery", current.id, `Dispatch: ${status}`);
  return getDelivery(userId, current.id);
}

export async function publicSignDelivery(shareToken: string, signedName: string, signatureData: string, receiverTitle?: string, stampData?: string, goodsCondition?: string) {
  const controlSql = await getSql();
  const link = await findActiveShareLink(controlSql, shareToken);
  if (!link) throw new Error("This link is not valid or has expired.");
  if (s(link, "kind") !== "delivery") throw new Error("This link is not a delivery note.");
  const docId = s(link, "doc_id");
  const companyId = s(link, "company_id");
  const sql = await tenantSqlForCompany(controlSql, companyId);
  const row = (await sql<Row>`select * from delivery_notes where id = ${docId} and company_id = ${companyId}`)[0];
  if (!row) throw new Error("Delivery note not found.");
  if (s(row, "status") === "signed") throw new Error("This delivery note has already been signed.");
  if (!signatureData.startsWith("data:image/")) throw new Error("Please sign on screen first.");
  if (signatureData.length > 1_500_000) throw new Error("Signature data is too large.");
  if (stampData && !stampData.startsWith("data:image/")) throw new Error("Invalid stamp image.");
  if (stampData && stampData.length > 2_000_000) throw new Error("Stamp image is too large.");

  const when = new Date().toISOString();
  await sql`update delivery_notes set status = 'signed',
    signed_name = ${must(signedName, "Received by", 160)},
    signature_data = ${signatureData},
    signed_at = ${when},
    receiver_title = ${receiverTitle?.trim() ?? ""},
    stamp_data = ${stampData ?? ""},
    goods_condition = ${goodsCondition?.trim() ?? ""}
    where id = ${docId} and company_id = ${companyId}`;

  await queuePushEvent(companyId, {
    type: "delivery_accepted",
    recordId: docId,
    targetPath: `/deliveries/${encodeURIComponent(docId)}`,
  });
  return loadPublic(shareToken);
}

export async function publicAcceptQuote(
  shareToken: string,
  acceptedName: string,
  lpoNumber?: string,
  notes?: string,
  signatureData?: string,
  stampData?: string,
) {
  const controlSql = await getSql();
  const link = await findActiveShareLink(controlSql, shareToken);
  if (!link) throw new Error("This link is not valid or has expired.");
  if (s(link, "kind") !== "quote") throw new Error("This link is not a quotation.");
  const docId = s(link, "doc_id");
  const companyId = s(link, "company_id");
  const sql = await tenantSqlForCompany(controlSql, companyId);
  const row = (await sql<Row>`select * from quotations where id = ${docId} and company_id = ${companyId}`)[0];
  if (!row) throw new Error("Quotation not found.");

  const acceptance = preparePublicAcceptance(
    { acceptedName, lpoNumber, notes, signatureData, stampData },
    s(row, "status"),
    s(row, "validity_until"),
    todayNairobi(),
  );
  const when = new Date().toISOString();
  await recordPublicAcceptance(sql, companyId, docId, acceptance, when);

  await queuePushEvent(companyId, {
    type: "quote_accepted",
    recordId: docId,
    targetPath: `/quotes/${encodeURIComponent(docId)}`,
  });
  return loadPublic(shareToken);
}

export async function publicAcceptRateCard(
  shareToken: string,
  acceptedName: string,
  designation: string | undefined,
  signatureData: string | undefined,
  stampData: string | undefined,
) {
  const controlSql = await getSql();
  const link = await findActiveShareLink(controlSql, shareToken);
  if (!link) throw new Error("This link is invalid, expired, or revoked.");
  if (s(link, "kind") !== "ratecard") throw new Error("This link is not a rate agreement.");
  const docId = s(link, "doc_id");
  const companyId = s(link, "company_id");
  const sql = await tenantSqlForCompany(controlSql, companyId);
  const row = (await sql<Row>`select kind, status, valid_from::text as valid_from, valid_until::text as valid_until
    from rate_cards where id = ${docId} and company_id = ${companyId}`)[0];
  if (!row) throw new Error("Rate agreement not found.");

  const acceptance = preparePublicRateCardAcceptance(
    { acceptedName, designation, signatureData, stampData },
    s(row, "kind"),
    s(row, "status"),
    s(row, "valid_from"),
    s(row, "valid_until"),
    todayNairobi(),
  );
  await recordPublicRateCardAcceptance(
    sql,
    companyId,
    docId,
    acceptance,
    new Date().toISOString(),
    todayNairobi(),
  );
  return loadPublic(shareToken);
}

export async function saveDelivery(
  userId: string,
  input: {
    id: string;
    docDate?: string;
    lpoNumber?: string;
    invoiceNumber?: string;
    recipientName?: string;
    deliveryAddress?: string;
    lines?: DeliveryLine[];
    preparedBy?: string;
    approvedByName?: string;
    issue?: boolean;
  },
) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const current = await getDelivery(userId, input.id);
  if (current.status === "signed") throw new Error("A signed delivery note is locked.");
  const lines = (input.lines ?? current.lines).slice(0, 200).map((line) => ({
    id: clip(line.id, 80) || id(),
    sourceLineId: clip(line.sourceLineId, 80),
    description: clip(line.description, 400),
    qtyMilli: Math.max(0, int(line.qtyMilli)),
    orderedMilli: Math.max(0, int(line.orderedMilli)),
    sectionTitle: line.sectionTitle ? clip(line.sectionTitle, 120) : undefined,
  }));
  const status = input.issue ? "issued" : current.status === "issued" ? "issued" : "draft";
  await c.sql`update delivery_notes set doc_date = ${dateOrNull(clip(input.docDate, 10)) ?? current.docDate},
    lpo_number = ${clip(input.lpoNumber ?? current.lpoNumber, 80)}, invoice_number = ${clip(input.invoiceNumber ?? current.invoiceNumber, 80)},
    recipient_name = ${clip(input.recipientName ?? current.recipientName, 160)}, delivery_address = ${clip(input.deliveryAddress ?? current.deliveryAddress, 300)},
    prepared_by = ${clip(input.preparedBy ?? current.preparedBy, 120)},
    approved_by_name = ${clip(input.approvedByName ?? current.approvedByName, 120)},
    lines_json = ${JSON.stringify(lines)}, status = ${status}
    where id = ${current.id} and company_id = ${c.companyId}`;
  await audit(c, "update", "delivery", current.id, status);
  return getDelivery(userId, current.id);
}

export async function deleteDraftDelivery(userId: string, deliveryId: string) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const result = (await c.sql<Row>`
    with target as materialized (
      select id, status, signed_at, signature_data, dispatched_at, driver_name
      from delivery_notes where id = ${deliveryId} and company_id = ${c.companyId}
    ),
    dependencies as materialized (
      select
        target.status,
        (coalesce(target.signed_at, '') <> '' or coalesce(target.signature_data, '') <> '') as signed,
        (coalesce(target.dispatched_at, '') <> '' or coalesce(target.driver_name, '') <> '') as dispatched,
        (select count(*) from files where company_id = ${c.companyId} and entity_id = target.id) as files,
        (select count(*) from share_links where company_id = ${c.companyId} and doc_id = target.id) as share_links
      from target
    ),
    eligible as materialized (
      select * from dependencies
      where status = 'draft' and not signed and not dispatched and files = 0 and share_links = 0
    ),
    allocations as (
      delete from quote_allocations allocation using eligible
      where allocation.company_id = ${c.companyId}
        and allocation.child_type = 'delivery' and allocation.child_id = ${deliveryId}
      returning allocation.id
    ),
    deleted as (
      delete from delivery_notes delivery using eligible
      where delivery.id = ${deliveryId} and delivery.company_id = ${c.companyId}
        and (select count(*) from allocations) >= 0
      returning delivery.id
    ),
    audit_event as (
      insert into audit_log (company_id, user_id, action, entity, entity_id, detail)
      select ${c.companyId}, ${c.userId}, 'delete', 'delivery', deleted.id, 'Unissued draft delivery note deleted'
      from deleted
      returning entity_id
    )
    select dependencies.*, (select count(*) from deleted) as deleted_count
    from dependencies
  `)[0];
  if (!result) throw new Error("Delivery note not found.");
  if (n(result, "deleted_count") !== 1) {
    const blockers = draftDocumentDeletionBlockers({
      status: s(result, "status"),
      signed: b(result, "signed"),
      dispatched: b(result, "dispatched"),
      files: n(result, "files"),
      shareLinks: n(result, "share_links"),
    });
    if (blockers.length > 0) throw new Error(`Cannot delete delivery note. ${blockers.join(", ")}.`);
    throw new Error("Delivery note changed before deletion; refresh and try again.");
  }
  return listDeliveries(userId);
}

export async function signDelivery(userId: string, deliveryId: string, signedName: string, signatureData: string, receiverTitle?: string, stampData?: string, goodsCondition?: string) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const current = await getDelivery(userId, deliveryId);
  if (current.status === "signed") throw new Error("This delivery note has already been signed.");
  if (!signatureData.startsWith("data:image/")) throw new Error("Add a signature first.");
  if (signatureData.length > 1_500_000) throw new Error("Signature is too large.");
  if (stampData && !stampData.startsWith("data:image/")) throw new Error("Invalid stamp image.");
  if (stampData && stampData.length > 2_000_000) throw new Error("Stamp image is too large.");
  const when = new Date().toISOString();
  await c.sql`update delivery_notes set status = 'signed',
    signed_name = ${must(signedName, "Received by", 160)},
    signature_data = ${signatureData},
    signed_at = ${when},
    receiver_title = ${receiverTitle?.trim() ?? ""},
    stamp_data = ${stampData ?? ""},
    goods_condition = ${goodsCondition?.trim() ?? ""}
    where id = ${current.id} and company_id = ${c.companyId}`;
  await audit(c, "sign", "delivery", current.id, signedName);
  await queuePushEvent(c.companyId, {
    type: "delivery_accepted",
    recordId: current.id,
    targetPath: `/deliveries/${encodeURIComponent(current.id)}`,
  });
  return getDelivery(userId, current.id);
}

// ─── Job Cards (Workshop & Field Sign-off) ──────────────────────────────────

function mapJobCard(row: Row, access?: Role | EffectivePermissions): JobCard {
  const canViewFinancials = access === undefined || hasPermission(access, "viewFinancials");
  const lines = j<JobCardLine[]>(s(row, "lines_json"), []);
  return {
    id: s(row, "id"),
    companyId: s(row, "company_id"),
    number: s(row, "number"),
    jobId: s(row, "job_id"),
    quoteId: s(row, "quote_id"),
    clientId: s(row, "client_id"),
    division: divisionOf(s(row, "division")),
    status: s(row, "status") || "draft",
    docDate: s(row, "doc_date"),
    dateWorkReady: s(row, "date_work_ready"),
    repairsWorks: s(row, "repairs_works"),
    siteMeasurements: s(row, "site_measurements"),
    companyRep: s(row, "company_rep"),
    companyRepDate: s(row, "company_rep_date"),
    preparedBy: s(row, "prepared_by"),
    approvedByName: s(row, "approved_by_name"),
    pricingMode: !canViewFinancials || s(row, "pricing_mode") === "technical_no_prices" ? "technical_no_prices" : "with_prices",
    showUnitPrice: row.show_unit_price == null ? true : b(row, "show_unit_price"),
    showLineTotal: row.show_line_total == null ? true : b(row, "show_line_total"),
    lines: canViewFinancials ? lines : lines.map((line) => ({
      ...line,
      unitPriceCents: 0,
      totalCents: 0,
      breakdownItems: line.breakdownItems?.map((item) => ({ ...item, unitPriceCents: 0 })),
    })),
    subtotalCents: canViewFinancials ? n(row, "subtotal_cents") : 0,
    vatCents: canViewFinancials ? n(row, "vat_cents") : 0,
    grandCents: canViewFinancials ? n(row, "grand_cents") : 0,
    clientComments: s(row, "client_comments"),
    clientName: s(row, "client_name"),
    clientDesignation: s(row, "client_designation"),
    clientSignature: s(row, "client_signature"),
    clientSignedAt: s(row, "client_signed_at"),
    internalNotes: s(row, "internal_notes"),
    stampData: s(row, "stamp_data"),
    artworkRevisionId: access === undefined ? "" : s(row, "artwork_revision_id"),
    artworkRevision: access === undefined ? "" : s(row, "artwork_revision"),
    artworkFileName: access === undefined ? "" : s(row, "artwork_file_name"),
    artworkExternalUrl: access === undefined ? "" : s(row, "artwork_external_url"),
    artworkDecision: access !== undefined && s(row, "artwork_decision")
      ? parseJobArtworkDecision(s(row, "artwork_decision"))
      : "",
    artworkIsCurrent: access !== undefined && b(row, "artwork_is_current"),
    internalArtworkVisible: access !== undefined,
    createdAt: s(row, "created_at"),
    clientTitle: s(row, "client_title") || s(row, "client_name"),
    clientPhone: s(row, "client_phone") || "",
    clientTown: s(row, "client_town") || s(row, "town"),
    jobNumber: s(row, "job_number"),
    quoteNumber: s(row, "quote_number"),
    clientLogoUrl: s(row, "client_logo_url") || undefined,
  };
}

export async function listJobCards(userId: string) {
  const c = await contextFor(userId);
  assertOperationsRead(c.effectivePermissions);
  const rows = await c.sql<Row>`select jc.id, jc.company_id, jc.number, jc.job_id, jc.quote_id, jc.client_id,
    jc.division, jc.status, jc.doc_date, jc.date_work_ready, jc.repairs_works, jc.site_measurements, jc.company_rep, jc.company_rep_date,
    jc.pricing_mode, jc.lines_json, jc.subtotal_cents, jc.vat_cents, jc.grand_cents, jc.client_comments,
    jc.client_name, jc.client_designation, jc.client_signature, jc.client_signed_at, jc.internal_notes,
    jc.stamp_data, jc.artwork_revision_id, artwork.revision as artwork_revision,
    artwork_file.filename as artwork_file_name, artwork.external_url as artwork_external_url,
    artwork.decision as artwork_decision, artwork.is_current as artwork_is_current, jc.created_at,
    cl.name as client_title, cl.logo_url as client_logo_url, cl.town,
    (select phone from contacts where client_id = cl.id order by primary_quotes desc, id asc limit 1) as client_phone,
    j.number as job_number, q.number as quote_number
    from job_cards jc
    left join clients cl on cl.id = jc.client_id
    left join jobs j on j.id = jc.job_id
    left join quotations q on q.id = jc.quote_id
    left join job_artwork_revisions artwork on artwork.id = jc.artwork_revision_id and artwork.company_id = jc.company_id
    left join files artwork_file on artwork_file.id = artwork.file_id and artwork_file.company_id = jc.company_id
    where jc.company_id = ${c.companyId}
    order by jc.created_at desc`;
  return rows.map((row) => mapJobCard(row, c.effectivePermissions));
}

export async function getJobCard(userId: string, jobCardId: string) {
  const c = await contextFor(userId);
  assertOperationsRead(c.effectivePermissions);
  const row = (
    await c.sql<Row>`select jc.id, jc.company_id, jc.number, jc.job_id, jc.quote_id, jc.client_id,
      jc.division, jc.status, jc.doc_date, jc.date_work_ready, jc.repairs_works, jc.site_measurements, jc.company_rep, jc.company_rep_date,
      jc.pricing_mode, jc.lines_json, jc.subtotal_cents, jc.vat_cents, jc.grand_cents, jc.client_comments,
      jc.client_name, jc.client_designation, jc.client_signature, jc.client_signed_at, jc.internal_notes,
      jc.stamp_data, jc.artwork_revision_id, artwork.revision as artwork_revision,
      artwork_file.filename as artwork_file_name, artwork.external_url as artwork_external_url,
      artwork.decision as artwork_decision, artwork.is_current as artwork_is_current, jc.created_at,
      cl.name as client_title, cl.logo_url as client_logo_url, cl.town,
      (select phone from contacts where client_id = cl.id order by primary_quotes desc, id asc limit 1) as client_phone,
      j.number as job_number, q.number as quote_number
      from job_cards jc
      left join clients cl on cl.id = jc.client_id
      left join jobs j on j.id = jc.job_id
      left join quotations q on q.id = jc.quote_id
      left join job_artwork_revisions artwork on artwork.id = jc.artwork_revision_id and artwork.company_id = jc.company_id
      left join files artwork_file on artwork_file.id = artwork.file_id and artwork_file.company_id = jc.company_id
      where jc.company_id = ${c.companyId} and jc.id = ${jobCardId}`
  )[0];
  if (!row) throw new Error("Job card not found.");
  return mapJobCard(row, c.effectivePermissions);
}

export async function createDirectJobCard(
  userId: string,
  input: {
    clientId: string;
    division?: "branding" | "signage";
    jobId?: string;
    quoteId?: string;
    dateWorkReady?: string;
    repairsWorks?: string;
    siteMeasurements?: string;
    companyRep?: string;
    preparedBy?: string;
    approvedByName?: string;
    pricingMode?: "with_prices" | "technical_no_prices";
    lines: {
      description: string;
      qty: number;
      unitPriceCents?: number;
      sectionTitle?: string;
      breakdownItems?: { id: string; name: string; qty: number; unit: string; unitPriceCents: number }[];
      siteName?: string;
      apparelBreakdown?: { size: string; color: string; qtyMilli: number }[];
    }[];
  }
) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  if (!input.clientId) throw new Error("Select a client first.");
  const selectedClient = (
    await c.sql<Row>`select id from clients
      where id = ${input.clientId} and company_id = ${c.companyId}`
  )[0];
  if (!selectedClient) throw new Error("Client not found.");
  const jobId = clip(input.jobId, 80);
  const quoteId = clip(input.quoteId, 80);
  if (quoteId) {
    const quote = (await c.sql<Row>`select id, client_id from quotations
      where id = ${quoteId} and company_id = ${c.companyId}`)[0];
    if (!quote) throw new Error("Quotation not found.");
    if (s(quote, "client_id") !== input.clientId) {
      throw new Error("The selected quotation must belong to the selected client.");
    }
  }
  let artworkRevisionId = "";
  if (jobId) {
    const job = (
      await c.sql<Row>`select client_id from jobs where id = ${jobId} and company_id = ${c.companyId}`
    )[0];
    if (!job) throw new Error("Job not found.");
    if (s(job, "client_id") !== input.clientId) {
      throw new Error("The selected job must belong to the selected client.");
    }
    if (quoteId) {
      const linkedQuoteId = (await c.sql<Row>`select quote_id from jobs
        where id = ${jobId} and company_id = ${c.companyId}`)[0];
      if (s(linkedQuoteId ?? {}, "quote_id") && s(linkedQuoteId ?? {}, "quote_id") !== quoteId) {
        throw new Error("The selected quotation must match the selected job.");
      }
    }
    const currentArtwork = (
      await c.sql<Row>`select id from job_artwork_revisions
        where company_id = ${c.companyId} and job_id = ${jobId} and is_current`
    )[0];
    artworkRevisionId = s(currentArtwork ?? {}, "id");
  }

  const lines: JobCardLine[] = (input.lines || []).map((l) => {
    const qty = Math.max(0, Number(l.qty) || 0);
    const unitPrice = Math.max(0, Number(l.unitPriceCents) || 0);
    return {
      id: id(),
      description: clip(l.description, 400),
      qty,
      unitPriceCents: unitPrice,
      totalCents: qty * unitPrice,
      sectionTitle: l.sectionTitle ? clip(l.sectionTitle, 120) : undefined,
      siteName: l.siteName ? clip(l.siteName, 160) : undefined,
      apparelBreakdown: l.apparelBreakdown?.slice(0, 40).map((variant) => ({
        size: clip(variant.size, 40),
        color: clip(variant.color, 80),
        qtyMilli: Math.max(0, int(variant.qtyMilli)),
      })),
      breakdownItems: l.breakdownItems ? l.breakdownItems.map((b) => ({ ...b })) : undefined,
    };
  });

  if (lines.length === 0) {
    throw new Error("Add at least one item description.");
  }

  const subtotalCents = lines.reduce((acc, curr) => acc + curr.totalCents, 0);
  const grandCents = subtotalCents;
  const cardId = id();
  const prefix = c.company.jcPrefix || "JC";
  const number = await nextNumber(c.sql, c.companyId, prefix);
  const today = todayNairobi();
  const division = input.division || "branding";
  const pricingMode = input.pricingMode === "technical_no_prices" ? "technical_no_prices" : "with_prices";

  await c.sql`insert into job_cards (
    id, company_id, number, job_id, quote_id, client_id, division, status, doc_date,
    date_work_ready, repairs_works, site_measurements, company_rep, company_rep_date, pricing_mode,
    lines_json, subtotal_cents, vat_cents, grand_cents, artwork_revision_id, prepared_by, approved_by_name
  ) values (
    ${cardId}, ${c.companyId}, ${number}, ${jobId}, ${quoteId}, ${input.clientId}, ${division}, ${"draft"}, ${today},
    ${clip(input.dateWorkReady, 80)}, ${clip(input.repairsWorks, 1000)}, ${clip(input.siteMeasurements, 4000)},
    ${clip(input.companyRep, 120)}, ${today}, ${pricingMode},
    ${JSON.stringify(lines)}, ${subtotalCents}, ${0}, ${grandCents}, ${artworkRevisionId},
    ${clip(input.preparedBy, 120) || c.userName || "Touchline"}, ${clip(input.approvedByName, 120)}
  )`;

  await audit(c, "create", "job_card", cardId, number);
  return getJobCard(userId, cardId);
}

export async function createJobCardFromJob(userId: string, jobId: string) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const job = await getJob(userId, jobId);
  const quote = job.job.quoteId ? await quoteById(c, job.job.quoteId) : null;
  const currentArtworkRevision = job.artworkRevisions.find((revision) => revision.isCurrent);

  let lines: JobCardLine[] = [];
  if (quote && quote.lines.length > 0) {
    const filteredLines = quote.lines.filter((l) => {
      const summaryLine = quote.totals.lines.find((t) => t.id === l.id);
      return summaryLine ? summaryLine.included : true;
    });

    const sections: { title: string | null; lines: typeof filteredLines }[] = [];
    let currentSection: { title: string | null; lines: typeof filteredLines } | null = null;
    for (const l of filteredLines) {
      const title = l.sectionTitle || null;
      if (!currentSection || currentSection.title !== title) {
        currentSection = { title, lines: [] };
        sections.push(currentSection);
      }
      currentSection.lines.push(l);
    }

    for (const section of sections) {
      if (section.title) {
        lines.push({
          id: id(),
          description: `── ${section.title} ──`,
          qty: 0,
          unitPriceCents: 0,
          totalCents: 0,
        });
      }
      for (const l of section.lines) {
        const qty = Math.max(1, Math.round(l.qtyMilli / 1000));
        const unit = l.unitPriceCents;
        let desc = l.description;
        if (l.pricingType === "sqm" && l.widthMm && l.heightMm) {
          desc += ` [${l.widthMm}×${l.heightMm} mm]`;
        } else if (l.pricingType === "linear" && l.lengthMm) {
          desc += ` [${l.lengthMm} mm]`;
        }
        if (l.spec) desc += ` (${l.spec})`;
        let lineTotal = qty * unit;
        if (l.pricingType === "sqm" && l.widthMm && l.heightMm) {
          const areaSqm = (l.widthMm * l.heightMm) / 1_000_000;
          lineTotal = Math.round(qty * areaSqm * unit);
        } else if (l.pricingType === "linear" && l.lengthMm) {
          const linearM = l.lengthMm / 1000;
          lineTotal = Math.round(qty * linearM * unit);
        }

        lines.push({
          id: id(),
          description: desc,
          qty,
          unitPriceCents: unit,
          totalCents: lineTotal,
          siteName: l.siteName || undefined,
          apparelBreakdown: l.apparel.length ? l.apparel.map((variant) => ({ ...variant })) : undefined,
          breakdownItems: l.breakdownItems ? l.breakdownItems.map((b) => ({ ...b })) : undefined,
        });
      }
    }
  } else {
    lines = [{
      id: id(),
      description: job.job.title,
      qty: 1,
      unitPriceCents: 0,
      totalCents: 0,
    }];
  }

  const subtotalCents = lines.reduce((acc, curr) => acc + curr.totalCents, 0);
  const cardId = id();
  const prefix = c.company.jcPrefix || "JC";
  const number = await nextNumber(c.sql, c.companyId, prefix);
  const today = todayNairobi();

  await c.sql`insert into job_cards (
    id, company_id, number, job_id, quote_id, client_id, division, status, doc_date,
    date_work_ready, repairs_works, site_measurements, company_rep, company_rep_date, pricing_mode,
    lines_json, subtotal_cents, vat_cents, grand_cents, artwork_revision_id, prepared_by
  ) values (
    ${cardId}, ${c.companyId}, ${number}, ${jobId}, ${job.job.quoteId || ""}, ${job.job.clientId}, ${job.job.division}, ${"draft"}, ${today},
    ${job.job.deadline || ""}, ${quote ? (quote.projectTitle || "") : job.job.title}, ${clip(job.job.measurements, 4000)},
    ${c.userName || ""}, ${today}, ${"with_prices"},
    ${JSON.stringify(lines)}, ${subtotalCents}, ${0}, ${subtotalCents}, ${currentArtworkRevision?.id || ""},
    ${c.userName || "Touchline"}
  )`;

  await audit(c, "create", "job_card", cardId, number);
  return getJobCard(userId, cardId);
}

export async function createJobCardFromQuote(userId: string, quoteId: string) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const quote = await quoteById(c, quoteId);

  const filteredLines = quote.lines.filter((l) => {
    const summaryLine = quote.totals.lines.find((t) => t.id === l.id);
    return summaryLine ? summaryLine.included : true;
  });

  // Group by sectionTitle, preserving order of first appearance
  const sections: { title: string | null; lines: typeof filteredLines }[] = [];
  let currentSection: { title: string | null; lines: typeof filteredLines } | null = null;
  for (const l of filteredLines) {
    const title = l.sectionTitle || null;
    if (!currentSection || currentSection.title !== title) {
      currentSection = { title, lines: [] };
      sections.push(currentSection);
    }
    currentSection.lines.push(l);
  }

  const lines: JobCardLine[] = [];
  for (const section of sections) {
    if (section.title) {
      lines.push({
        id: id(),
        description: `── ${section.title} ──`,
        qty: 0,
        unitPriceCents: 0,
        totalCents: 0,
      });
    }
    for (const l of section.lines) {
      const qty = Math.max(1, Math.round(l.qtyMilli / 1000));
      const unit = l.unitPriceCents;
      let desc = l.description;
      if (l.pricingType === "sqm" && l.widthMm && l.heightMm) {
        desc += ` [${l.widthMm}×${l.heightMm} mm]`;
      } else if (l.pricingType === "linear" && l.lengthMm) {
        desc += ` [${l.lengthMm} mm]`;
      }
      if (l.spec) desc += ` (${l.spec})`;
      if (l.siteName) desc += ` [Site: ${l.siteName}]`;

      let lineTotal = qty * unit;
      if (l.pricingType === "sqm" && l.widthMm && l.heightMm) {
        const areaSqm = (l.widthMm * l.heightMm) / 1_000_000;
        lineTotal = Math.round(qty * areaSqm * unit);
      } else if (l.pricingType === "linear" && l.lengthMm) {
        const linearM = l.lengthMm / 1000;
        lineTotal = Math.round(qty * linearM * unit);
      }

      lines.push({
        id: id(),
        description: desc,
        qty,
        unitPriceCents: unit,
        totalCents: lineTotal,
        sectionTitle: section.title || undefined,
        siteName: l.siteName || undefined,
        apparelBreakdown: l.apparel.length ? l.apparel.map((variant) => ({ ...variant })) : undefined,
        breakdownItems: l.breakdownItems ? l.breakdownItems.map((b) => ({ ...b })) : undefined,
      });
    }
  }

  const subtotalCents = lines.reduce((acc, curr) => acc + curr.totalCents, 0);
  const cardId = id();
  const prefix = c.company.jcPrefix || "JC";
  const number = await nextNumber(c.sql, c.companyId, prefix);
  const today = todayNairobi();

  await c.sql`insert into job_cards (
    id, company_id, number, job_id, quote_id, client_id, division, status, doc_date,
    date_work_ready, repairs_works, company_rep, company_rep_date, pricing_mode,
    lines_json, subtotal_cents, vat_cents, grand_cents, prepared_by
  ) values (
    ${cardId}, ${c.companyId}, ${number}, ${""}, ${quoteId}, ${quote.clientId}, ${quote.division}, ${"draft"}, ${today},
    ${""}, ${quote.projectTitle || ""}, ${c.userName || ""}, ${today}, ${"with_prices"},
    ${JSON.stringify(lines)}, ${subtotalCents}, ${0}, ${subtotalCents}, ${c.userName || "Touchline"}
  )`;

  await audit(c, "create", "job_card", cardId, number);
  return getJobCard(userId, cardId);
}

export async function createQuoteFromJobCard(userId: string, jobCardId: string) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  assertPermission(c.effectivePermissions, "viewCommercialPricing");
  const card = await getJobCard(userId, jobCardId);
  if (!card) throw new Error("Job card not found.");

  const docLines: DocLine[] = [];
  let currentSectionTitle: string | undefined = undefined;

  for (const line of card.lines) {
    const rawDesc = line.description.trim();
    if (rawDesc.startsWith("──") && rawDesc.endsWith("──")) {
      currentSectionTitle = rawDesc.replace(/^──\s*/, "").replace(/\s*──$/, "").trim();
      continue;
    }

    let widthMm = 0;
    let heightMm = 0;
    let lengthMm = 0;
    let pricingType: PricingType = "piece";
    let unit = "pcs";
    let cleanDesc = rawDesc;

    const areaMatch = cleanDesc.match(/\[(\d+)\s*[×x]\s*(\d+)\s*mm\]/i);
    const linearMatch = cleanDesc.match(/\[(\d+)\s*mm\]/i);

    if (areaMatch) {
      widthMm = parseInt(areaMatch[1]!, 10);
      heightMm = parseInt(areaMatch[2]!, 10);
      pricingType = "sqm";
      unit = "m²";
      cleanDesc = cleanDesc.replace(areaMatch[0], "").trim();
    } else if (linearMatch) {
      lengthMm = parseInt(linearMatch[1]!, 10);
      pricingType = "linear";
      unit = "m";
      cleanDesc = cleanDesc.replace(linearMatch[0], "").trim();
    }

    docLines.push({
      id: id(),
      description: cleanDesc,
      spec: "",
      pricingType,
      unit,
      qtyMilli: Math.max(1, line.qty || 1) * 1000,
      unitPriceCents: line.unitPriceCents || 0,
      widthMm,
      heightMm,
      lengthMm,
      letterCount: 0,
      vatCategory: "standard",
      lineDiscountKind: "none",
      lineDiscountValue: 0,
      optional: false,
      optionGroup: "",
      setupFeeCents: 0,
      unitCostCents: 0,
      siteId: "",
      siteName: "",
      apparel: [],
      sectionTitle: currentSectionTitle,
      breakdownItems: line.breakdownItems ? line.breakdownItems.map((b) => ({ ...b })) : undefined,
    });
  }

  if (docLines.length === 0) {
    docLines.push({
      id: id(),
      description: card.repairsWorks || card.number || "Job Card Items",
      spec: "",
      pricingType: "lump",
      unit: "job",
      qtyMilli: 1000,
      unitPriceCents: card.grandCents || 0,
      widthMm: 0,
      heightMm: 0,
      lengthMm: 0,
      letterCount: 0,
      vatCategory: "standard",
      lineDiscountKind: "none",
      lineDiscountValue: 0,
      optional: false,
      optionGroup: "",
      setupFeeCents: 0,
      unitCostCents: 0,
      siteId: "",
      siteName: "",
      apparel: [],
    });
  }

  const quoteId = id();
  const projectTitle = card.repairsWorks
    ? `${card.number} — ${card.repairsWorks}`
    : `${card.number} — ${card.clientTitle || "Job Card"}`;
  const prefix = card.division === "signage" ? c.company.quotePrefixSignage : c.company.quotePrefixBranding;
  const number = await nextNumber(c.sql, c.companyId, prefix);
  const vatMode: VatMode = "exclusive";
  const totals = quoteCalc(c.company, docLines, vatMode, "none", 0, ["A"]);
  const validity = addDays(todayNairobi(), c.company.defaultValidityDays);

  await c.sql`insert into quotations (
    id, company_id, root_id, number, revision, division, client_id, contact_id, project_title, client_ref, status,
    vat_mode, discount_kind, discount_value, selected_options, validity_until, terms, internal_notes, cost_notes,
    prepared_by, lines_json, totals_json, is_template, template_name, tender, created_by, breakdown_display_mode, show_client_logo
  ) values (
    ${quoteId}, ${c.companyId}, ${quoteId}, ${number}, 1, ${card.division},
    ${card.clientId}, null, ${projectTitle}, ${card.number},
    'draft', ${vatMode}, 'none', 0,
    'A', ${validity}, ${c.company.defaultTerms}, ${card.internalNotes || ""},
    '', ${c.userName || "Touchline"}, ${JSON.stringify(docLines)}, ${JSON.stringify(totals)},
    false, '', false, ${c.userId}, 'summary', true
  )`;

  if (!card.quoteId) {
    await c.sql`update job_cards set quote_id = ${quoteId} where id = ${card.id} and company_id = ${c.companyId}`;
  }

  await audit(c, "create", "quotation", quoteId, number);
  return getQuote(userId, quoteId);
}

export async function saveJobCard(
  userId: string,
  input: {
    id: string;
    docDate?: string;
    dateWorkReady?: string;
    repairsWorks?: string;
    siteMeasurements?: string;
    companyRep?: string;
    companyRepDate?: string;
    preparedBy?: string;
    approvedByName?: string;
    pricingMode?: "with_prices" | "technical_no_prices";
    showUnitPrice?: boolean;
    showLineTotal?: boolean;
    status?: string;
    lines?: JobCardLine[];
  }
) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const current = await getJobCard(userId, input.id);
  if (current.status === "signed") throw new Error("A signed job card is locked.");

  const lines = (input.lines ?? current.lines).map((l) => {
    const isLegacySection = l.qty === 0 && l.unitPriceCents === 0 && l.description.startsWith("──");
    const qty = isLegacySection ? 0 : Math.max(1, Number(l.qty) || 1);
    const unitPriceCents = isLegacySection ? 0 : Math.max(0, Number(l.unitPriceCents) || 0);
    return {
      id: clip(l.id, 80) || id(),
      description: clip(l.description, 400),
      qty,
      unitPriceCents,
      totalCents: qty * unitPriceCents,
      sectionTitle: l.sectionTitle ? clip(l.sectionTitle, 200) : undefined,
      siteName: l.siteName ? clip(l.siteName, 160) : undefined,
      apparelBreakdown: l.apparelBreakdown?.slice(0, 40).map((variant) => ({
        size: clip(variant.size, 40),
        color: clip(variant.color, 80),
        qtyMilli: Math.max(0, int(variant.qtyMilli)),
      })),
      breakdownItems: l.breakdownItems && l.breakdownItems.length > 0 ? l.breakdownItems : undefined,
    };
  });

  const subtotalCents = lines.reduce((acc, curr) => acc + curr.totalCents, 0);
  const grandCents = subtotalCents;
  const docDate = input.docDate || current.docDate;
  const dateWorkReady = input.dateWorkReady !== undefined ? clip(input.dateWorkReady, 80) : current.dateWorkReady;
  const repairsWorks = input.repairsWorks !== undefined ? clip(input.repairsWorks, 1000) : current.repairsWorks;
  const siteMeasurements = input.siteMeasurements !== undefined ? clip(input.siteMeasurements, 4000) : current.siteMeasurements;
  const companyRep = input.companyRep !== undefined ? clip(input.companyRep, 120) : current.companyRep;
  const companyRepDate = input.companyRepDate !== undefined ? clip(input.companyRepDate, 80) : current.companyRepDate;
  const preparedBy = input.preparedBy !== undefined ? clip(input.preparedBy, 120) : current.preparedBy ?? "";
  const approvedByName = input.approvedByName !== undefined ? clip(input.approvedByName, 120) : current.approvedByName ?? "";
  const pricingMode = input.pricingMode || current.pricingMode;
  const status = input.status || current.status;

  await c.sql`update job_cards set
    doc_date = ${docDate},
    date_work_ready = ${dateWorkReady},
    repairs_works = ${repairsWorks},
    site_measurements = ${siteMeasurements},
    company_rep = ${companyRep},
    company_rep_date = ${companyRepDate},
    prepared_by = ${preparedBy},
    approved_by_name = ${approvedByName},
    pricing_mode = ${pricingMode},
    show_unit_price = coalesce(${input.showUnitPrice ?? null}, show_unit_price),
    show_line_total = coalesce(${input.showLineTotal ?? null}, show_line_total),
    status = ${status},
    lines_json = ${JSON.stringify(lines)},
    subtotal_cents = ${subtotalCents},
    grand_cents = ${grandCents}
    where id = ${current.id} and company_id = ${c.companyId}`;

  await audit(c, "update", "job_card", current.id, `Status: ${status}`);
  return getJobCard(userId, current.id);
}

export async function deleteDraftJobCard(userId: string, jobCardId: string) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const result = (await c.sql<Row>`
    with target as materialized (
      select id, status, client_signature, client_signed_at
      from job_cards where id = ${jobCardId} and company_id = ${c.companyId}
    ),
    dependencies as materialized (
      select
        target.status,
        (coalesce(target.client_signature, '') <> '' or coalesce(target.client_signed_at, '') <> '') as signed,
        (select count(*) from files where company_id = ${c.companyId} and entity_id = target.id) as files,
        (select count(*) from share_links where company_id = ${c.companyId} and doc_id = target.id) as share_links
      from target
    ),
    eligible as materialized (
      select * from dependencies where status = 'draft' and not signed and files = 0 and share_links = 0
    ),
    deleted as (
      delete from job_cards card using eligible
      where card.id = ${jobCardId} and card.company_id = ${c.companyId}
      returning card.id
    ),
    audit_event as (
      insert into audit_log (company_id, user_id, action, entity, entity_id, detail)
      select ${c.companyId}, ${c.userId}, 'delete', 'job_card', deleted.id, 'Unissued draft job card deleted'
      from deleted
      returning entity_id
    )
    select dependencies.*, (select count(*) from deleted) as deleted_count
    from dependencies
  `)[0];
  if (!result) throw new Error("Job card not found.");
  if (n(result, "deleted_count") !== 1) {
    const blockers = draftDocumentDeletionBlockers({
      status: s(result, "status"),
      signed: b(result, "signed"),
      files: n(result, "files"),
      shareLinks: n(result, "share_links"),
    });
    if (blockers.length > 0) throw new Error(`Cannot delete job card. ${blockers.join(", ")}.`);
    throw new Error("Job card changed before deletion; refresh and try again.");
  }
  return listJobCards(userId);
}

export async function publicSignJobCard(
  shareToken: string,
  clientName: string,
  designation?: string,
  comments?: string,
  signatureData?: string,
  stampData?: string,
) {
  const controlSql = await getSql();
  const link = await findActiveShareLink(controlSql, shareToken);
  if (!link) throw new Error("This link is not valid or has expired.");
  if (s(link, "kind") !== "jobcard") throw new Error("This link is not a job card.");
  const docId = s(link, "doc_id");
  const companyId = s(link, "company_id");
  const sql = await tenantSqlForCompany(controlSql, companyId);
  const row = (await sql<Row>`select * from job_cards where id = ${docId} and company_id = ${companyId}`)[0];
  if (!row) throw new Error("Job card not found.");
  if (s(row, "status") === "signed") throw new Error("This job card has already been signed.");
  if (!signatureData || !signatureData.startsWith("data:image/")) throw new Error("Please sign on screen first.");
  if (signatureData.length > 1_500_000) throw new Error("Signature data is too large.");
  if (stampData && !stampData.startsWith("data:image/")) throw new Error("Invalid stamp image.");
  if (stampData && stampData.length > 2_000_000) throw new Error("Stamp image is too large.");

  const name = must(clientName, "Client Name", 160);
  const title = clip(designation, 120);
  const comm = clip(comments, 600);
  const when = new Date().toISOString();

  await sql`update job_cards set
    status = 'signed',
    client_name = ${name},
    client_designation = ${title},
    client_comments = ${comm},
    client_signature = ${signatureData},
    client_signed_at = ${when},
    stamp_data = ${stampData ?? ""}
    where id = ${docId} and company_id = ${companyId}`;

  return loadPublic(shareToken);
}

export async function signJobCard(
  userId: string,
  jobCardId: string,
  clientName: string,
  signatureData: string,
  designation?: string,
  comments?: string,
  stampData?: string,
) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const current = await getJobCard(userId, jobCardId);
  if (!signatureData || !signatureData.startsWith("data:image/")) throw new Error("Please sign on screen first.");
  if (signatureData.length > 1_500_000) throw new Error("Signature data is too large.");
  if (stampData && !stampData.startsWith("data:image/")) throw new Error("Invalid stamp image.");
  if (stampData && stampData.length > 2_000_000) throw new Error("Stamp image is too large.");

  const name = must(clientName, "Client Name", 160);
  const title = clip(designation, 120);
  const comm = clip(comments, 600);
  const when = new Date().toISOString();

  await c.sql`update job_cards set
    status = 'signed',
    client_name = ${name},
    client_designation = ${title},
    client_comments = ${comm},
    client_signature = ${signatureData},
    client_signed_at = ${when},
    stamp_data = ${stampData ?? ""}
    where id = ${current.id} and company_id = ${c.companyId}`;

  await audit(c, "sign", "job_card", current.id, name);
  return getJobCard(userId, current.id);
}

export async function listInvoices(userId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "viewFinancials");
  const { paid, credited } = await paidMaps(c);
  const rows = await c.sql<Row>`select i.*, cl.name as client_name from invoices i left join clients cl on cl.id = i.client_id
    where i.company_id = ${c.companyId} order by i.created_at desc`;
  const list = [];
  for (const row of rows) {
    const invoice = mapInvoice(row, paid.get(s(row, "id")) ?? 0, credited.get(s(row, "id")) ?? 0);
    invoice.clientName = s(row, "client_name");
    invoice.status = await refreshInvoiceStatus(c, invoice);
    list.push({
      id: invoice.id,
      number: invoice.number || "Draft",
      kind: invoice.kind,
      status: invoice.status,
      division: invoice.division,
      clientName: invoice.clientName,
      docDate: invoice.docDate,
      dueDate: invoice.dueDate,
      grandCents: invoice.totals.grandCents,
      balanceCents: invoice.balanceCents ?? 0,
    });
  }
  return list;
}

async function invoiceById(c: Ctx, invoiceId: string) {
  const { paid, credited } = await paidMaps(c);
  const row = (
    await c.sql<Row>`select i.id, i.company_id, i.number, i.kind, i.status, i.division, i.client_id, i.contact_id,
      i.quote_id, i.job_id, i.project_title, i.lpo_number, i.delivery_note_number, i.doc_date, i.due_date,
      i.vat_mode, i.discount_kind, i.discount_value, i.lines_json, i.totals_json, i.terms,
      i.prepared_by, i.approved_by_name, i.etims_control, i.etims_qr, i.etims_provider, i.void_reason, i.breakdown_display_mode,
      i.created_by, i.created_at, i.updated_at,
      cl.name as client_name, cl.logo_url as client_logo_url, q.number as quote_number from invoices i
      left join clients cl on cl.id = i.client_id left join quotations q on q.id = i.quote_id
      where i.company_id = ${c.companyId} and i.id = ${invoiceId}`
  )[0];
  if (!row) throw new Error("Invoice not found.");
  const invoice = hideCosts(c.effectivePermissions, mapInvoice(row, paid.get(invoiceId) ?? 0, credited.get(invoiceId) ?? 0));
  invoice.status = await refreshInvoiceStatus(c, invoice);
  return invoice;
}

export async function getInvoice(userId: string, invoiceId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "viewFinancials");
  const invoice = await invoiceById(c, invoiceId);
  const credits = await c.sql<Row>`select id, number, amount_cents, reason, status from credit_notes where invoice_id = ${invoiceId} and company_id = ${c.companyId}`;
  const receipts = await c.sql<Row>`
    select r.id, r.number, r.amount_cents, r.status, p.method, p.reference, p.paid_on
    from receipts r
    left join payments p on p.id = r.payment_id
    where r.invoice_id = ${invoiceId} and r.company_id = ${c.companyId}
    order by r.created_at desc
  `;
  return {
    invoice,
    words: amountInWords(invoice.totals.grandCents, c.company.currencyCode),
    balanceWords: amountInWords(Math.max(0, invoice.balanceCents ?? 0), c.company.currencyCode),
    credits: credits.map((row) => ({ id: s(row, "id"), number: s(row, "number"), amountCents: n(row, "amount_cents"), reason: s(row, "reason"), status: s(row, "status") })),
    receipts: receipts.map((row) => ({
      id: s(row, "id"),
      number: s(row, "number"),
      amountCents: n(row, "amount_cents"),
      status: s(row, "status"),
      method: s(row, "method"),
      reference: s(row, "reference"),
      paidOn: s(row, "paid_on"),
    })),
  };
}

export async function createInvoice(
  userId: string,
  input: {
    quoteId?: string;
    jobId?: string;
    clientId?: string;
    projectTitle?: string;
    division?: "branding" | "signage";
    kind?: string;
    percent?: number;
    dueDate?: string;
    terms?: string;
    lpoNumber?: string;
    preparedBy?: string;
    approvedByName?: string;
    vatMode?: "exclusive" | "inclusive" | "exempt";
    lines?: Array<{
      description: string;
      spec?: string;
      qtyMilli: number;
      unitPriceCents: number;
      unit?: string;
      sectionTitle?: string;
    }>;
  }
) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageFinance");
  let quoteId = clip(input.quoteId, 80);
  const jobId = clip(input.jobId, 80);
  if (jobId) {
    const job = (await c.sql<Row>`select client_id, quote_id from jobs
      where id = ${jobId} and company_id = ${c.companyId}`)[0];
    if (!job) throw new Error("Job not found.");
    if (quoteId) {
      const linkedQuoteId = s(job, "quote_id");
      if (linkedQuoteId && linkedQuoteId !== quoteId) {
        throw new Error("The selected quotation must match the selected job.");
      }
    }
  }
  if (quoteId) {
    const quote = (await c.sql<Row>`select id, client_id from quotations
      where id = ${quoteId} and company_id = ${c.companyId}`)[0];
    if (!quote) throw new Error("Quotation not found.");
    if (jobId) {
      const job = (await c.sql<Row>`select client_id from jobs
        where id = ${jobId} and company_id = ${c.companyId}`)[0];
      if (!job || s(job, "client_id") !== s(quote, "client_id")) {
        throw new Error("The selected job must belong to the selected quotation's client.");
      }
    }
  }
  if (!quoteId && !jobId && input.clientId) {
    const clientRow = (await c.sql<Row>`select * from clients where id = ${input.clientId} and company_id = ${c.companyId}`)[0];
    if (!clientRow) throw new Error("Client not found.");
    const client = mapClient(clientRow);
    const vatMode: "exclusive" | "inclusive" | "exempt" =
      input.vatMode === "inclusive" || input.vatMode === "exempt" ? input.vatMode : "exclusive";
    const title = clip(input.projectTitle, 200) || (vatMode === "exempt" ? "Invoice" : "Direct Tax Invoice");
    const inputLines = input.lines && input.lines.length > 0 ? input.lines : null;
    const lines: DocLine[] = inputLines
      ? inputLines.map((l) => ({
          id: id(),
          description: clip(l.description, 400) || "Item",
          spec: clip(l.spec, 300),
          siteId: "",
          siteName: "",
          pricingType: "piece",
          qtyMilli: Math.max(1, Math.round(l.qtyMilli || 1000)),
          unitPriceCents: Math.max(0, Math.round(l.unitPriceCents || 0)),
          unitCostCents: 0,
          vatCategory: vatMode === "exempt" ? "exempt" : "standard",
          unit: clip(l.unit, 20) || "pcs",
          sectionTitle: clip(l.sectionTitle, 160) || undefined,
          optional: false,
          optionGroup: "",
          setupFeeCents: 0,
          lineDiscountKind: "none",
          lineDiscountValue: 0,
          widthMm: 0,
          heightMm: 0,
          apparel: [],
        }))
      : [
          {
            id: id(),
            description: title,
            spec: "",
            siteId: "",
            siteName: "",
            pricingType: "lump",
            qtyMilli: 1000,
            unitPriceCents: 0,
            unitCostCents: 0,
            vatCategory: vatMode === "exempt" ? "exempt" : "standard",
            unit: "job",
            optional: false,
            optionGroup: "",
            setupFeeCents: 0,
            lineDiscountKind: "none",
            lineDiscountValue: 0,
            widthMm: 0,
            heightMm: 0,
            apparel: [],
          },
        ];
    const totals = invoiceCalc(c.company, client, lines, vatMode, "none", 0);
    const invoiceId = id();
    const today = todayNairobi();
    const calculatedDueDate = dateOrNull(clip(input.dueDate, 10)) ?? addDays(today, client.paymentTermsDays);
    const termsText = clip(input.terms, 1000) || c.company.defaultTerms;
    await c.sql`insert into invoices (
      id, company_id, number, kind, status, division, client_id, contact_id, quote_id, job_id, project_title, lpo_number,
      doc_date, due_date, vat_mode, discount_kind, discount_value, lines_json, totals_json, terms, created_by, prepared_by, approved_by_name
    ) values (
      ${invoiceId}, ${c.companyId}, ${""}, ${input.kind === "proforma" ? "proforma" : "full"}, ${"draft"}, ${divisionOf(input.division)}, ${client.id}, null,
      null, null, ${title}, ${clip(input.lpoNumber, 80)}, ${today}, ${calculatedDueDate},
      ${vatMode}, ${"none"}, 0,
      ${JSON.stringify(lines)}, ${JSON.stringify(totals)}, ${termsText}, ${c.userId},
      ${clip(input.preparedBy, 120) || c.userName || "Touchline"}, ${clip(input.approvedByName, 120)}
    )`;
    await audit(c, "create", "invoice", invoiceId, input.kind === "proforma" ? "proforma" : "full");
    return getInvoice(userId, invoiceId);
  }
  if (jobId && !quoteId) {
    const job = (await c.sql<Row>`select * from jobs where id = ${jobId} and company_id = ${c.companyId}`)[0];
    if (!job) throw new Error("Job not found.");
    quoteId = s(job, "quote_id");
    if (!quoteId) {
      const clientRow = (await c.sql<Row>`select * from clients where id = ${s(job, "client_id")} and company_id = ${c.companyId}`)[0];
      if (!clientRow) throw new Error("Client not found.");
      const client = mapClient(clientRow);
      const lines: DocLine[] = [
        {
          id: id(),
          description: s(job, "title"),
          spec: "",
          siteId: "",
          siteName: "",
          pricingType: "lump",
          qtyMilli: 1000,
          unitPriceCents: 0,
          unitCostCents: 0,
          vatCategory: "standard",
          unit: "job",
          optional: false,
          optionGroup: "",
          setupFeeCents: 0,
          lineDiscountKind: "none",
          lineDiscountValue: 0,
          widthMm: 0,
          heightMm: 0,
          apparel: [],
        },
      ];
      const totals = invoiceCalc(c.company, client, lines, "exclusive", "none", 0);
      const invoiceId = id();
      const today = todayNairobi();
      const calculatedDueDate = dateOrNull(clip(input.dueDate, 10)) ?? addDays(today, client.paymentTermsDays);
      await c.sql`insert into invoices (
        id, company_id, number, kind, status, division, client_id, contact_id, quote_id, job_id, project_title, lpo_number,
        doc_date, due_date, vat_mode, discount_kind, discount_value, lines_json, totals_json, terms, created_by, prepared_by, approved_by_name
      ) values (
        ${invoiceId}, ${c.companyId}, ${""}, ${"full"}, ${"draft"}, ${s(job, "division")}, ${client.id}, null,
        null, ${jobId}, ${s(job, "title")}, ${clip(input.lpoNumber ?? s(job, "lpo_number"), 80)}, ${today}, ${calculatedDueDate},
        ${"exclusive"}, ${"none"}, 0,
        ${JSON.stringify(lines)}, ${JSON.stringify(totals)}, ${c.company.defaultTerms}, ${c.userId},
        ${clip(input.preparedBy, 120) || c.userName || "Touchline"}, ${clip(input.approvedByName, 120)}
      )`;
      await audit(c, "create", "invoice", invoiceId, "full");
      return getInvoice(userId, invoiceId);
    }
  }
  const quote = await quoteById(c, must(quoteId, "Quotation", 80));
  if (quote.status === "revised") throw new Error("Open the latest revision.");
  const clientRow = (await c.sql<Row>`select * from clients where id = ${quote.clientId} and company_id = ${c.companyId}`)[0];
  if (!clientRow) throw new Error("Client not found.");
  const client = mapClient(clientRow);
  const kind = ["deposit", "progress", "proforma", "full"].includes(String(input.kind)) ? String(input.kind) : "full";
  if (kind !== "proforma" && quote.status !== "approved" && quote.status !== "accepted") {
    throw new Error("Approve or have the client accept the quotation before invoicing. A proforma can be raised earlier.");
  }
  let lines = quote.lines
    .filter((line) => quote.totals.lines.find((t) => t.id === line.id && t.included))
    .map((line) => ({ ...line, id: id() }));
  if (!lines.length) throw new Error("The quotation has no billable lines.");
  if (kind === "deposit" || kind === "progress") {
    const percent = requireInvoicePercent(input.percent);
    const base = quote.vatMode === "inclusive" ? quote.totals.grandCents : quote.totals.subtotalCents - quote.totals.discountCents;
    const source = lines[0]!;
    lines = [
      {
        ...source,
        id: id(),
        description: `${kind === "deposit" ? "Deposit" : "Progress"} ${percent}% — ${quote.number}`,
        spec: quote.projectTitle,
        pricingType: "lump",
        qtyMilli: 1000,
        unitPriceCents: Math.max(0, mulDivRound(base, percent, 100)),
        unit: "job",
        optional: false,
        optionGroup: "",
        setupFeeCents: 0,
        lineDiscountKind: "none",
        lineDiscountValue: 0,
        widthMm: 0,
        heightMm: 0,
        apparel: [],
      },
    ];
  }
  const totals = invoiceCalc(c.company, client, lines, quote.vatMode, kind === "full" ? quote.discountKind : "none", kind === "full" ? quote.discountValue : 0);
  const invoiceId = id();
  const today = todayNairobi();
  const calculatedDueDate = dateOrNull(clip(input.dueDate, 10)) ?? addDays(today, client.paymentTermsDays);
  await c.sql`insert into invoices (
    id, company_id, number, kind, status, division, client_id, contact_id, quote_id, job_id, project_title, lpo_number,
    doc_date, due_date, vat_mode, discount_kind, discount_value, lines_json, totals_json, terms, created_by, prepared_by, approved_by_name
  ) values (
    ${invoiceId}, ${c.companyId}, ${""}, ${kind}, ${"draft"}, ${quote.division}, ${quote.clientId}, ${quote.contactId || null},
    ${quote.id}, ${jobId || null}, ${quote.projectTitle}, ${clip(input.lpoNumber ?? quote.clientRef, 80)}, ${today}, ${calculatedDueDate},
    ${quote.vatMode}, ${kind === "full" ? quote.discountKind : "none"}, ${kind === "full" ? quote.discountValue : 0},
    ${JSON.stringify(lines)}, ${JSON.stringify(totals)}, ${clip(input.terms ?? quote.terms, 4000)}, ${c.userId},
    ${clip(input.preparedBy, 120) || c.userName || "Touchline"}, ${clip(input.approvedByName, 120)}
  )`;
  await audit(c, "create", "invoice", invoiceId, kind);
  return getInvoice(userId, invoiceId);
}

export async function saveInvoice(
  userId: string,
  input: {
    id: string;
    lines?: DocLine[];
    terms?: string;
    lpoNumber?: string;
    docDate?: string;
    dueDate?: string;
    projectTitle?: string;
    preparedBy?: string;
    approvedByName?: string;
    breakdownDisplayMode?: "detailed" | "summary";
    showUnitPrice?: boolean;
    showLineTotal?: boolean;
  }
) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageFinance");
  const current = await invoiceById(c, must(input.id, "Invoice", 80));
  const visibilityOnly = input.lines === undefined
    && input.terms === undefined
    && input.lpoNumber === undefined
    && input.docDate === undefined
    && input.dueDate === undefined
    && input.projectTitle === undefined
    && input.preparedBy === undefined
    && input.approvedByName === undefined
    && input.breakdownDisplayMode === undefined;
  if (visibilityOnly && (input.showUnitPrice !== undefined || input.showLineTotal !== undefined)) {
    await c.sql`update invoices set
      show_unit_price = coalesce(${input.showUnitPrice ?? null}, show_unit_price),
      show_line_total = coalesce(${input.showLineTotal ?? null}, show_line_total),
      updated_at = now()
      where id = ${current.id} and company_id = ${c.companyId}`;
    await audit(c, "update", "invoice", current.id, "print visibility");
    return getInvoice(userId, current.id);
  }
  if (current.status !== "draft") throw new Error("Issued invoices are locked. Raise a credit note to correct one.");
  const clientRow = (await c.sql<Row>`select * from clients
    where id = ${current.clientId} and company_id = ${c.companyId}`)[0];
  if (!clientRow) throw new Error("Client not found.");
  const client = mapClient(clientRow);
  const lines = input.lines ? asLines(input.lines).filter((line) => line.description) : current.lines;
  const totals = invoiceCalc(c.company, client, lines, current.vatMode, current.discountKind, current.discountValue);
  await c.sql`update invoices set lines_json = ${JSON.stringify(lines)}, totals_json = ${JSON.stringify(totals)},
    terms = ${clip(input.terms ?? current.terms, 4000)}, lpo_number = ${clip(input.lpoNumber ?? current.lpoNumber, 80)},
    doc_date = ${dateOrNull(clip(input.docDate ?? current.docDate, 10))}, due_date = ${dateOrNull(clip(input.dueDate ?? current.dueDate, 10))},
    project_title = ${clip(input.projectTitle ?? current.projectTitle, 200)},
    prepared_by = ${clip(input.preparedBy ?? current.preparedBy, 120)},
    approved_by_name = ${clip(input.approvedByName ?? current.approvedByName, 120)},
    breakdown_display_mode = coalesce(${input.breakdownDisplayMode ?? null}, breakdown_display_mode),
    show_unit_price = coalesce(${input.showUnitPrice ?? null}, show_unit_price),
    show_line_total = coalesce(${input.showLineTotal ?? null}, show_line_total),
    updated_at = now()
    where id = ${current.id} and company_id = ${c.companyId}`;
  await audit(c, "update", "invoice", current.id, "draft");
  return getInvoice(userId, current.id);
}

export async function issueInvoice(userId: string, invoiceId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageFinance");
  const current = await invoiceById(c, invoiceId);
  if (current.status !== "draft") throw new Error("Only a draft can be issued.");
  if (!current.lines.length) throw new Error("Add a line before issuing.");
  const clientRow = (await c.sql<Row>`select * from clients
    where id = ${current.clientId} and company_id = ${c.companyId}`)[0];
  if (!clientRow) throw new Error("Client not found.");
  const client = mapClient(clientRow);
  if (current.kind !== "proforma" && !client.kraPin) {
    await audit(c, "warn", "invoice", invoiceId, "Issued without a client KRA PIN");
  }
  const number = await nextNumber(c.sql, c.companyId, c.company.invPrefix);
  let etims = { provider: "", controlNumber: "", qrPayload: "" };
  if (current.kind !== "proforma") {
    etims = await submitToEtims(c.company.etimsMode, {
      number,
      clientPin: client.kraPin,
      grandCents: current.totals.grandCents,
      vatCents: current.totals.vatCents,
    });
  }
  let qr = "";
  if (etims.qrPayload) {
    try {
      const QR = await import("qrcode");
      qr = await QR.toDataURL(etims.qrPayload, { margin: 1, width: 220 });
    } catch {
      qr = "";
    }
  }
  await c.sql`update invoices set number = ${number}, status = 'issued', etims_control = ${etims.controlNumber},
    etims_qr = ${qr}, etims_provider = ${etims.provider}, updated_at = now()
    where id = ${invoiceId} and company_id = ${c.companyId}`;
  await audit(c, "issue", "invoice", invoiceId, number);
  return getInvoice(userId, invoiceId);
}

export async function deleteDraftInvoice(userId: string, invoiceId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageFinance");
  const result = (await c.sql<Row>`
    with target as materialized (
      select id, status from invoices where id = ${invoiceId} and company_id = ${c.companyId}
    ),
    dependencies as materialized (
      select
        target.status,
        (select count(*) from payments where company_id = ${c.companyId} and invoice_id = target.id) as payments,
        (select count(*) from receipts where company_id = ${c.companyId} and invoice_id = target.id) as receipts,
        (select count(*) from credit_notes where company_id = ${c.companyId} and invoice_id = target.id) as credit_notes,
        (select count(*) from files where company_id = ${c.companyId} and entity_id = target.id) as files,
        (select count(*) from share_links where company_id = ${c.companyId} and doc_id = target.id) as share_links
      from target
    ),
    eligible as materialized (
      select * from dependencies
      where status = 'draft' and payments = 0 and receipts = 0 and credit_notes = 0
        and files = 0 and share_links = 0
    ),
    deleted as (
      delete from invoices invoice using eligible
      where invoice.id = ${invoiceId} and invoice.company_id = ${c.companyId}
      returning invoice.id
    ),
    audit_event as (
      insert into audit_log (company_id, user_id, action, entity, entity_id, detail)
      select ${c.companyId}, ${c.userId}, 'delete', 'invoice', deleted.id, 'Unissued draft invoice deleted'
      from deleted
      returning entity_id
    )
    select dependencies.*, (select count(*) from deleted) as deleted_count
    from dependencies
  `)[0];
  if (!result) throw new Error("Invoice not found.");
  if (n(result, "deleted_count") !== 1) {
    const blockers = draftDocumentDeletionBlockers({
      status: s(result, "status"),
      payments: n(result, "payments"),
      receipts: n(result, "receipts"),
      creditNotes: n(result, "credit_notes"),
      files: n(result, "files"),
      shareLinks: n(result, "share_links"),
    });
    if (blockers.length > 0) throw new Error(`Cannot delete invoice. ${blockers.join(", ")}.`);
    throw new Error("Invoice changed before deletion; refresh and try again.");
  }
  return listInvoices(userId);
}

export async function createCreditNote(userId: string, invoiceId: string, amountCents: number, reason: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageFinance");
  const invoice = await invoiceById(c, invoiceId);
  if (invoice.status === "draft" || invoice.status === "void") throw new Error("Credit an issued invoice, or keep editing the draft.");
  const amount = Math.max(0, int(amountCents));
  if (!amount) throw new Error("Enter the credit amount.");
  if (amount > (invoice.balanceCents ?? 0) + (invoice.paidCents ?? 0)) throw new Error("Credit is larger than the invoice.");
  const noteId = id();
  const number = await nextNumber(c.sql, c.companyId, c.company.cnPrefix);
  await c.sql`insert into credit_notes (id, company_id, number, invoice_id, client_id, reason, amount_cents, created_by)
    values (${noteId}, ${c.companyId}, ${number}, ${invoiceId}, ${invoice.clientId}, ${must(reason, "Reason", 400)}, ${amount}, ${c.userId})`;
  await audit(c, "create", "credit_note", noteId, number);
  return getInvoice(userId, invoiceId);
}

export async function listPayments(userId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "viewFinancials");
  const rows = await c.sql<Row>`select p.*, r.id as receipt_id, r.number as receipt_number, r.status as receipt_status, cl.name as client_name, i.number as invoice_number
    from payments p
    left join receipts r on r.payment_id = p.id
    left join clients cl on cl.id = p.client_id
    left join invoices i on i.id = p.invoice_id
    where p.company_id = ${c.companyId} order by p.paid_on desc, p.created_at desc`;
  return rows.map((row) => ({
    id: s(row, "id"),
    receiptId: s(row, "receipt_id"),
    receiptNumber: s(row, "receipt_number"),
    receiptStatus: s(row, "receipt_status"),
    clientName: s(row, "client_name"),
    invoiceNumber: s(row, "invoice_number"),
    invoiceId: s(row, "invoice_id"),
    amountCents: n(row, "amount_cents"),
    method: s(row, "method"),
    reference: s(row, "reference"),
    paidOn: s(row, "paid_on"),
    status: s(row, "status"),
    verificationStatus: s(row, "verification_status") === "verified" ? "verified" : "recorded",
    verificationReference: s(row, "verification_reference"),
    verifiedAt: s(row, "verified_at"),
  }));
}

export async function recordPayment(userId: string, input: { invoiceId: string; amountCents: number; method: string; reference?: string; paidOn?: string }) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageFinance");
  const invoice = await invoiceById(c, must(input.invoiceId, "Invoice", 80));
  if (invoice.status === "draft" || invoice.status === "void") throw new Error("Issue the invoice before recording a payment.");
  const amount = Math.max(0, int(input.amountCents));
  if (!amount) throw new Error("Enter the amount received.");
  if (amount > (invoice.balanceCents ?? 0)) {
    throw new Error("Payment is larger than the invoice balance.");
  }
  const method = ["mpesa", "bank", "cheque", "cash"].includes(String(input.method)) ? String(input.method) : "bank";
  const payId = id();
  const paidOn = dateOrNull(clip(input.paidOn, 10)) ?? todayNairobi();
  await c.sql`insert into payments (id, company_id, client_id, invoice_id, amount_cents, method, reference, paid_on, created_by)
    values (${payId}, ${c.companyId}, ${invoice.clientId}, ${invoice.id}, ${amount}, ${method}, ${clip(input.reference, 80)}, ${paidOn}, ${c.userId})`;
  const fresh = await invoiceById(c, invoice.id);
  const receiptNo = await nextNumber(c.sql, c.companyId, c.company.rctPrefix);
  const receiptId = id();
  await c.sql`insert into receipts (id, company_id, number, payment_id, client_id, invoice_id, amount_cents, snapshot_json)
    values (${receiptId}, ${c.companyId}, ${receiptNo}, ${payId}, ${invoice.clientId}, ${invoice.id}, ${amount}, ${JSON.stringify({
      grandCents: fresh.totals.grandCents,
      paidCents: fresh.paidCents,
      balanceCents: fresh.balanceCents,
      words: amountInWords(amount, c.company.currencyCode),
    })})`;
  await audit(c, "create", "payment", payId, receiptNo);
  await queuePushEvent(c.companyId, {
    type: "payment_recorded",
    recordId: payId,
    targetPath: `/payments/${encodeURIComponent(receiptId)}`,
  });
  return { receiptId, invoice: fresh, overpaid: (fresh.balanceCents ?? 0) < 0 };
}

export async function voidReceipt(userId: string, receiptId: string, reason: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageFinance");
  const row = (await c.sql<Row>`select * from receipts where id = ${receiptId} and company_id = ${c.companyId}`)[0];
  if (!row) throw new Error("Receipt not found.");
  if (s(row, "status") === "void") throw new Error("Already void.");
  const paymentId = s(row, "payment_id");
  const payment = (await c.sql<Row>`select id from payments
    where id = ${paymentId} and company_id = ${c.companyId}`)[0];
  if (!payment) throw new Error("Receipt payment not found.");
  const why = must(reason, "Reason", 400);
  await c.sql`update receipts set status = 'void' where id = ${receiptId} and company_id = ${c.companyId}`;
  await c.sql`update payments set status = 'void', void_reason = ${why}
    where id = ${paymentId} and company_id = ${c.companyId}`;
  await audit(c, "void", "receipt", receiptId, why);
  return getReceipt(userId, receiptId);
}

export async function getReceipt(userId: string, receiptId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "viewFinancials");
  const row = (
    await c.sql<Row>`select r.*, p.id as payment_id, p.method, p.reference, p.paid_on, p.status as payment_status, p.void_reason,
      p.verification_status, p.verification_reference, p.verified_at,
      cl.name as client_name, i.number as invoice_number, i.totals_json
      from receipts r
      left join payments p on p.id = r.payment_id
      left join clients cl on cl.id = r.client_id
      left join invoices i on i.id = r.invoice_id
      where r.company_id = ${c.companyId} and r.id = ${receiptId}`
  )[0];
  if (!row) throw new Error("Receipt not found.");
  const invoice = s(row, "invoice_id") ? await invoiceById(c, s(row, "invoice_id")) : null;
  return {
    id: s(row, "id"),
    paymentId: s(row, "payment_id"),
    number: s(row, "number"),
    amountCents: n(row, "amount_cents"),
    status: s(row, "status"),
    method: s(row, "method"),
    reference: s(row, "reference"),
    paidOn: s(row, "paid_on"),
    voidReason: s(row, "void_reason"),
    verificationStatus: s(row, "verification_status") === "verified" ? "verified" : "recorded",
    verificationReference: s(row, "verification_reference"),
    verifiedAt: s(row, "verified_at"),
    clientName: s(row, "client_name"),
    clientId: s(row, "client_id"),
    invoiceNumber: s(row, "invoice_number"),
    invoiceId: s(row, "invoice_id"),
    words: amountInWords(n(row, "amount_cents"), c.company.currencyCode),
    invoice,
  };
}

export async function verifyPayment(
  userId: string,
  input: { paymentId: string; verificationReference: string },
) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageFinance");
  const paymentId = must(input.paymentId, "Payment", 80);
  const verificationReference = must(input.verificationReference, "Verification reference", 160);
  const payment = (
    await c.sql<Row>`select id, status, verification_status from payments
      where id = ${paymentId} and company_id = ${c.companyId}`
  )[0];
  if (!payment) throw new Error("Payment not found.");
  if (s(payment, "status") === "void") throw new Error("A voided payment cannot be verified.");

  await c.sql`update payments set
      verification_status = 'verified',
      verification_reference = ${verificationReference},
      verified_by = ${c.userId},
      verified_at = now()
    where id = ${paymentId} and company_id = ${c.companyId}`;
  await audit(c, "verify", "payment", paymentId, verificationReference);
  const receipt = (
    await c.sql<Row>`select id from receipts
      where payment_id = ${paymentId} and company_id = ${c.companyId} limit 1`
  )[0];
  if (!receipt) throw new Error("Payment receipt not found.");
  if (s(payment, "verification_status") !== "verified") {
    await queuePushEvent(c.companyId, {
      type: "payment_verified",
      recordId: paymentId,
      targetPath: `/payments/${encodeURIComponent(s(receipt, "id"))}`,
    });
  }
  return getReceipt(userId, s(receipt, "id"));
}

export async function listClientUnpaidInvoices(userId: string, clientId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "viewFinancials");
  const { paid, credited } = await paidMaps(c);
  const rows = await c.sql<Row>`select * from invoices where company_id = ${c.companyId} and client_id = ${clientId} and status not in ('draft', 'void', 'paid') order by doc_date desc`;
  return rows.map((row) => {
    const inv = mapInvoice(row, paid.get(s(row, "id")) ?? 0, credited.get(s(row, "id")) ?? 0);
    return {
      id: inv.id,
      number: inv.number,
      docDate: inv.docDate,
      projectTitle: inv.projectTitle,
      grandCents: inv.totals.grandCents,
      paidCents: inv.paidCents ?? 0,
      balanceCents: inv.balanceCents ?? 0,
    };
  }).filter((inv) => (inv.balanceCents ?? 0) > 0);
}

export async function recordDirectPayment(
  userId: string,
  input: {
    clientId: string;
    invoiceId?: string;
    amountCents: number;
    method: string;
    reference?: string;
    paidOn?: string;
  }
) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageFinance");
  const clientId = must(input.clientId, "Client", 80);
  const clientRow = (await c.sql<Row>`select id, name from clients where company_id = ${c.companyId} and id = ${clientId}`)[0];
  if (!clientRow) throw new Error("Client not found.");
  const clientName = s(clientRow, "name");
  const amount = Math.max(0, int(input.amountCents));
  if (!amount) throw new Error("Enter the amount received.");
  const method = ["mpesa", "bank", "cheque", "cash"].includes(String(input.method)) ? String(input.method) : "bank";
  const payId = id();
  const paidOn = dateOrNull(clip(input.paidOn, 10)) ?? todayNairobi();
  const ref = clip(input.reference, 80).trim();

  let invoice: Invoice | null = null;
  if (input.invoiceId) {
    invoice = await invoiceById(c, input.invoiceId);
    if (invoice.clientId !== clientId) {
      throw new Error("Invoice does not belong to the selected client.");
    }
    if (invoice.status === "draft" || invoice.status === "void") {
      throw new Error("Cannot allocate payment to a draft or void invoice.");
    }
    if (amount > (invoice.balanceCents ?? 0)) {
      throw new Error("Payment is larger than the selected invoice balance.");
    }
  }

  await c.sql`insert into payments (id, company_id, client_id, invoice_id, amount_cents, method, reference, paid_on, created_by)
    values (${payId}, ${c.companyId}, ${clientId}, ${invoice ? invoice.id : null}, ${amount}, ${method}, ${ref}, ${paidOn}, ${c.userId})`;

  const receiptNo = await nextNumber(c.sql, c.companyId, c.company.rctPrefix);
  const receiptId = id();

  let freshInvoice: Invoice | null = null;
  if (invoice) {
    freshInvoice = await invoiceById(c, invoice.id);
  }

  const snapshot = {
    grandCents: freshInvoice ? freshInvoice.totals.grandCents : amount,
    paidCents: freshInvoice ? freshInvoice.paidCents : amount,
    balanceCents: freshInvoice ? freshInvoice.balanceCents : 0,
    words: amountInWords(amount, c.company.currencyCode),
    clientName,
    isDeposit: !invoice,
  };

  await c.sql`insert into receipts (id, company_id, number, payment_id, client_id, invoice_id, amount_cents, snapshot_json)
    values (${receiptId}, ${c.companyId}, ${receiptNo}, ${payId}, ${clientId}, ${invoice ? invoice.id : null}, ${amount}, ${JSON.stringify(snapshot)})`;

  await audit(c, "create", "payment", payId, receiptNo);
  await queuePushEvent(c.companyId, {
    type: "payment_recorded",
    recordId: payId,
    targetPath: `/payments/${encodeURIComponent(receiptId)}`,
  });
  return {
    receiptId,
    receiptNumber: receiptNo,
    clientName,
    amountCents: amount,
    invoice: freshInvoice,
    overpaid: freshInvoice ? (freshInvoice.balanceCents ?? 0) < 0 : false,
  };
}

export async function clientStatement(userId: string, clientId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "viewFinancials");
  const detail = await getClient(userId, clientId);
  const { paid, credited } = await paidMaps(c);

  const invoiceRows = await c.sql<Row>`select * from invoices where company_id = ${c.companyId} and client_id = ${clientId} and status <> 'draft' and status <> 'void' order by doc_date asc, created_at asc`;
  const invoices = invoiceRows.map((row) => mapInvoice(row, paid.get(s(row, "id")) ?? 0, credited.get(s(row, "id")) ?? 0));

  const paymentRows = await c.sql<Row>`select p.*, r.number as receipt_number, i.number as inv_number
    from payments p
    left join receipts r on r.payment_id = p.id
    left join invoices i on i.id = p.invoice_id and i.company_id = p.company_id
    where p.company_id = ${c.companyId} and p.client_id = ${clientId} and p.status = 'posted'
    order by p.paid_on asc, p.created_at asc`;

  const creditRows = await c.sql<Row>`select cn.*, i.number as inv_number
    from credit_notes cn
    join invoices i on i.id = cn.invoice_id and i.company_id = cn.company_id
    where cn.company_id = ${c.companyId} and i.client_id = ${clientId} and cn.status = 'issued'
    order by cn.created_at asc`;

  type RawItem = {
    date: string;
    type: "invoice" | "payment" | "credit_note";
    reference: string;
    description: string;
    debitCents: number;
    creditCents: number;
    rawDate: string;
  };

  const raw: RawItem[] = [];

  for (const inv of invoices) {
    raw.push({
      date: inv.docDate,
      type: "invoice",
      reference: inv.number || "Invoice",
      description: inv.projectTitle || "Tax Invoice",
      debitCents: inv.totals.grandCents,
      creditCents: 0,
      rawDate: inv.docDate,
    });
  }

  for (const p of paymentRows) {
    const rct = s(p, "receipt_number");
    const invNo = s(p, "inv_number");
    const method = s(p, "method").toUpperCase();
    const ref = s(p, "reference");
    const descParts = [`Payment via ${method}`];
    if (ref) descParts.push(`Ref: ${ref}`);
    if (invNo) descParts.push(`Inv: ${invNo}`);
    raw.push({
      date: s(p, "paid_on"),
      type: "payment",
      reference: rct ? `Receipt ${rct}` : "Payment",
      description: descParts.join(" · "),
      debitCents: 0,
      creditCents: n(p, "amount_cents"),
      rawDate: s(p, "paid_on"),
    });
  }

  for (const cn of creditRows) {
    const invNo = s(cn, "inv_number");
    raw.push({
      date: s(cn, "created_at").slice(0, 10),
      type: "credit_note",
      reference: s(cn, "number") || "Credit Note",
      description: `Credit Note against ${invNo || "invoice"}: ${s(cn, "reason")}`,
      debitCents: 0,
      creditCents: n(cn, "amount_cents"),
      rawDate: s(cn, "created_at").slice(0, 10),
    });
  }

  raw.sort((a, b) => a.rawDate.localeCompare(b.rawDate));

  let running = 0;
  const ledger: StatementLedgerEntry[] = raw.map((item) => {
    running += item.debitCents - item.creditCents;
    return {
      date: item.date,
      type: item.type,
      reference: item.reference,
      description: item.description,
      debitCents: item.debitCents,
      creditCents: item.creditCents,
      runningBalanceCents: running,
    };
  });

  const totalInvoicedCents = invoices.reduce((acc, inv) => acc + inv.totals.grandCents, 0);
  const totalPaidCents = paymentRows.reduce((acc, p) => acc + n(p, "amount_cents"), 0);
  const totalCreditedCents = creditRows.reduce((acc, cn) => acc + n(cn, "amount_cents"), 0);
  const closingBalanceCents = totalInvoicedCents - totalPaidCents - totalCreditedCents;

  const summary: StatementSummary = {
    totalInvoicedCents,
    totalPaidCents,
    totalCreditedCents,
    closingBalanceCents,
  };

  return { ...detail, invoicesFull: invoices, ledger, summary };
}

export async function listRequests(userId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "viewRequests");
  const rows = await c.sql<Row>`select r.*, coalesce(nullif(actor.name, ''), '') as created_by_name
    from requests r
    left join "user" actor on actor.id = r.created_by
    where r.company_id = ${c.companyId}
    order by r.created_at desc`;
  return rows.map((row): RequestRow => ({
    id: s(row, "id"),
    source: s(row, "source"),
    requestType: s(row, "request_type") || "quote",
    contactName: s(row, "contact_name"),
    companyName: s(row, "company_name"),
    phone: s(row, "phone"),
    email: s(row, "email"),
    product: s(row, "product"),
    quantity: s(row, "quantity"),
    deadline: s(row, "deadline"),
    message: s(row, "message"),
    division: divisionOf(s(row, "division")),
    status: s(row, "status"),
    quoteId: s(row, "quote_id"),
    createdAt: s(row, "created_at"),
    createdByName: s(row, "created_by_name"),
  }));
}

export async function createFieldLead(
  userId: string,
  input: {
    contactName: string;
    companyName?: string;
    phone?: string;
    email?: string;
    product: string;
    quantity?: string;
    deadline?: string;
    message?: string;
    division?: "branding" | "signage";
  },
) {
  const c = await contextFor(userId);
  assertWrite(c.effectivePermissions);
  assertCanCreateFieldLead(c.effectivePermissions);
  const requestId = id();
  await c.sql`insert into requests (
    id, company_id, source, contact_name, company_name, phone, email,
    product, quantity, deadline, message, division, status, created_by
  ) values (
    ${requestId}, ${c.companyId}, ${"field"}, ${must(input.contactName, "Contact name", 160)},
    ${clip(input.companyName, 200)}, ${clip(input.phone, 40)}, ${clip(input.email, 160)},
    ${must(input.product, "Product", 240)}, ${clip(input.quantity, 40)}, ${clip(input.deadline, 40)},
    ${clip(input.message, 2000)}, ${divisionOf(input.division)}, ${"new"}, ${c.userId}
  )`;
  await audit(c, "create", "request", requestId, `Field lead: ${must(input.product, "Product", 240)}`);
  return listRequests(userId);
}

export async function convertRequest(userId: string, requestId: string) {
  const c = await contextFor(userId);
  assertWrite(c.effectivePermissions);
  assertPermission(c.effectivePermissions, "viewRequests");
  assertPermission(c.effectivePermissions, "viewCommercialPricing");
  const row = (await c.sql<Row>`select * from requests where id = ${requestId} and company_id = ${c.companyId}`)[0];
  if (!row) throw new Error("Request not found.");
  assertRequestConvertible(s(row, "quote_id"));
  const companyName = s(row, "company_name") || s(row, "contact_name") || "Walk-in client";
  const client = (await c.sql<Row>`select id from clients where company_id = ${c.companyId} and lower(name) = ${companyName.toLowerCase()}`)[0];
  let clientId = s(client ?? {}, "id");
  if (!clientId) {
    const saved = await saveClient(userId, {
      name: companyName,
      clientType: "Corporate",
      physicalAddress: "",
      town: "Nairobi",
      paymentTermsDays: 14,
      notes: "Created from a quote request.",
      flag: "active",
    });
    clientId = saved.client.id;
    if (s(row, "contact_name") || s(row, "phone") || s(row, "email")) {
      await saveContact(userId, {
        clientId,
        name: s(row, "contact_name") || companyName,
        phone: s(row, "phone"),
        whatsapp: s(row, "phone"),
        email: s(row, "email"),
        primaryQuotes: true,
        primaryInvoices: true,
      });
    }
  }
  const qty = Math.max(1000, (Number(String(s(row, "quantity")).replace(/[^\d.]/g, "")) || 1) * 1000);
  const quote = await saveQuote(userId, {
    division: divisionOf(s(row, "division")),
    clientId,
    projectTitle: s(row, "product").slice(0, 200),
    terms: c.company.defaultTerms,
    lines: [
      {
        id: id(),
        description: s(row, "product") || "Requested item",
        spec: s(row, "message").slice(0, 240),
        pricingType: "piece",
        qtyMilli: Number.isFinite(qty) ? Math.trunc(qty) : 1000,
        unitPriceCents: 0,
        widthMm: 0,
        heightMm: 0,
        lengthMm: 0,
        letterCount: 0,
        unit: "pcs",
        vatCategory: "standard",
        lineDiscountKind: "none",
        lineDiscountValue: 0,
        optional: false,
        optionGroup: "",
        setupFeeCents: 0,
        unitCostCents: 0,
        siteId: "",
        siteName: "",
        apparel: [],
      },
    ],
  });
  await c.sql`update requests set status = 'quoted', quote_id = ${quote.quote.id}
    where id = ${requestId} and company_id = ${c.companyId}`;
  await audit(c, "convert", "request", requestId, quote.quote.number);
  return quote;
}

export async function setRequestStatus(userId: string, requestId: string, status: string) {
  const c = await contextFor(userId);
  assertWrite(c.effectivePermissions);
  assertPermission(c.effectivePermissions, "viewRequests");
  const next = ["new", "contacted", "quoted", "closed"].includes(status) ? status : "contacted";
  await c.sql`update requests set status = ${next} where id = ${requestId} and company_id = ${c.companyId}`;
  await audit(c, "update", "request", requestId, next);
  return listRequests(userId);
}

const requestHits = new Map<string, number[]>();

export async function ingestRequest(headerToken: string, body: Record<string, unknown>, ip: string) {
  const controlSql = await getSql();
  const company = (
    await controlSql<Row>`select id, public_request_token from companies
      where public_request_token = ${headerToken} limit 1`
  )[0];
  if (!company || headerToken !== s(company, "public_request_token")) {
    throw new Error("Unauthorized");
  }
  const source = body.source === undefined ? "website" : body.source;
  if (source !== "website" && source !== "client_portal") {
    throw new Error("Request source is invalid.");
  }
  const requestType = customerRequestType(body.requestType);
  const requestedId = body.requestId;
  if (requestedId !== undefined && (
    typeof requestedId !== "string"
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestedId)
  )) {
    throw new Error("Request ID is invalid.");
  }
  let sql = controlSql;
  const tenantMapping = (
    await controlSql<Row>`select database_secret_ref, status
      from company_databases where company_id = ${s(company, "id")}`
  )[0];
  if (tenantMapping) {
    if (s(tenantMapping, "status") !== "active") {
      throw new Error(`Tenant database is ${s(tenantMapping, "status")}; routing is blocked.`);
    }
    sql = await getTenantPostgresSql(s(tenantMapping, "database_secret_ref"), process.env);
  }
  const requestId = typeof requestedId === "string" ? requestedId : id();
  if (typeof requestedId === "string") {
    const existing = (await sql<Row>`select company_id, source from requests where id = ${requestId}`)[0];
    if (existing) {
      if (s(existing, "company_id") !== s(company, "id") || s(existing, "source") !== source) {
        throw new Error("Request ID conflict.");
      }
      return { ok: true, id: requestId, duplicate: true };
    }
  }
  const now = Date.now();
  const stamps = (requestHits.get(ip) ?? []).filter((t) => now - t < 60 * 60 * 1000);
  if (stamps.length >= 30) throw new Error("Too many requests. Try again later.");
  stamps.push(now);
  requestHits.set(ip, stamps);
  const inserted = await sql<Row>`insert into requests (id, company_id, source, request_type, contact_name, company_name, phone, email, product, quantity, deadline, message, division, created_by)
    values (${requestId}, ${s(company, "id")}, ${source}, ${requestType}, ${clip(body.contactName, 160)}, ${clip(body.companyName, 200)},
      ${clip(body.phone, 40)}, ${clip(body.email, 160)}, ${must(body.product, "Product", 240)}, ${clip(body.quantity, 40)},
      ${clip(body.deadline, 40)}, ${clip(body.message, 2000)}, ${divisionOf(body.division)}, ${"public"})
    on conflict (id) do nothing returning id`;
  if (!inserted.length) {
    const existing = (await sql<Row>`select company_id, source from requests where id = ${requestId}`)[0];
    if (!existing || s(existing, "company_id") !== s(company, "id") || s(existing, "source") !== source) {
      throw new Error("Request ID conflict.");
    }
    return { ok: true, id: requestId, duplicate: true };
  }
  await sql`insert into audit_log (company_id, user_id, action, entity, entity_id, detail)
    values (${s(company, "id")}, ${"public"}, ${"create"}, ${"request"}, ${requestId},
      ${source === "website" ? "Website quote request" : "Customer portal request"})`;
  return { ok: true, id: requestId };
}

export async function getCustomerPortalSnapshot(
  requestToken: string,
  portalToken: string,
  email: string,
) {
  const expectedPortalToken = process.env.TOUCHLINE_CUSTOMER_PORTAL_TOKEN?.trim();
  if (!expectedPortalToken) {
    throw new Error("Customer portal integration is not configured.");
  }
  if (!matchesCustomerPortalToken(portalToken, expectedPortalToken)) {
    throw new Error("Unauthorized");
  }

  const normalizedEmail = normalizeCustomerEmail(email);
  if (!normalizedEmail) throw new Error("Email is required.");

  const controlSql = await getSql();
  const company = (
    await controlSql<Row>`select id, public_request_token from companies
      where public_request_token = ${requestToken} limit 1`
  )[0];
  if (!company || s(company, "public_request_token") !== requestToken) {
    throw new Error("Unauthorized");
  }

  const companyId = s(company, "id");
  let sql = controlSql;
  const tenantMapping = (
    await controlSql<Row>`select database_secret_ref, status
      from company_databases where company_id = ${companyId}`
  )[0];
  if (tenantMapping) {
    if (s(tenantMapping, "status") !== "active") {
      throw new Error(`Tenant database is ${s(tenantMapping, "status")}; routing is blocked.`);
    }
    sql = await getTenantPostgresSql(s(tenantMapping, "database_secret_ref"), process.env);
  }

  const contacts = await sql<Row>`select id, client_id from contacts
    where company_id = ${companyId} and lower(trim(email)) = ${normalizedEmail}`;
  const contactIds = contacts.map((row) => s(row, "id"));
  const clientIds = [...new Set(contacts.map((row) => s(row, "client_id")).filter(Boolean))];

  const sharedDocuments = await controlSql<Row>`
    select distinct document_kind, document_id from customer_document_share_events
    where company_id = ${companyId}
      and lower(recipient_email) = ${normalizedEmail}
  `;
  const sharedIdsByKind = new Map<string, string[]>();
  for (const row of sharedDocuments) {
    const kind = s(row, "document_kind");
    const ids = sharedIdsByKind.get(kind) ?? [];
    ids.push(s(row, "document_id"));
    sharedIdsByKind.set(kind, ids);
  }

  const sharedQuoteRows = await controlSql<Row>`
    select distinct quote_id from quote_share_events
    where company_id = ${companyId}
      and lower(recipient_email) = ${normalizedEmail}
  `;
  const sharedQuoteIds = [...new Set([
    ...sharedQuoteRows.map((row) => s(row, "quote_id")),
    ...(sharedIdsByKind.get("quote") ?? []),
  ])];

  const requests = await sql<Row>`
    select r.id, r.request_type, r.product, r.message, r.quantity, r.division, r.status, r.quote_id,
      r.created_at::text as created_at
    from requests r
    where r.company_id = ${companyId}
      and lower(trim(r.email)) = ${normalizedEmail}
    order by r.created_at desc
    limit 100
  `;

  const quotes = await sql<Row>`
    select distinct q.id, q.number, q.project_title, q.division, q.status,
      q.validity_until::text as validity_until, q.updated_at::text as updated_at
    from quotations q
    left join requests r on r.quote_id = q.id
      and r.company_id = q.company_id
      and lower(trim(r.email)) = ${normalizedEmail}
    left join contacts ct on ct.id = q.contact_id
      and ct.client_id = q.client_id
      and ct.company_id = q.company_id
      and lower(trim(ct.email)) = ${normalizedEmail}
    where q.company_id = ${companyId}
      and q.is_template = false
      and q.status in ('approved', 'sent', 'viewed', 'accepted')
      and (r.id is not null or ct.id is not null or q.id = any(${sharedQuoteIds}))
    order by q.updated_at desc
    limit 100
  `;

  const quoteIds = quotes.map((quote) => s(quote, "id"));
  const quoteTitleById = new Map(quotes.map((quote) => [s(quote, "id"), s(quote, "project_title")]));
  const sharePaths = new Map<string, string>();
  if (quoteIds.length > 0) {
    const shareLinks = await controlSql<Row>`
      select doc_id, token from share_links
      where company_id = ${companyId}
        and kind = 'quote'
        and doc_id = any(${quoteIds})
        and revoked_at is null
        and (expires_at is null or expires_at > now())
      order by created_at desc
    `;
    for (const link of shareLinks) {
      const docId = s(link, "doc_id");
      if (!sharePaths.has(docId)) sharePaths.set(docId, `/d/${s(link, "token")}`);
    }
  }

  const jobs = await sql<Row>`select id, number, title, quote_id, division, stage, updated_at::text as updated_at
    from jobs
    where company_id = ${companyId}
      and (client_id = any(${clientIds}) or quote_id = any(${quoteIds}))
    order by updated_at desc
    limit 100`;
  const jobIds = jobs.map((job) => s(job, "id"));

  const deliveryRows = await sql<Row>`select id, number, status, doc_date::text as doc_date, job_id, source_quote_id
    from delivery_notes
    where company_id = ${companyId}
      and status not in ('draft', 'void')
      and (client_id = any(${clientIds}) or job_id = any(${jobIds})
        or source_quote_id = any(${quoteIds}) or id = any(${sharedIdsByKind.get("delivery") ?? []}))
    order by doc_date desc, created_at desc
    limit 100`;
  const deliveries = deliveryRows.flatMap((row) => {
    const status = customerSafeDeliveryStatus(s(row, "status"));
    if (!status) return [];
    return [{
      id: s(row, "id"),
      number: s(row, "number"),
      status,
      docDate: s(row, "doc_date"),
      jobId: s(row, "job_id"),
    }];
  });

  const invoiceRows = await sql<Row>`select i.id, i.number, i.kind, i.status, i.division, i.project_title,
      i.doc_date::text as doc_date, i.due_date::text as due_date, i.totals_json,
      (select coalesce(sum(p.amount_cents), 0) from payments p
        where p.company_id = i.company_id and p.invoice_id = i.id and p.status = 'posted') as paid_cents,
      (select coalesce(sum(cn.amount_cents), 0) from credit_notes cn
        where cn.company_id = i.company_id and cn.invoice_id = i.id and cn.status = 'issued') as credited_cents
    from invoices i
    where i.company_id = ${companyId}
      and i.status not in ('draft', 'void')
      and i.kind <> 'proforma'
      and (i.contact_id = any(${contactIds}) or i.client_id = any(${clientIds})
        or i.quote_id = any(${quoteIds}) or i.job_id = any(${jobIds})
        or i.id = any(${sharedIdsByKind.get("invoice") ?? []}))
    order by i.doc_date desc, i.created_at desc
    limit 100`;

  const today = todayNairobi();
  const invoices = invoiceRows.flatMap((row) => {
    const totals = asTotals(s(row, "totals_json"));
    const paidCents = n(row, "paid_cents");
    const creditedCents = n(row, "credited_cents");
    const balanceCents = balanceOf(totals, paidCents, creditedCents);
    const dueDate = s(row, "due_date");
    const status = customerInvoiceStatus({
      status: s(row, "status"),
      kind: s(row, "kind"),
      dueDate,
      balanceCents,
      settledCents: paidCents + creditedCents,
      today,
    });
    if (!status) return [];
    return [{
      id: s(row, "id"),
      number: s(row, "number"),
      title: s(row, "project_title") || "Invoice",
      division: divisionOf(s(row, "division")),
      status,
      docDate: s(row, "doc_date"),
      dueDate,
      totalCents: totals.grandCents,
      balanceCents,
    }];
  });

  const rateCardRows = await sql<Row>`select id, title, code, division, valid_until::text as valid_until
    from rate_cards
    where company_id = ${companyId} and status = 'active'
      and id = any(${sharedIdsByKind.get("ratecard") ?? []})`;
  const receiptRows = await sql<Row>`select id, number, status, created_at::text as created_at
    from receipts
    where company_id = ${companyId} and status = 'issued'
      and id = any(${sharedIdsByKind.get("receipt") ?? []})`;
  const statementClientIds = sharedIdsByKind.get("statement") ?? [];
  const statementRows = statementClientIds.length > 0
    ? await sql<Row>`select id, name from clients
        where company_id = ${companyId} and id = any(${statementClientIds})`
    : [];
  const jobCardRows = await sql<Row>`select id, number, status, division, doc_date::text as doc_date
    from job_cards
    where company_id = ${companyId} and status not in ('draft', 'void')
      and id = any(${sharedIdsByKind.get("jobcard") ?? []})`;
  const publicDocumentIds = [
    ...invoices.map((invoice) => invoice.id),
    ...deliveries.map((delivery) => delivery.id),
    ...rateCardRows.map((row) => s(row, "id")),
    ...receiptRows.map((row) => s(row, "id")),
    ...statementRows.map((row) => s(row, "id")),
    ...jobCardRows.map((row) => s(row, "id")),
  ];
  const documentSharePaths = new Map<string, string>();
  if (publicDocumentIds.length > 0) {
    const documentLinks = await controlSql<Row>`select kind, doc_id, token from share_links
      where company_id = ${companyId}
        and kind in ('invoice', 'delivery', 'ratecard', 'receipt', 'statement', 'jobcard')
        and doc_id = any(${publicDocumentIds})
        and revoked_at is null
        and (expires_at is null or expires_at > now())
      order by created_at desc`;
    for (const link of documentLinks) {
      const key = `${s(link, "kind")}:${s(link, "doc_id")}`;
      if (!documentSharePaths.has(key)) documentSharePaths.set(key, `/d/${s(link, "token")}`);
    }
  }

  return {
    requests: requests.map((row) => ({
      id: s(row, "id"),
      referenceNumber: `TD-${s(row, "id").slice(0, 8).toUpperCase()}`,
      title: s(row, "product") || "Quotation request",
      requestType: customerRequestType(s(row, "request_type")),
      description: s(row, "message"),
      quantity: s(row, "quantity"),
      division: divisionOf(s(row, "division")),
      status: s(row, "status"),
      createdAt: s(row, "created_at"),
      quoteId: s(row, "quote_id"),
    })),
    quotes: quotes.map((row) => ({
      id: s(row, "id"),
      number: s(row, "number"),
      title: s(row, "project_title"),
      division: divisionOf(s(row, "division")),
      status: s(row, "status"),
      validUntil: s(row, "validity_until"),
      updatedAt: s(row, "updated_at"),
      sharePath: sharePaths.get(s(row, "id")) ?? null,
    })),
    invoices: invoices.map((invoice) => ({
      ...invoice,
      sharePath: documentSharePaths.get(`invoice:${invoice.id}`) ?? null,
    })),
    deliveries: deliveries.map((delivery) => ({
      ...delivery,
      sharePath: documentSharePaths.get(`delivery:${delivery.id}`) ?? null,
    })),
    jobs: jobs.map((row) => ({
      id: s(row, "id"),
      number: s(row, "number"),
      title: quoteTitleById.get(s(row, "quote_id")) || s(row, "title") || "Project",
      division: divisionOf(s(row, "division")),
      status: customerSafeJobStage(s(row, "stage")),
      updatedAt: s(row, "updated_at"),
      deliveryNumbers: deliveries
        .filter((delivery) => delivery.jobId === s(row, "id"))
        .map((delivery) => delivery.number),
    })),
    sharedDocuments: [
      ...rateCardRows.map((row) => {
        const validUntil = s(row, "valid_until");
        return {
          id: s(row, "id"),
          kind: "ratecard",
          number: s(row, "code") || s(row, "id"),
          title: s(row, "title") || "Rate card",
          division: s(row, "division") === "all" ? "all" as const : divisionOf(s(row, "division")),
          status: validUntil && validUntil < todayNairobi() ? "expired" : "shared",
          date: validUntil,
          sharePath: documentSharePaths.get(`ratecard:${s(row, "id")}`) ?? null,
        };
      }),
      ...receiptRows.map((row) => ({
        id: s(row, "id"),
        kind: "receipt",
        number: s(row, "number"),
        title: "Payment receipt",
        division: "branding" as const,
        status: "issued",
        date: s(row, "created_at"),
        sharePath: documentSharePaths.get(`receipt:${s(row, "id")}`) ?? null,
      })),
      ...statementRows.map((row) => ({
        id: s(row, "id"),
        kind: "statement",
        number: s(row, "id"),
        title: `${s(row, "name") || "Account"} statement`,
        division: "branding" as const,
        status: "shared",
        date: "",
        sharePath: documentSharePaths.get(`statement:${s(row, "id")}`) ?? null,
      })),
      ...jobCardRows.map((row) => ({
        id: s(row, "id"),
        kind: "jobcard",
        number: s(row, "number"),
        title: "Job card",
        division: divisionOf(s(row, "division")),
        status: s(row, "status"),
        date: s(row, "doc_date"),
        sharePath: documentSharePaths.get(`jobcard:${s(row, "id")}`) ?? null,
      })),
    ].filter((document) => document.sharePath),
  };
}

export async function listSuppliers(userId: string) {
  const c = await contextFor(userId);
  assertOperationsRead(c.effectivePermissions);
  const suppliers = (await c.sql<Row>`select * from suppliers where company_id = ${c.companyId} order by name`).map(
    (row): Supplier => ({
      id: s(row, "id"),
      name: s(row, "name"),
      phone: s(row, "phone"),
      email: s(row, "email"),
      category: s(row, "category") || "Materials",
      kraPin: s(row, "kra_pin"),
      address: s(row, "address"),
      materials: j<string[]>(s(row, "materials_json"), []),
      notes: s(row, "notes"),
      active: b(row, "active"),
    }),
  );
  const purchases = (await c.sql<Row>`select p.*, s.name as supplier_name from purchases p left join suppliers s on s.id = p.supplier_id where p.company_id = ${c.companyId} order by p.created_at desc`).map(
    (row): Purchase => ({
      id: s(row, "id"),
      number: s(row, "number"),
      supplierId: s(row, "supplier_id"),
      jobId: s(row, "job_id"),
      description: s(row, "description"),
      amountCents: hasPermission(c.effectivePermissions, "viewCosts") ? n(row, "amount_cents") : 0,
      status: s(row, "status"),
      supplierName: s(row, "supplier_name"),
    }),
  );
  return { suppliers, purchases };
}

export async function saveSupplier(userId: string, input: Partial<Supplier>) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const supplierId = clip(input.id, 80) || id();
  const name = must(input.name, "Supplier name");
  const category = clip(input.category, 80) || "Materials";
  const kraPin = clip(input.kraPin, 40);
  const address = clip(input.address, 200);
  const materials = Array.isArray(input.materials) ? input.materials : [];
  const existing = (await c.sql<Row>`select company_id from suppliers where id = ${supplierId}`)[0];
  const mode = companyScopedWriteMode(existing ? s(existing, "company_id") : null, c.companyId, "Supplier");
  if (mode === "insert") {
    await c.sql`insert into suppliers (id, company_id, name, phone, email, category, kra_pin, address, materials_json, notes, active)
      values (${supplierId}, ${c.companyId}, ${name}, ${clip(input.phone, 40)}, ${clip(input.email, 160)},
        ${category}, ${kraPin}, ${address}, ${JSON.stringify(materials)}, ${clip(input.notes, 500)}, ${input.active !== false})`;
  } else {
    await c.sql`update suppliers set name = ${name}, phone = ${clip(input.phone, 40)},
      email = ${clip(input.email, 160)}, category = ${category}, kra_pin = ${kraPin},
      address = ${address}, materials_json = ${JSON.stringify(materials)},
      notes = ${clip(input.notes, 500)}, active = ${input.active !== false}
      where id = ${supplierId} and company_id = ${c.companyId}`;
  }
  await audit(c, mode === "insert" ? "create" : "update", "supplier", supplierId, name);
  return listSuppliers(userId);
}

export async function deleteSupplier(userId: string, supplierId: string) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const row = (await c.sql<Row>`select name from suppliers where id = ${supplierId} and company_id = ${c.companyId}`)[0];
  if (!row) throw new Error("Supplier not found.");

  // Check if purchases exist
  const purchaseCount = n((await c.sql<Row>`select count(*) as c from purchases where supplier_id = ${supplierId} and company_id = ${c.companyId}`)[0], "c");
  if (purchaseCount > 0) {
    throw new Error(`Cannot delete supplier "${s(row, "name")}". There are ${purchaseCount} purchase order record(s) attached.`);
  }

  await c.sql`delete from suppliers where id = ${supplierId} and company_id = ${c.companyId}`;
  await audit(c, "delete", "supplier", supplierId, s(row, "name"));
  return listSuppliers(userId);
}

export async function savePurchase(userId: string, input: { supplierId: string; jobId?: string; description: string; amountCents: number }) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  assertPermission(c.effectivePermissions, "editCosts");
  const supplierId = must(input.supplierId, "Supplier", 80);
  const supplier = (
    await c.sql<Row>`select id from suppliers where id = ${supplierId} and company_id = ${c.companyId}`
  )[0];
  if (!supplier) throw new Error("Supplier not found.");
  const jobId = clip(input.jobId, 80) || null;
  if (jobId) {
    const job = (
      await c.sql<Row>`select id from jobs where id = ${jobId} and company_id = ${c.companyId}`
    )[0];
    if (!job) throw new Error("Job not found.");
  }
  const purchaseId = id();
  const number = await nextNumber(c.sql, c.companyId, c.company.poPrefix);
  await c.sql`insert into purchases (id, company_id, number, supplier_id, job_id, description, amount_cents)
    values (${purchaseId}, ${c.companyId}, ${number}, ${supplierId}, ${jobId},
      ${must(input.description, "Description", 300)}, ${Math.max(0, int(input.amountCents))})`;
  await audit(c, "create", "purchase", purchaseId, number);
  return listSuppliers(userId);
}

export async function markPurchaseReceived(userId: string, purchaseId: string) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  assertPermission(c.effectivePermissions, "editCosts");
  const changed = await transitionPurchaseToReceived(
    c.sql,
    c.companyId,
    purchaseId,
    async (companyId, recordId) => {
      await audit(c, "update", "purchase", recordId, "received");
      await queuePushEvent(companyId, {
        type: "goods_received",
        recordId,
        targetPath: "/suppliers",
      });
    },
  );
  if (!changed) return listSuppliers(userId);
  return listSuppliers(userId);
}

const OPERATIONAL_FORM_PREFIXES: Record<OperationalFormKind, string> = {
  purchase_requisition: "PR",
  purchase_order: "PO",
  goods_received: "GRN",
  material_requisition: "MR",
  variation_order: "VAR",
  work_service_request: "WSR",
};

const OPERATIONAL_FORM_KINDS = new Set<OperationalFormKind>([
  "purchase_requisition",
  "purchase_order",
  "goods_received",
  "material_requisition",
  "variation_order",
  "work_service_request",
]);

function operationalFormKind(value: unknown): OperationalFormKind {
  const kind = String(value || "") as OperationalFormKind;
  if (!OPERATIONAL_FORM_KINDS.has(kind)) throw new Error("Choose a supported form type.");
  return kind;
}

function mapOperationalForm(row: Row): OperationalForm {
  const payload = j<{
    division?: string;
    purpose?: string;
    scope?: string;
    reason?: string;
    location?: string;
    receivedFrom?: string;
    receivedAt?: string;
    condition?: string;
    inspectorName?: string;
    paymentTerms?: string;
    approvalLimitCents?: number;
    lines?: OperationalFormLine[];
    custom?: Record<string, string>;
  }>(row.payload_json, {});
  const division = payload.division === "branding" || payload.division === "signage"
    ? payload.division
    : divisionOf(s(row, "job_division"));
  return {
    id: s(row, "id"),
    companyId: s(row, "company_id"),
    kind: operationalFormKind(row.kind),
    number: s(row, "number"),
    title: s(row, "title"),
    status: (["draft", "submitted", "approved", "rejected", "cancelled"].includes(s(row, "status"))
      ? s(row, "status")
      : "draft") as OperationalFormStatus,
    priority: (["low", "normal", "high", "urgent"].includes(s(row, "priority"))
      ? s(row, "priority")
      : "normal") as OperationalForm["priority"],
    department: s(row, "department"),
    requesterName: s(row, "requester_name"),
    requestedFor: s(row, "requested_for"),
    dueDate: s(row, "due_date"),
    supplierId: s(row, "supplier_id") || undefined,
    supplierName: s(row, "supplier_name") || undefined,
    jobId: s(row, "job_id") || undefined,
    jobNumber: s(row, "job_number") || undefined,
    quoteId: s(row, "quote_id") || undefined,
    invoiceId: s(row, "invoice_id") || undefined,
    payload: {
      division,
      purpose: payload.purpose || "",
      scope: payload.scope || "",
      reason: payload.reason || "",
      location: payload.location || "",
      receivedFrom: payload.receivedFrom || "",
      receivedAt: payload.receivedAt || "",
      condition: payload.condition || "",
      inspectorName: payload.inspectorName || "",
      paymentTerms: payload.paymentTerms || "",
      approvalLimitCents: int(payload.approvalLimitCents),
      lines: Array.isArray(payload.lines) ? payload.lines : [],
      custom: payload.custom && typeof payload.custom === "object" ? payload.custom : {},
    },
    preparedBy: s(row, "prepared_by"),
    submittedBy: s(row, "submitted_by"),
    submittedAt: s(row, "submitted_at"),
    approvedBy: s(row, "approved_by"),
    approvedByName: s(row, "approved_by_name"),
    approvedAt: s(row, "approved_at"),
    rejectedReason: s(row, "rejected_reason"),
    cancelledReason: s(row, "cancelled_reason"),
    createdBy: s(row, "created_by"),
    createdAt: s(row, "created_at"),
    updatedAt: s(row, "updated_at"),
  };
}

export async function listOperationalForms(userId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "viewForms");
  const rows = await c.sql<Row>`
    select f.*, sp.name as supplier_name, j.number as job_number, j.division as job_division
    from operational_forms f
    left join suppliers sp on sp.id = f.supplier_id and sp.company_id = f.company_id
    left join jobs j on j.id = f.job_id and j.company_id = f.company_id
    where f.company_id = ${c.companyId}
    order by f.updated_at desc`;
  return rows.map(mapOperationalForm);
}

export async function getOperationalForm(userId: string, formId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "viewForms");
  const row = (await c.sql<Row>`
    select f.*, sp.name as supplier_name, j.number as job_number, j.division as job_division
    from operational_forms f
    left join suppliers sp on sp.id = f.supplier_id and sp.company_id = f.company_id
    left join jobs j on j.id = f.job_id and j.company_id = f.company_id
    where f.id = ${must(formId, "Form", 80)} and f.company_id = ${c.companyId}`)[0];
  if (!row) throw new Error("Form not found.");
  return mapOperationalForm(row);
}

export async function saveOperationalForm(userId: string, input: {
  id?: string;
  kind: OperationalFormKind;
  title?: string;
  priority?: OperationalForm["priority"];
  department?: string;
  requesterName?: string;
  requestedFor?: string;
  dueDate?: string;
  supplierId?: string;
  jobId?: string;
  quoteId?: string;
  invoiceId?: string;
  payload?: OperationalForm["payload"];
  preparedBy?: string;
}) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageForms");
  const kind = operationalFormKind(input.kind);
  const formId = clip(input.id, 80) || id();
  const current = clip(input.id, 80)
    ? (await c.sql<Row>`select * from operational_forms
        where id = ${clip(input.id, 80)} and company_id = ${c.companyId}`)[0]
    : undefined;
  if (current && s(current, "status") !== "draft" && s(current, "status") !== "rejected") {
    throw new Error("Submitted, approved or cancelled forms cannot be edited.");
  }

  const supplierId = clip(input.supplierId, 80) || null;
  if (supplierId) {
    const supplier = (await c.sql<Row>`select id from suppliers
      where id = ${supplierId} and company_id = ${c.companyId}`)[0];
    if (!supplier) throw new Error("Supplier not found.");
  }
  const jobId = clip(input.jobId, 80) || null;
  if (jobId) {
    const job = (await c.sql<Row>`select id from jobs
      where id = ${jobId} and company_id = ${c.companyId}`)[0];
    if (!job) throw new Error("Job not found.");
  }
  const quoteId = clip(input.quoteId, 80) || null;
  if (quoteId) {
    const quote = (await c.sql<Row>`select id from quotations
      where id = ${quoteId} and company_id = ${c.companyId}`)[0];
    if (!quote) throw new Error("Quotation not found.");
  }

  const payload: OperationalForm["payload"] = input.payload ?? {
    division: "branding",
    lines: [],
    custom: {},
  };
  const lines = (payload.lines ?? []).slice(0, 200).map((line) => ({
    id: clip(line.id, 80) || id(),
    description: clip(line.description, 500),
    quantity: Math.max(0, Number(line.quantity) || 0),
    unit: clip(line.unit, 30),
    amountCents: Math.max(0, int(line.amountCents)),
    notes: clip(line.notes, 1000),
  })).filter((line) => line.description);
  const safePayload = {
    ...payload,
    division: payload.division === "signage" ? "signage" : "branding",
    purpose: clip(payload.purpose, 2000),
    scope: clip(payload.scope, 4000),
    reason: clip(payload.reason, 2000),
    location: clip(payload.location, 500),
    receivedFrom: clip(payload.receivedFrom, 500),
    receivedAt: clip(payload.receivedAt, 80),
    condition: clip(payload.condition, 2000),
    inspectorName: clip(payload.inspectorName, 200),
    paymentTerms: clip(payload.paymentTerms, 1000),
    approvalLimitCents: Math.max(0, int(payload.approvalLimitCents)),
    lines,
    custom: payload.custom ?? {},
  };

  if (current) {
    await c.sql`update operational_forms set
      kind = ${kind},
      title = ${clip(input.title, 300) || s(current, "title") || operationalFormKindLabel(kind)},
      status = 'draft',
      priority = ${input.priority ?? s(current, "priority")},
      department = ${clip(input.department, 200)},
      requester_name = ${clip(input.requesterName, 200) || c.userName},
      requested_for = ${clip(input.requestedFor, 300)},
      due_date = ${dateOrNull(clip(input.dueDate, 10)) ?? ""},
      supplier_id = ${supplierId},
      job_id = ${jobId},
      quote_id = ${quoteId},
      invoice_id = ${clip(input.invoiceId, 80) || null},
      payload_json = ${JSON.stringify(safePayload)},
      prepared_by = ${clip(input.preparedBy, 120) || s(current, "prepared_by") || c.userName},
      rejected_reason = '',
      cancelled_reason = '',
      updated_at = now()
      where id = ${formId} and company_id = ${c.companyId}`;
  } else {
    const number = await nextNumber(c.sql, c.companyId, OPERATIONAL_FORM_PREFIXES[kind]);
    await c.sql`insert into operational_forms (
      id, company_id, kind, number, title, status, priority, department, requester_name,
      requested_for, due_date, supplier_id, job_id, quote_id, invoice_id, payload_json,
      prepared_by, created_by
    ) values (
      ${formId}, ${c.companyId}, ${kind}, ${number},
      ${clip(input.title, 300) || operationalFormKindLabel(kind)},
      'draft', ${input.priority ?? "normal"}, ${clip(input.department, 200)},
      ${clip(input.requesterName, 200) || c.userName},
      ${clip(input.requestedFor, 300)}, ${dateOrNull(clip(input.dueDate, 10)) ?? ""},
      ${supplierId}, ${jobId}, ${quoteId}, ${clip(input.invoiceId, 80) || null},
      ${JSON.stringify(safePayload)},
      ${clip(input.preparedBy, 120) || c.userName}, ${c.userId}
    )`;
  }
  await audit(c, current ? "update" : "create", "operational_form", formId, kind);
  return getOperationalForm(userId, formId);
}

export async function transitionOperationalForm(userId: string, input: {
  id: string;
  action: "submit" | "approve" | "reject" | "cancel";
  reason?: string;
  approvedByName?: string;
}) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageForms");
  const formId = must(input.id, "Form", 80);
  const current = (await c.sql<Row>`select * from operational_forms
    where id = ${formId} and company_id = ${c.companyId}`)[0];
  if (!current) throw new Error("Form not found.");
  const status = s(current, "status");
  if (input.action === "submit") {
    if (!["draft", "rejected"].includes(status)) throw new Error("Only a draft or rejected form can be submitted.");
    await c.sql`update operational_forms set status = 'submitted', submitted_by = ${c.userName},
      submitted_at = now(), rejected_reason = '', approved_by = '', approved_by_name = '',
      approved_at = null, cancelled_reason = '', updated_at = now()
      where id = ${formId} and company_id = ${c.companyId}`;
  } else if (input.action === "approve") {
    if (status !== "submitted") throw new Error("Only a submitted form can be approved.");
    await c.sql`update operational_forms set status = 'approved',
      approved_by = ${c.userId}, approved_by_name = ${clip(input.approvedByName, 120) || c.userName},
      approved_at = now(), rejected_reason = '', cancelled_reason = '', updated_at = now()
      where id = ${formId} and company_id = ${c.companyId}`;
  } else if (input.action === "reject") {
    if (status !== "submitted") throw new Error("Only a submitted form can be rejected.");
    await c.sql`update operational_forms set status = 'rejected',
      rejected_reason = ${clip(input.reason, 1000)}, approved_by = '', approved_by_name = '',
      approved_at = null, updated_at = now()
      where id = ${formId} and company_id = ${c.companyId}`;
  } else {
    if (["approved", "cancelled"].includes(status)) throw new Error("This form cannot be cancelled.");
    await c.sql`update operational_forms set status = 'cancelled',
      cancelled_reason = ${clip(input.reason, 1000)}, updated_at = now()
      where id = ${formId} and company_id = ${c.companyId}`;
  }
  await audit(c, input.action, "operational_form", formId, input.reason || input.action);
  return getOperationalForm(userId, formId);
}

export async function deleteOperationalForm(userId: string, formId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageForms");
  const current = (await c.sql<Row>`select id, status, kind from operational_forms
    where id = ${must(formId, "Form", 80)} and company_id = ${c.companyId}`)[0];
  if (!current) throw new Error("Form not found.");
  if (!["draft", "rejected", "cancelled"].includes(s(current, "status"))) {
    throw new Error("Only draft, rejected or cancelled forms can be deleted.");
  }
  await c.sql`delete from operational_forms
    where id = ${s(current, "id")} and company_id = ${c.companyId}`;
  await audit(c, "delete", "operational_form", s(current, "id"), s(current, "kind"));
  return listOperationalForms(userId);
}

function objectRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} is invalid.`);
  }
  return value as Record<string, unknown>;
}

function mapCustomFormTemplate(row: Row): CustomFormTemplate {
  const savedSchema = parseStoredCustomFormSchema(s(row, "fields_json"));
  const template = normalizeCustomFormTemplate({
    id: s(row, "id"),
    name: s(row, "name"),
    category: s(row, "category"),
    description: s(row, "description"),
    active: b(row, "active"),
    published: b(row, "published"),
    sections: savedSchema.sections,
    fields: savedSchema.fields,
  });
  if (!template.id) throw new Error("Custom form template identifier is missing.");
  return { ...template, id: template.id };
}

function customFormTemplateContent(
  template: Pick<CustomFormTemplate, "name" | "category" | "description" | "sections" | "fields">,
): CustomFormTemplateContent {
  return {
    name: template.name,
    category: template.category,
    description: template.description,
    sections: template.sections,
    fields: template.fields,
  };
}

function mapCustomFormTemplateVersion(row: Row): CustomFormTemplateVersion {
  return {
    version: n(row, "version"),
    template: parseCustomFormTemplateContent(s(row, "snapshot_json")),
    changedByName: s(row, "changed_by_name") || "Earlier version",
    changedAt: s(row, "created_at"),
  };
}

function customFormSnapshot(value: unknown): CustomFormTemplate {
  const template = normalizeCustomFormTemplate(parseCustomFormJson<unknown>(value, "Custom form snapshot"));
  if (!template.id) throw new Error("Custom form snapshot identifier is missing.");
  return { ...template, id: template.id };
}

function mapCustomFormSubmission(row: Row): CustomFormSubmission {
  const template = customFormSnapshot(s(row, "template_snapshot_json"));
  const values = normalizeCustomFormValues(
    template.fields,
    parseCustomFormJson<Record<string, CustomFormValue>>(s(row, "values_json"), "Custom form response"),
  );
  const status = s(row, "status");
  if (!["draft", "submitted", "approved", "rejected", "cancelled"].includes(status)) {
    throw new Error("Custom form submission has an unsupported status.");
  }
  return {
    id: s(row, "id"),
    companyId: s(row, "company_id"),
    number: s(row, "number"),
    status: status as CustomFormSubmission["status"],
    template,
    values,
    createdBy: s(row, "created_by"),
    createdAt: s(row, "created_at"),
    updatedAt: s(row, "updated_at"),
    submittedBy: s(row, "submitted_by"),
    submittedAt: s(row, "submitted_at"),
    approvedByName: s(row, "approved_by_name"),
    approvedAt: s(row, "approved_at"),
    rejectedReason: s(row, "rejected_reason"),
    cancelledReason: s(row, "cancelled_reason"),
  };
}

export async function listCustomFormTemplates(userId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "viewForms");
  const rows = await c.sql<Row>`select * from custom_form_templates
    where company_id = ${c.companyId} and active = true and published = true
    order by category, name`;
  return rows.map(mapCustomFormTemplate);
}

export async function listManagedCustomFormTemplates(userId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageWorkspace");
  const rows = await c.sql<Row>`select * from custom_form_templates
    where company_id = ${c.companyId}
    order by active desc, published desc, category, name`;
  return rows.map(mapCustomFormTemplate);
}

export async function listCustomFormTemplateVersions(userId: string, templateId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageWorkspace");
  const safeTemplateId = must(templateId, "Custom form template", 80);
  const current = (await c.sql<Row>`select id from custom_form_templates
    where id = ${safeTemplateId} and company_id = ${c.companyId}`)[0];
  if (!current) throw new Error("Custom form template not found.");
  const rows = await c.sql<Row>`select version, snapshot_json, changed_by_name, created_at
    from custom_form_template_versions
    where company_id = ${c.companyId} and template_id = ${safeTemplateId}
    order by version desc`;
  return rows.map(mapCustomFormTemplateVersion);
}

export async function saveCustomFormTemplate(userId: string, input: unknown) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageWorkspace");
  const template = normalizeCustomFormTemplate(input);
  if (template.published && !template.active) {
    throw new Error("An archived custom form cannot be published.");
  }
  const templateId = template.id ?? id();
  const content = customFormTemplateContent(template);
  let updated = false;
  await c.sql.transaction(async (sql) => {
    const tx = { ...c, sql };
    const current = template.id
      ? (await sql<Row>`select * from custom_form_templates
          where id = ${template.id} and company_id = ${c.companyId}
          for update`)[0]
      : undefined;
    if (template.id && !current) throw new Error("Custom form template not found.");
    if (template.active) {
      const duplicate = (await sql<Row>`select id from custom_form_templates
        where company_id = ${c.companyId} and active = true
          and lower(name) = ${template.name.toLowerCase()} and id <> ${templateId}`)[0];
      if (duplicate) throw new Error("An active custom form already uses this name.");
    }
    if (current) {
      const previousContent = customFormTemplateContent(mapCustomFormTemplate(current));
      updated = JSON.stringify(previousContent) !== JSON.stringify(content);
      await sql`update custom_form_templates set
        name = ${template.name},
        category = ${template.category},
        description = ${template.description},
        fields_json = ${JSON.stringify({ version: 1, sections: template.sections, fields: template.fields })},
        active = ${template.active},
        published = ${template.published},
        updated_at = now()
        where id = ${templateId} and company_id = ${c.companyId}`;
    } else {
      updated = true;
      await sql`insert into custom_form_templates (
        id, company_id, name, category, description, fields_json, active, published, created_by
      ) values (
        ${templateId}, ${c.companyId}, ${template.name}, ${template.category},
        ${template.description}, ${JSON.stringify({ version: 1, sections: template.sections, fields: template.fields })},
        ${template.active}, ${template.published}, ${c.userId}
      )`;
    }
    if (updated) {
      const latestVersion = (await sql<Row>`select coalesce(max(version), 0) as version
        from custom_form_template_versions
        where company_id = ${c.companyId} and template_id = ${templateId}`)[0];
      await sql`insert into custom_form_template_versions (
        company_id, template_id, version, snapshot_json, changed_by, changed_by_name
      ) values (
        ${c.companyId}, ${templateId}, ${n(latestVersion, "version") + 1},
        ${JSON.stringify(content)}, ${c.userId}, ${c.userName}
      )`;
    }
    await audit(tx, current ? "update" : "create", "custom_form_template", templateId, template.name);
  });
  return listManagedCustomFormTemplates(userId);
}

export async function setCustomFormTemplateActive(userId: string, input: unknown) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageWorkspace");
  const request = objectRecord(input, "Custom form template");
  const templateId = must(request.id, "Custom form template", 80);
  if (typeof request.active !== "boolean") throw new Error("Choose whether the form template is active.");
  const current = (await c.sql<Row>`select name from custom_form_templates
    where id = ${templateId} and company_id = ${c.companyId}`)[0];
  if (!current) throw new Error("Custom form template not found.");
  if (request.active) {
    const duplicate = (await c.sql<Row>`select id from custom_form_templates
      where company_id = ${c.companyId} and active = true
        and lower(name) = ${s(current, "name").toLowerCase()} and id <> ${templateId}`)[0];
    if (duplicate) throw new Error("An active custom form already uses this name.");
  }
  await c.sql`update custom_form_templates
    set active = ${request.active},
      published = case when ${request.active} then published else false end,
      updated_at = now()
    where id = ${templateId} and company_id = ${c.companyId}`;
  await audit(c, request.active ? "restore" : "archive", "custom_form_template", templateId, s(current, "name"));
  return listManagedCustomFormTemplates(userId);
}

export async function setCustomFormTemplatePublished(userId: string, input: unknown) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageWorkspace");
  const request = objectRecord(input, "Custom form template");
  const templateId = must(request.id, "Custom form template", 80);
  if (typeof request.published !== "boolean") {
    throw new Error("Choose whether the form template is published.");
  }
  const current = (await c.sql<Row>`select name, active from custom_form_templates
    where id = ${templateId} and company_id = ${c.companyId}`)[0];
  if (!current) throw new Error("Custom form template not found.");
  if (request.published && !b(current, "active")) {
    throw new Error("Restore the archived form before publishing it.");
  }
  await c.sql`update custom_form_templates
    set published = ${request.published}, updated_at = now()
    where id = ${templateId} and company_id = ${c.companyId}`;
  await audit(c, request.published ? "publish" : "unpublish", "custom_form_template", templateId, s(current, "name"));
  return listManagedCustomFormTemplates(userId);
}

export async function listCustomFormSubmissions(userId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "viewForms");
  const rows = await c.sql<Row>`select * from custom_form_submissions
    where company_id = ${c.companyId}
      and exists (
        select 1 from custom_form_templates t
        where t.id = custom_form_submissions.template_id
          and t.company_id = custom_form_submissions.company_id
          and t.active = true and t.published = true
      )
    order by created_at desc, id desc`;
  return rows.map(mapCustomFormSubmission);
}

export async function getCustomFormSubmission(userId: string, submissionId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "viewForms");
  const row = (await c.sql<Row>`select * from custom_form_submissions
    where id = ${must(submissionId, "Custom form submission", 80)} and company_id = ${c.companyId}`)[0];
  if (!row) throw new Error("Custom form submission not found.");
  return mapCustomFormSubmission(row);
}

export async function saveCustomFormSubmission(userId: string, input: unknown) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageForms");
  assertPermission(c.effectivePermissions, "viewForms");
  const request = objectRecord(input, "Custom form response");
  if (request.action !== "save" && request.action !== "submit") {
    throw new Error("Choose whether to save or submit the custom form.");
  }
  const submissionId = clip(request.id, 80);
  const templateId = must(request.templateId, "Custom form template", 80);
  const current = submissionId
    ? (await c.sql<Row>`select * from custom_form_submissions
        where id = ${submissionId} and company_id = ${c.companyId}`)[0]
    : undefined;
  if (submissionId && !current) throw new Error("Custom form submission not found.");
  if (current && !["draft", "rejected"].includes(s(current, "status"))) {
    throw new Error("Only draft or rejected custom forms can be edited.");
  }
  if (current && s(current, "template_id") !== templateId) {
    throw new Error("A custom form submission cannot change its template.");
  }
  const templateRow = current
    ? undefined
    : (await c.sql<Row>`select * from custom_form_templates
        where id = ${templateId} and company_id = ${c.companyId}
          and active = true and published = true`)[0];
  let template: CustomFormTemplate;
  if (current) {
    template = customFormSnapshot(s(current, "template_snapshot_json"));
  } else {
    if (!templateRow) throw new Error("Custom form template not found or archived.");
    template = mapCustomFormTemplate(templateRow);
  }
  const values = normalizeCustomFormValues(template.fields, request.values);
  const nextStatus = request.action === "submit" ? "submitted" : "draft";
  const formId = submissionId || id();
  const number = current
    ? s(current, "number")
    : `CF-${nairobiYear()}-${formId.slice(0, 8).toUpperCase()}`;
  if (current) {
    await c.sql`update custom_form_submissions set
      status = ${nextStatus},
      values_json = ${JSON.stringify(values)},
      submitted_by = ${request.action === "submit" ? c.userName : ""},
      submitted_at = ${request.action === "submit" ? new Date().toISOString() : null},
      approved_by = '',
      approved_by_name = '',
      approved_at = null,
      rejected_reason = '',
      cancelled_reason = '',
      updated_at = now()
      where id = ${formId} and company_id = ${c.companyId}`;
  } else {
    await c.sql`insert into custom_form_submissions (
      id, company_id, template_id, template_name, template_snapshot_json, number, status,
      values_json, created_by, submitted_by, submitted_at
    ) values (
      ${formId}, ${c.companyId}, ${templateId}, ${template.name}, ${JSON.stringify(template)},
      ${number}, ${nextStatus}, ${JSON.stringify(values)}, ${c.userId},
      ${request.action === "submit" ? c.userName : ""},
      ${request.action === "submit" ? new Date().toISOString() : null}
    )`;
  }
  await audit(c, current ? "update" : "create", "custom_form_submission", formId, `${number} ${nextStatus}`);
  return getCustomFormSubmission(userId, formId);
}

export async function transitionCustomFormSubmission(userId: string, input: unknown) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "manageForms");
  assertPermission(c.effectivePermissions, "viewForms");
  const request = objectRecord(input, "Custom form action");
  const submissionId = must(request.id, "Custom form submission", 80);
  if (request.action !== "approve" && request.action !== "reject" && request.action !== "cancel") {
    throw new Error("Choose a supported custom form action.");
  }
  const current = (await c.sql<Row>`select status, number from custom_form_submissions
    where id = ${submissionId} and company_id = ${c.companyId}`)[0];
  if (!current) throw new Error("Custom form submission not found.");
  const status = s(current, "status");
  if (request.action === "approve" || request.action === "reject") {
    if (status !== "submitted") throw new Error("Only a submitted custom form can be approved or rejected.");
    if (request.action === "approve") {
      await c.sql`update custom_form_submissions set status = 'approved',
        approved_by = ${c.userId},
        approved_by_name = ${clip(request.approvedByName, 120) || c.userName},
        approved_at = now(), rejected_reason = '', updated_at = now()
        where id = ${submissionId} and company_id = ${c.companyId}`;
    } else {
      const reason = must(request.reason, "Rejection reason", 1000);
      await c.sql`update custom_form_submissions set status = 'rejected',
        rejected_reason = ${reason}, approved_by = '', approved_by_name = '',
        approved_at = null, updated_at = now()
        where id = ${submissionId} and company_id = ${c.companyId}`;
    }
  } else {
    if (["approved", "cancelled"].includes(status)) {
      throw new Error("Approved or cancelled custom forms cannot be cancelled.");
    }
    await c.sql`update custom_form_submissions set status = 'cancelled',
      cancelled_reason = ${clip(request.reason, 1000)}, updated_at = now()
      where id = ${submissionId} and company_id = ${c.companyId}`;
  }
  await audit(c, request.action, "custom_form_submission", submissionId, s(current, "number"));
  return getCustomFormSubmission(userId, submissionId);
}

export function operationalFormKindLabel(kind: OperationalFormKind): string {
  const labels: Record<OperationalFormKind, string> = {
    purchase_requisition: "Purchase Requisition",
    purchase_order: "Purchase Order",
    goods_received: "Goods Received / Inspection",
    material_requisition: "Material Requisition",
    variation_order: "Variation / Change Order",
    work_service_request: "Work / Service Request",
  };
  return labels[kind];
}

export async function listCompliance(userId: string) {
  const c = await contextFor(userId);
  assertOperationsRead(c.effectivePermissions);
  const rows = await c.sql<Row>`select * from compliance_docs where company_id = ${c.companyId} order by name`;
  return rows.map((row): ComplianceDoc => ({ id: s(row, "id"), name: s(row, "name"), reference: s(row, "reference"), expiresOn: s(row, "expires_on"), notes: s(row, "notes") }));
}

export async function saveCompliance(userId: string, input: Partial<ComplianceDoc>) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  const docId = clip(input.id, 80) || id();
  const name = must(input.name, "Document name");
  const existing = (await c.sql<Row>`select company_id from compliance_docs where id = ${docId}`)[0];
  const mode = complianceWriteMode(existing ? s(existing, "company_id") : null, c.companyId);
  const reference = clip(input.reference, 80);
  const expiresOn = dateOrNull(clip(input.expiresOn, 10));
  const notes = clip(input.notes, 500);
  if (mode === "insert") {
    await c.sql`insert into compliance_docs (id, company_id, name, reference, expires_on, notes)
      values (${docId}, ${c.companyId}, ${name}, ${reference}, ${expiresOn}, ${notes})`;
  } else {
    await c.sql`update compliance_docs set name = ${name}, reference = ${reference},
      expires_on = ${expiresOn}, notes = ${notes}
      where id = ${docId} and company_id = ${c.companyId}`;
  }
  await audit(c, "update", "compliance", docId, name);
  return listCompliance(userId);
}

export async function deleteCompliance(userId: string, id: string) {
  const c = await contextFor(userId);
  assertOperationsWrite(c.effectivePermissions);
  await c.sql`delete from compliance_docs where company_id = ${c.companyId} and id = ${clip(id, 80)}`;
  await audit(c, "delete", "compliance", id, "Document removed");
  return listCompliance(userId);
}

export async function listFiles(userId: string, entity: string, entityId: string) {
  const c = await contextFor(userId);
  const safeEntity = assertFileAccess(c.effectivePermissions, entity);
  const rows = await c.sql<Row>`select id, entity, entity_id, label, filename, mime, created_at from files
    where company_id = ${c.companyId} and entity = ${safeEntity} and entity_id = ${clip(entityId, 80)} order by created_at desc`;
  return rows.map((row): FileMeta => ({ id: s(row, "id"), entity: s(row, "entity"), entityId: s(row, "entity_id"), label: s(row, "label"), filename: s(row, "filename"), mime: s(row, "mime"), createdAt: s(row, "created_at") }));
}

export async function listCatalogThumbnails(userId: string): Promise<Record<string, string>> {
  const c = await contextFor(userId);
  assertCatalogRead(c.effectivePermissions);
  const rows = await c.sql<Row>`
    select distinct on (entity_id) entity_id, mime, data_base64
    from files
    where company_id = ${c.companyId} and entity = 'catalog'
    order by entity_id, created_at asc
  `;
  const result: Record<string, string> = {};
  for (const row of rows) {
    const entityId = s(row, "entity_id");
    const mime = s(row, "mime");
    const base64 = s(row, "data_base64");
    if (entityId && base64) {
      result[entityId] = `data:${mime || "image/webp"};base64,${base64}`;
    }
  }
  return result;
}

export async function uploadFile(userId: string, input: { entity: string; entityId: string; filename: string; mime: string; dataBase64: string; label?: string }) {
  const c = await contextFor(userId);
  const entity = assertFileAccess(c.effectivePermissions, input.entity, true);
  if (!input.dataBase64 || input.dataBase64.length > 5_500_000) throw new Error("File is empty or too large (max about 4 MB).");
  const entityId = must(input.entityId, "Record", 80);
  if (entity === "catalog") {
    const target = (await c.sql<Row>`select id from catalog_items
      where id = ${entityId} and company_id = ${c.companyId}`)[0];
    if (!target) throw new Error("Catalog item not found.");
  } else if (entity === "job") {
    const target = (await c.sql<Row>`select id from jobs
      where id = ${entityId} and company_id = ${c.companyId}`)[0];
    if (!target) throw new Error("Job not found.");
  } else if (entity === "delivery") {
    const target = (await c.sql<Row>`select id from delivery_notes
      where id = ${entityId} and company_id = ${c.companyId}`)[0];
    if (!target) throw new Error("Delivery note not found.");
  } else if (entity === "job_card") {
    const target = (await c.sql<Row>`select id from job_cards
      where id = ${entityId} and company_id = ${c.companyId}`)[0];
    if (!target) throw new Error("Job card not found.");
  }
  const fileId = id();
  await c.sql`insert into files (id, company_id, entity, entity_id, label, filename, mime, data_base64, created_by)
    values (${fileId}, ${c.companyId}, ${entity}, ${entityId},
      ${clip(input.label, 80)}, ${must(input.filename, "Filename", 180)}, ${clip(input.mime, 80) || "application/octet-stream"}, ${input.dataBase64}, ${c.userId})`;
  await audit(c, "upload", entity, input.entityId, input.filename);
  return listFiles(userId, entity, input.entityId);
}

export async function getFile(userId: string, fileId: string) {
  const c = await contextFor(userId);
  const row = (await c.sql<Row>`select entity, filename, mime, data_base64 from files where id = ${fileId} and company_id = ${c.companyId}`)[0];
  if (!row) throw new Error("File not found.");
  assertFileAccess(c.effectivePermissions, s(row, "entity"));
  return { filename: s(row, "filename"), mime: s(row, "mime"), dataBase64: s(row, "data_base64") };
}

export async function deleteFile(userId: string, fileId: string) {
  const c = await contextFor(userId);
  const row = (await c.sql<Row>`select entity, entity_id, filename from files where id = ${fileId} and company_id = ${c.companyId}`)[0];
  if (!row) throw new Error("File not found.");
  assertFileAccess(c.effectivePermissions, s(row, "entity"), true);
  const artworkReference = (
    await c.sql<Row>`select id from job_artwork_revisions
      where company_id = ${c.companyId} and file_id = ${fileId} limit 1`
  )[0];
  if (artworkReference) {
    throw new Error("This file is part of artwork revision history. Add a new revision instead of deleting it.");
  }
  await c.sql`delete from files where id = ${fileId} and company_id = ${c.companyId}`;
  await audit(c, "delete", s(row, "entity"), s(row, "entity_id"), s(row, "filename"));
  return listFiles(userId, s(row, "entity"), s(row, "entity_id"));
}

export async function createShareLink(userId: string, kind: string, docId: string) {
  const c = await contextFor(userId);
  if (!isShareDocumentKind(kind)) throw new Error("Unknown document.");
  assertCanManageShareLink(c.effectivePermissions, kind);
  const safeDocId = must(docId, "Document", 100);
  await assertShareTarget(c.sql, c.companyId, kind, safeDocId);
  const candidateToken = token();
  const controlSql = await getSql();
  const { token: shareToken, expiresAt, replacedTokens } = await createShareLinkRecord(
    controlSql,
    candidateToken,
    c.companyId,
    kind,
    safeDocId,
  );
  if (replacedTokens.length) {
    await audit(c, "revoke", "share_link", `${kind}:${safeDocId}`, "Previous active link replaced.");
  }
  await audit(c, "share", kind, safeDocId, replacedTokens.length ? "link; previous active link replaced" : "link");
  if (kind === "quote") {
    const quote = await quoteById(c, safeDocId);
    if (quote.status === "draft") await c.sql`update quotations set status = 'sent', updated_at = now() where id = ${safeDocId} and company_id = ${c.companyId}`;
  }
  return { path: `/d/${shareToken}`, expiresAt };
}

export async function listShareLinks(userId: string, kind: string, docId: string) {
  const c = await contextFor(userId);
  if (!isShareDocumentKind(kind)) throw new Error("Unknown document.");
  assertCanManageShareLink(c.effectivePermissions, kind);
  const safeDocId = must(docId, "Document", 100);
  await assertShareTarget(c.sql, c.companyId, kind, safeDocId);
  const rows = await c.sql<Row>`
    select sl.token, sl.created_at::text as created_at, sl.expires_at::text as expires_at,
      sl.revoked_at::text as revoked_at, count(a.id)::int as access_count,
      max(a.accessed_at)::text as last_accessed_at,
      (sl.revoked_at is null and (sl.expires_at is null or sl.expires_at > now())) as active
    from share_links sl
    left join share_link_accesses a on a.token = sl.token
    where sl.company_id = ${c.companyId} and sl.kind = ${kind} and sl.doc_id = ${safeDocId}
    group by sl.token
    order by sl.created_at desc
  `;
  return rows.map((row) => ({
    token: s(row, "token"),
    path: `/d/${s(row, "token")}`,
    createdAt: s(row, "created_at"),
    expiresAt: s(row, "expires_at"),
    revokedAt: s(row, "revoked_at"),
    accessCount: n(row, "access_count"),
    lastAccessedAt: s(row, "last_accessed_at"),
    active: b(row, "active"),
  }));
}

export async function revokeShareLink(userId: string, shareToken: string) {
  const c = await contextFor(userId);
  const safeToken = must(shareToken, "Share link", 100);
  const existing = (await c.sql<Row>`select kind from share_links
    where token = ${safeToken} and company_id = ${c.companyId}`)[0];
  const kind = s(existing ?? {}, "kind");
  if (!existing || !isShareDocumentKind(kind)) {
    throw new Error("Share link not found or already revoked.");
  }
  assertCanManageShareLink(c.effectivePermissions, kind);
  const revoked = await c.sql<Row>`
    update share_links set revoked_at = now()
    where token = ${safeToken} and company_id = ${c.companyId} and revoked_at is null
    returning kind, doc_id
  `;
  if (!revoked.length) throw new Error("Share link not found or already revoked.");
  await audit(
    c,
    "revoke",
    "share_link",
    `${s(revoked[0]!, "kind")}:${s(revoked[0]!, "doc_id")}`,
    "Public link revoked.",
  );
  return { ok: true };
}

export async function logSend(
  userId: string,
  entity: string,
  entityId: string,
  channel: string,
  recipientEmail?: string,
) {
  const c = await contextFor(userId);
  const sendKinds: Record<string, ShareDocumentKind> = {
    quotation: "quote",
    invoice: "invoice",
    delivery: "delivery",
    receipt: "receipt",
    statement: "statement",
    job_card: "jobcard",
    rate_card: "ratecard",
  };
  const kind = sendKinds[entity];
  if (!kind) throw new Error("Unknown document.");
  assertCanManageShareLink(c.effectivePermissions, kind);
  if (!["email", "whatsapp", "share_sheet"].includes(channel)) {
    throw new Error("This sharing channel cannot be linked to a customer account.");
  }
  let normalizedRecipientEmail: string | undefined;
  if (entity === "quotation") {
    const quote = await quoteById(c, entityId);
    if (quote.status === "draft") await c.sql`update quotations set status = 'sent', updated_at = now()
      where id = ${entityId} and company_id = ${c.companyId}`;
  }
  if (recipientEmail) {
    const parsedEmail = CustomerPortalEmailSchema.safeParse(recipientEmail);
    if (!parsedEmail.success) throw new Error("A valid customer email is required to link this document to an account.");
    await assertShareTarget(c.sql, c.companyId, kind, entityId);
    normalizedRecipientEmail = normalizeCustomerEmail(parsedEmail.data);
  }
  await audit(c, "send", entity, entityId, channel);
  if (normalizedRecipientEmail) {
    const controlSql = await getSql();
    await controlSql`insert into customer_document_share_events (
      company_id, document_kind, document_id, recipient_email, channel, sent_by
    ) values (${c.companyId}, ${kind}, ${entityId}, ${normalizedRecipientEmail}, ${channel}, ${userId})`;
    if (kind === "quote") {
      await controlSql`
        insert into quote_share_events (company_id, quote_id, recipient_email, channel, sent_by)
        values (${c.companyId}, ${entityId}, ${normalizedRecipientEmail}, ${channel}, ${userId})
      `;
    }
  }
  return { ok: true };
}

export async function lookupShareMeta(shareToken: string): Promise<{ title: string; description: string; image: string } | null> {
  try {
    const controlSql = await getSql();
    const link = await findActiveShareLink(controlSql, shareToken);
    if (!link) return null;
    const kind = s(link, "kind");
    const docId = s(link, "doc_id");
    const companyId = s(link, "company_id");
    const sql = await tenantSqlForCompany(controlSql, companyId);
    const companyRow = (await sql<Row>`select * from companies where id = ${companyId}`)[0];
    const company = companyRow ? mapCompany(companyRow) : undefined;
    const labelForDivision = (value: string) =>
      value === "branding" || value === "signage"
        ? divisionDisplayName(value, company)
        : company?.tradingName || "Touchline";

    if (kind === "delivery") {
      const row = (await sql<Row>`select d.number, d.division, cl.name as client_name from delivery_notes d left join clients cl on cl.id = d.client_id and cl.company_id = ${companyId} where d.id = ${docId} and d.company_id = ${companyId}`)[0];
      if (!row) return null;
      const division = s(row, "division");
      const num = s(row, "number") || "Draft";
      const client = s(row, "client_name") || "Client";
      const brandName = labelForDivision(division);
      const image = division === "signage" ? "/brand/og-signage.jpg" : division === "branding" ? "/brand/og-branding.jpg" : "/og.jpg";
      return {
        title: `${brandName} — Delivery Note ${num}`,
        description: `Delivery Note for ${client}. Review and acknowledge receipt online.`,
        image,
      };
    }

    if (kind === "jobcard") {
      const row = (await sql<Row>`select jc.number, jc.division, cl.name as client_name from job_cards jc left join clients cl on cl.id = jc.client_id and cl.company_id = ${companyId} where jc.id = ${docId} and jc.company_id = ${companyId}`)[0];
      if (!row) return null;
      const division = s(row, "division");
      const num = s(row, "number") || "Job Card";
      const client = s(row, "client_name") || "Client";
      const brandName = labelForDivision(division);
      const image = division === "signage" ? "/brand/og-signage.jpg" : division === "branding" ? "/brand/og-branding.jpg" : "/og.jpg";
      return {
        title: `${brandName} — Job Card ${num}`,
        description: `Job Card for ${client}. Review and sign off work completion online.`,
        image,
      };
    }

    if (kind === "quote") {
      const row = (await sql<Row>`select q.number, q.division, q.project_title, cl.name as client_name from quotations q left join clients cl on cl.id = q.client_id and cl.company_id = ${companyId} where q.id = ${docId} and q.company_id = ${companyId}`)[0];
      if (!row) return null;
      const division = s(row, "division");
      const num = s(row, "number") || "Draft";
      const client = s(row, "client_name") || "Client";
      const project = s(row, "project_title");
      const brandName = labelForDivision(division);
      const image = division === "signage" ? "/brand/og-signage.jpg" : division === "branding" ? "/brand/og-branding.jpg" : "/og.jpg";
      return {
        title: `${brandName} — Quotation ${num}`,
        description: project ? `Quotation for ${project} (${client})` : `Quotation for ${client}`,
        image,
      };
    }

    if (kind === "invoice") {
      const row = (await sql<Row>`select i.number, i.division, i.kind, cl.name as client_name from invoices i left join clients cl on cl.id = i.client_id and cl.company_id = ${companyId} where i.id = ${docId} and i.company_id = ${companyId}`)[0];
      if (!row) return null;
      const division = s(row, "division");
      const num = s(row, "number") || "Draft";
      const client = s(row, "client_name") || "Client";
      const docKind = s(row, "kind") === "proforma" ? "Proforma Invoice" : "Tax Invoice";
      const brandName = labelForDivision(division);
      const image = division === "signage" ? "/brand/og-signage.jpg" : division === "branding" ? "/brand/og-branding.jpg" : "/og.jpg";
      return {
        title: `${brandName} — ${docKind} ${num}`,
        description: `${docKind} for ${client}. View document online.`,
        image,
      };
    }

    if (kind === "receipt") {
      const row = (await sql<Row>`select r.number, cl.name as client_name from receipts r left join clients cl on cl.id = r.client_id and cl.company_id = ${companyId} where r.id = ${docId} and r.company_id = ${companyId}`)[0];
      if (!row) return null;
      const num = s(row, "number");
      const client = s(row, "client_name") || "Client";
      return {
        title: `Touchline — Official Receipt ${num}`,
        description: `Official payment receipt for ${client}.`,
        image: "/og.jpg",
      };
    }

    if (kind === "statement") {
      const row = (await sql<Row>`select name from clients where id = ${docId} and company_id = ${companyId}`)[0];
      const client = row ? s(row, "name") : "Client";
      return {
        title: `Touchline — Statement of Account`,
        description: `Statement of account for ${client}.`,
        image: "/og.jpg",
      };
    }

    if (kind === "ratecard") {
      const row = (await sql<Row>`select r.title, r.division, cl.name as client_name from rate_cards r left join clients cl on cl.id = r.client_id and cl.company_id = ${companyId} where r.id = ${docId} and r.company_id = ${companyId}`)[0];
      if (!row) return null;
      const division = s(row, "division");
      const title = s(row, "title") || "Rate Card";
      const client = s(row, "client_name");
      const brandName = labelForDivision(division);
      const image = division === "signage" ? "/brand/og-signage.jpg" : division === "branding" ? "/brand/og-branding.jpg" : "/og.jpg";
      return {
        title: `${brandName} — ${title}`,
        description: client ? `Official Negotiated Tariff & Rate Card for ${client}` : `Official Master Rate Card & Pricing Tariff`,
        image,
      };
    }

    return null;
  } catch {
    return null;
  }
}

export async function loadPublic(shareToken: string) {
  const controlSql = await getSql();
  const link = await findActiveShareLink(controlSql, shareToken);
  if (!link) throw new Error("This link is invalid, expired, or revoked.");
  await recordShareLinkAccess(controlSql, shareToken);
  const companyId = s(link, "company_id");
  const sql = await tenantSqlForCompany(controlSql, companyId);
  const companyRow = (await sql<Row>`select * from companies where id = ${companyId}`)[0];
  if (!companyRow) throw new Error("Company not found.");
  const company = publicCompany(mapCompany(companyRow));
  const kind = s(link, "kind");
  const docId = s(link, "doc_id");
  if (kind === "quote") {
    const row = (await sql<Row>`select q.*, cl.name as client_name, cl.logo_url as client_logo_url from quotations q left join clients cl on cl.id = q.client_id and cl.company_id = ${companyId} where q.id = ${docId} and q.company_id = ${companyId}`)[0];
    if (!row) throw new Error("Quotation not found.");
    if (s(row, "status") === "sent") await sql`update quotations set status = 'viewed', updated_at = now() where id = ${docId} and company_id = ${companyId}`;
    const quote = customerVisibleQuotation(mapQuote(row));
    return { kind, company, quote, words: amountInWords(quote.totals.grandCents, company.currencyCode) };
  }
  if (kind === "invoice") {
    const row = (await sql<Row>`select i.id, i.company_id, i.number, i.kind, i.status, i.division, i.client_id, i.contact_id,
      i.quote_id, i.job_id, i.project_title, i.lpo_number, i.delivery_note_number, i.doc_date, i.due_date,
      i.vat_mode, i.discount_kind, i.discount_value, i.lines_json, i.totals_json, i.terms,
      i.etims_control, i.etims_qr, i.etims_provider, i.void_reason, i.breakdown_display_mode,
      i.show_unit_price, i.show_line_total,
      i.created_by, i.created_at, i.updated_at,
      cl.name as client_name, cl.logo_url as client_logo_url, q.number as quote_number from invoices i
      left join clients cl on cl.id = i.client_id and cl.company_id = ${companyId}
      left join quotations q on q.id = i.quote_id and q.company_id = ${companyId}
      where i.id = ${docId} and i.company_id = ${companyId}`)[0];
    if (!row) throw new Error("Invoice not found.");
    const payments = await sql<Row>`select coalesce(sum(amount_cents),0) as paid from payments where invoice_id = ${docId} and company_id = ${companyId} and status = 'posted'`;
    const credits = await sql<Row>`select coalesce(sum(amount_cents),0) as credited from credit_notes where invoice_id = ${docId} and company_id = ${companyId} and status = 'issued'`;
    const invoice = customerVisibleInvoice(mapInvoice(row, n(payments[0] ?? {}, "paid"), n(credits[0] ?? {}, "credited")));
    const receiptRows = await sql<Row>`
      select r.id, r.number, r.amount_cents, r.status, p.method, p.reference, p.paid_on
      from receipts r
      left join payments p on p.id = r.payment_id
      where r.invoice_id = ${docId} and r.company_id = ${s(companyRow, "id")}
      order by r.created_at desc
    `;
    const receipts = receiptRows.map((r) => ({
      id: s(r, "id"),
      number: s(r, "number"),
      amountCents: n(r, "amount_cents"),
      status: s(r, "status"),
      method: s(r, "method"),
      reference: s(r, "reference"),
      paidOn: s(r, "paid_on"),
    }));
    return { kind, company, invoice, words: amountInWords(invoice.totals.grandCents, company.currencyCode), receipts };
  }
  if (kind === "delivery") {
    const row = (await sql<Row>`select d.*, cl.name as client_name, cl.logo_url as client_logo_url from delivery_notes d left join clients cl on cl.id = d.client_id and cl.company_id = ${companyId} where d.id = ${docId} and d.company_id = ${companyId}`)[0];
    if (!row) throw new Error("Delivery note not found.");
    return { kind, company, delivery: mapDelivery(row) };
  }
  if (kind === "jobcard") {
    const row = (await sql<Row>`select jc.id, jc.company_id, jc.number, jc.job_id, jc.quote_id, jc.client_id,
      jc.division, jc.status, jc.doc_date, jc.date_work_ready, jc.repairs_works, jc.company_rep, jc.company_rep_date,
      jc.pricing_mode, jc.lines_json, jc.subtotal_cents, jc.vat_cents, jc.grand_cents, jc.client_comments,
      jc.client_name, jc.client_designation, jc.client_signature, jc.client_signed_at, jc.internal_notes,
      jc.stamp_data, jc.created_at,
      cl.name as client_title, cl.logo_url as client_logo_url, cl.physical_address, cl.town,
      (select phone from contacts where client_id = cl.id and company_id = ${companyId} order by primary_quotes desc, id asc limit 1) as client_phone,
      j.number as job_number, q.number as quote_number
      from job_cards jc
      left join clients cl on cl.id = jc.client_id and cl.company_id = ${companyId}
      left join jobs j on j.id = jc.job_id and j.company_id = ${companyId}
      left join quotations q on q.id = jc.quote_id and q.company_id = ${companyId}
      where jc.id = ${docId} and jc.company_id = ${companyId}`)[0];
    if (!row) throw new Error("Job card not found.");
    return { kind, company, jobCard: customerVisibleJobCard(mapJobCard(row, "viewer")) };
  }
  if (kind === "receipt") {
    const row = (await sql<Row>`select r.*, p.method, p.reference, p.paid_on, cl.name as client_name, i.number as invoice_number
      from receipts r left join payments p on p.id = r.payment_id and p.company_id = ${companyId}
      left join clients cl on cl.id = r.client_id and cl.company_id = ${companyId}
      left join invoices i on i.id = r.invoice_id and i.company_id = ${companyId}
      where r.id = ${docId} and r.company_id = ${companyId}`)[0];
    if (!row) throw new Error("Receipt not found.");
    return {
      kind,
      company,
      receipt: {
        number: s(row, "number"),
        amountCents: n(row, "amount_cents"),
        status: s(row, "status"),
        method: s(row, "method"),
        reference: s(row, "reference"),
        paidOn: s(row, "paid_on"),
        clientName: s(row, "client_name"),
        invoiceNumber: s(row, "invoice_number"),
        words: amountInWords(n(row, "amount_cents"), company.currencyCode),
      },
    };
  }
  if (kind === "statement") {
    const cl = (await sql<Row>`select * from clients where id = ${docId} and company_id = ${s(link, "company_id")}`)[0];
    if (!cl) throw new Error("Client not found.");
    const rows = await sql<Row>`select i.*, cl.name as client_name from invoices i
      left join clients cl on cl.id = i.client_id
      where i.company_id = ${s(link, "company_id")} and i.client_id = ${docId}
      and i.status <> 'draft' and i.status <> 'void' order by i.doc_date, i.number`;
    const paidRows = await sql<Row>`select p.invoice_id, coalesce(sum(p.amount_cents), 0) as paid from payments p
      join invoices i on i.id = p.invoice_id
      where p.status = 'posted' and i.company_id = ${s(link, "company_id")} and i.client_id = ${docId}
      group by p.invoice_id`;
    const creditRows = await sql<Row>`select c.invoice_id, coalesce(sum(c.amount_cents), 0) as credited from credit_notes c
      join invoices i on i.id = c.invoice_id
      where c.status = 'issued' and i.company_id = ${s(link, "company_id")} and i.client_id = ${docId}
      group by c.invoice_id`;
    const paid = new Map(paidRows.map((row) => [s(row, "invoice_id"), n(row, "paid")]));
    const credited = new Map(creditRows.map((row) => [s(row, "invoice_id"), n(row, "credited")]));
    const invoices = rows.map((row) =>
      customerVisibleInvoice(mapInvoice(row, paid.get(s(row, "id")) ?? 0, credited.get(s(row, "id")) ?? 0)),
    );

    const allPayments = await sql<Row>`select p.*, r.number as receipt_number, i.number as inv_number
      from payments p
      left join receipts r on r.payment_id = p.id
      left join invoices i on i.id = p.invoice_id
      where p.company_id = ${s(link, "company_id")} and p.client_id = ${docId} and p.status = 'posted'
      order by p.paid_on asc, p.created_at asc`;

    const allCredits = await sql<Row>`select cn.*, i.number as inv_number
      from credit_notes cn
      join invoices i on i.id = cn.invoice_id
      where cn.company_id = ${s(link, "company_id")} and i.client_id = ${docId} and cn.status = 'issued'
      order by cn.created_at asc`;

    type RawPublicItem = {
      date: string;
      type: "invoice" | "payment" | "credit_note";
      reference: string;
      description: string;
      debitCents: number;
      creditCents: number;
      rawDate: string;
    };

    const raw: RawPublicItem[] = [];
    for (const inv of invoices) {
      raw.push({
        date: inv.docDate,
        type: "invoice",
        reference: inv.number || "Invoice",
        description: inv.projectTitle || "Tax Invoice",
        debitCents: inv.totals.grandCents,
        creditCents: 0,
        rawDate: inv.docDate,
      });
    }

    for (const p of allPayments) {
      const rct = s(p, "receipt_number");
      const invNo = s(p, "inv_number");
      const method = s(p, "method").toUpperCase();
      const ref = s(p, "reference");
      const descParts = [`Payment via ${method}`];
      if (ref) descParts.push(`Ref: ${ref}`);
      if (invNo) descParts.push(`Inv: ${invNo}`);
      raw.push({
        date: s(p, "paid_on"),
        type: "payment",
        reference: rct ? `Receipt ${rct}` : "Payment",
        description: descParts.join(" · "),
        debitCents: 0,
        creditCents: n(p, "amount_cents"),
        rawDate: s(p, "paid_on"),
      });
    }

    for (const cn of allCredits) {
      const invNo = s(cn, "inv_number");
      raw.push({
        date: s(cn, "created_at").slice(0, 10),
        type: "credit_note",
        reference: s(cn, "number") || "Credit Note",
        description: `Credit Note against ${invNo || "invoice"}: ${s(cn, "reason")}`,
        debitCents: 0,
        creditCents: n(cn, "amount_cents"),
        rawDate: s(cn, "created_at").slice(0, 10),
      });
    }

    raw.sort((a, b) => a.rawDate.localeCompare(b.rawDate));
    let running = 0;
    const ledger: StatementLedgerEntry[] = raw.map((item) => {
      running += item.debitCents - item.creditCents;
      return {
        date: item.date,
        type: item.type,
        reference: item.reference,
        description: item.description,
        debitCents: item.debitCents,
        creditCents: item.creditCents,
        runningBalanceCents: running,
      };
    });

    const totalInvoicedCents = invoices.reduce((acc, inv) => acc + inv.totals.grandCents, 0);
    const totalPaidCents = allPayments.reduce((acc, p) => acc + n(p, "amount_cents"), 0);
    const totalCreditedCents = allCredits.reduce((acc, cn) => acc + n(cn, "amount_cents"), 0);
    const closingBalanceCents = totalInvoicedCents - totalPaidCents - totalCreditedCents;

    const summary: StatementSummary = {
      totalInvoicedCents,
      totalPaidCents,
      totalCreditedCents,
      closingBalanceCents,
    };

    return { kind, company, clientName: s(cl, "name"), invoices, ledger, summary };
  }
  if (kind === "ratecard") {
    const row = (await sql<Row>`select r.*, cl.name as client_name from rate_cards r left join clients cl on cl.id = r.client_id and cl.company_id = ${companyId} where r.id = ${docId} and r.company_id = ${companyId}`)[0];
    if (!row) throw new Error("Rate card not found.");
    const itemRows = await sql<Row>`select * from rate_card_items where rate_card_id = ${docId} and company_id = ${companyId} order by category asc, sort_order asc, name asc`;
    const items = itemRows.map((itemRow) => mapRateCardItem(itemRow));
    const card = customerVisibleRateCard(mapRateCard(row, items));
    return { kind, company, rateCard: card };
  }
  throw new Error("Unsupported link.");
}

export async function dashboard(userId: string) {
  const c = await contextFor(userId);
  const canViewFinancials = hasPermission(c.effectivePermissions, "viewFinancials");
  const canViewRequests = hasPermission(c.effectivePermissions, "viewRequests");
  const today = todayNairobi();
  const month = today.slice(0, 7);
  const newRequestRows = canViewRequests
    ? await c.sql<Row>`select recent.id, recent.source, recent.contact_name, recent.company_name,
        recent.product, recent.division, recent.created_at, recent.total_new_count,
        recent.division_new_count
      from (
        select r.id, r.source, r.contact_name, r.company_name, r.product, r.division, r.created_at,
          count(*) over() as total_new_count,
          count(*) over(partition by r.division) as division_new_count,
          row_number() over(partition by r.division order by r.created_at desc) as division_rank
        from requests r
        where r.company_id = ${c.companyId} and r.status = ${"new"}
      ) recent
      where recent.division_rank <= 5
      order by recent.created_at desc`
    : [];
  const newRequestCountByDivision = { branding: 0, signage: 0 };
  for (const row of newRequestRows) {
    const division = divisionOf(s(row, "division"));
    newRequestCountByDivision[division] = n(row, "division_new_count");
  }
  const quotes = canViewFinancials ? await c.sql<Row>`select q.status, q.totals_json, q.validity_until, q.project_title, q.number, q.id, q.updated_at,
      q.division,
      cl.name as client_name
    from quotations q
    left join clients cl on cl.id = q.client_id
    where q.company_id = ${c.companyId} and q.is_template = false
    order by q.updated_at desc` : [];
  const jobs = await c.sql<Row>`select j.id, j.number, j.title, j.stage, j.deadline,
      j.division, j.artwork_approved, j.measurements, j.notes,
      cl.name as client_name
    from jobs j
    left join clients cl on cl.id = j.client_id
    where j.company_id = ${c.companyId}
    order by j.updated_at desc`;
  const invoices = canViewFinancials ? await listInvoices(userId) : [];
  const sentish = quotes.filter((q) => ["sent", "viewed", "approved", "accepted", "rejected", "expired"].includes(s(q, "status")));
  const compliance = await listCompliance(userId);
  const soon = addDays(today, 30);

  const rateCards = canViewFinancials
    ? await c.sql<Row>`select id, title, kind, division, client_id from rate_cards where company_id = ${c.companyId}`
    : [];
  const masterRateCardsCount = rateCards.filter((r) => s(r, "kind") === "master").length;
  const clientRateCardsCount = rateCards.filter((r) => s(r, "kind") === "client" || s(r, "kind") === "client_contract").length;

  const paymentsThisMonth = canViewFinancials ? (
    await c.sql<Row>`select coalesce(sum(amount_cents), 0) as total_cents from payments where company_id = ${c.companyId} and status = 'posted' and paid_on::text like ${`${month}%`}`
  )[0] : undefined;
  const collectedThisMonthCents = paymentsThisMonth ? n(paymentsThisMonth, "total_cents") : 0;
  const collectedByDivision = canViewFinancials
    ? await c.sql<Row>`select i.division, coalesce(sum(p.amount_cents), 0) as total_cents
        from payments p
        join invoices i on i.id = p.invoice_id and i.company_id = p.company_id
        where p.company_id = ${c.companyId} and p.status = 'posted' and p.paid_on::text like ${`${month}%`}
        group by i.division`
    : [];
  const collectedFor = (division: Division) =>
    n(collectedByDivision.find((row) => s(row, "division") === division) ?? {}, "total_cents");

  const jobsDueBy = addDays(today, 7);
  const quoteMetrics = quotes.map((quote) => ({
    division: s(quote, "division"),
    status: s(quote, "status"),
    updatedAt: s(quote, "updated_at"),
  }));
  const jobMetrics = jobs.map((job) => ({
    division: s(job, "division"),
    stage: s(job, "stage"),
    deadline: s(job, "deadline"),
  }));
  const invoiceMetrics = invoices.map((invoice) => ({
    division: invoice.division,
    kind: invoice.kind,
    status: invoice.status,
    balanceCents: invoice.balanceCents,
  }));
  const allStats = dashboardDivisionStats(
    "all", quoteMetrics, jobMetrics, invoiceMetrics, collectedThisMonthCents, month, jobsDueBy,
  );
  const brandingDivisionStats = dashboardDivisionStats(
    "branding", quoteMetrics, jobMetrics, invoiceMetrics, collectedFor("branding"), month, jobsDueBy,
  );
  const signageDivisionStats = dashboardDivisionStats(
    "signage", quoteMetrics, jobMetrics, invoiceMetrics, collectedFor("signage"), month, jobsDueBy,
  );

  const brandingQuotesCount = quotes.filter((q) => s(q, "division") === "branding").length;
  const signageQuotesCount = quotes.filter((q) => s(q, "division") === "signage").length;
  const brandingJobsCount = jobs.filter((j) => s(j, "division") === "branding").length;
  const signageJobsCount = jobs.filter((j) => s(j, "division") === "signage").length;

  const signedDeliveries = (
    await c.sql<Row>`select recent.id, recent.number, recent.division, recent.signed_name,
        recent.signed_at, recent.receiver_title, recent.client_name
      from (
        select d.id, d.number, d.division, d.signed_name, d.signed_at, d.receiver_title,
          cl.name as client_name,
          row_number() over (partition by d.division order by d.signed_at desc) as division_rank
        from delivery_notes d
        left join clients cl on cl.id = d.client_id
        where d.company_id = ${c.companyId} and d.status = 'signed' and d.signed_at != ''
      ) recent
      where recent.division_rank <= 6
      order by recent.signed_at desc`
  ).map((r) => ({
    id: s(r, "id"),
    number: s(r, "number"),
    division: dashboardDivision(s(r, "division")),
    signedName: s(r, "signed_name"),
    signedAt: s(r, "signed_at"),
    receiverTitle: s(r, "receiver_title"),
    clientName: s(r, "client_name") || "Client",
  }));

  const signedJobCards = (
    await c.sql<Row>`select recent.id, recent.number, recent.division, recent.client_name,
        recent.client_signed_at, recent.client_designation, recent.client_title
      from (
        select jc.id, jc.number, jc.division, jc.client_name, jc.client_signed_at,
          jc.client_designation, cl.name as client_title,
          row_number() over (partition by jc.division order by jc.client_signed_at desc) as division_rank
        from job_cards jc
        left join clients cl on cl.id = jc.client_id
        where jc.company_id = ${c.companyId} and jc.status = 'signed' and jc.client_signed_at != ''
      ) recent
      where recent.division_rank <= 6
      order by recent.client_signed_at desc`
  ).map((r) => ({
    id: s(r, "id"),
    number: s(r, "number"),
    division: dashboardDivision(s(r, "division")),
    clientName: s(r, "client_name"),
    clientSignedAt: s(r, "client_signed_at"),
    clientDesignation: s(r, "client_designation"),
    clientTitle: s(r, "client_title") || "Client",
  }));

  // ─── Structured alarm engine ───────────────────────────────────────────────
  // severity: "critical" = act now | "warning" = act soon | "info" = good news
  const alarms: AlarmItem[] = [];

  // CRITICAL – overdue invoices
  for (const invoice of invoices) {
    if (invoice.status === "overdue") {
      const dueMs = invoice.dueDate ? Date.parse(invoice.dueDate) : 0;
      const daysOverdue = dueMs ? Math.round((Date.now() - dueMs) / 86400000) : 0;
      alarms.push({
        id: `inv-overdue-${invoice.id}`,
        severity: "critical",
        category: "invoice",
        division: invoice.division,
        title: `Overdue Invoice – ${invoice.number}`,
        detail: `${invoice.clientName} · ${daysOverdue > 0 ? `${daysOverdue}d overdue` : "overdue"}`,
        href: `/invoices/${invoice.id}`,
        amountCents: invoice.balanceCents,
        daysOverdue,
      });
    }
  }

  // CRITICAL – jobs already past deadline
  for (const job of jobs) {
    const deadline = s(job, "deadline");
    if (deadline && deadline < today && !["Completed", "Cancelled"].includes(s(job, "stage"))) {
      const daysOverdue = Math.round((Date.now() - Date.parse(deadline)) / 86400000);
      alarms.push({
        id: `job-overdue-${s(job, "id")}`,
        severity: "critical",
        category: "job",
        division: dashboardDivision(s(job, "division")),
        title: `Overdue Job – ${s(job, "number")}`,
        detail: `${s(job, "title")} · ${s(job, "client_name") || "Client"} · ${daysOverdue}d overdue`,
        href: `/jobs/${s(job, "id")}`,
        daysOverdue,
      });
    }
  }

  // WARNING – artwork or required job specifications have not been recorded
  for (const job of jobs) {
    const stage = s(job, "stage");
    if (!["Cancelled", "Completed", "Ready", "Delivery / Installation"].includes(stage)) {
      if (["Artwork", "Production / Sourcing"].includes(stage) && !b(job, "artwork_approved")) {
        alarms.push({
          id: `job-artwork-pending-${s(job, "id")}`,
          severity: "warning",
          category: "job",
          division: dashboardDivision(s(job, "division")),
          title: `Artwork Approval Pending – ${s(job, "number")}`,
          detail: `${s(job, "title")} · ${s(job, "client_name") || "Client"}`,
          href: `/jobs/${s(job, "id")}`,
        });
      }
      if (stage === "Production / Sourcing" && s(job, "division") === "signage" && !s(job, "measurements")) {
        alarms.push({
          id: `job-measurements-missing-${s(job, "id")}`,
          severity: "warning",
          category: "job",
          division: "signage",
          title: `Site Measurements Missing – ${s(job, "number")}`,
          detail: `${s(job, "title")} · ${s(job, "client_name") || "Client"}`,
          href: `/jobs/${s(job, "id")}`,
        });
      }
    }
  }

  const readinessPending = await c.sql<Row>`select recent.id, recent.job_id, recent.label,
      recent.job_number, recent.job_title, recent.division
    from (
      select item.id, item.job_id, item.label, item.updated_at,
        j.number as job_number, j.title as job_title, j.division,
        row_number() over (partition by j.division order by item.updated_at desc) as division_rank
      from job_readiness_items item
      left join jobs j on j.id = item.job_id and j.company_id = item.company_id
      where item.company_id = ${c.companyId}
        and item.archived_at is null
        and item.applicability = 'required'
        and item.progress = 'pending'
    ) recent
    where recent.division_rank <= 20
    order by recent.updated_at desc`;
  for (const item of readinessPending) {
    alarms.push({
      id: `job-readiness-${s(item, "id")}`,
      severity: "warning",
      category: "job",
      division: dashboardDivision(s(item, "division")),
      title: `Job Requirement Pending – ${s(item, "job_number")}`,
      detail: s(item, "label"),
      href: `/jobs/${s(item, "job_id")}`,
    });
  }

  // CRITICAL – compliance docs already expired
  for (const doc of compliance) {
    if (doc.expiresOn && doc.expiresOn < today) {
      alarms.push({
        id: `compliance-expired-${doc.id ?? doc.name}`,
        severity: "critical",
        category: "compliance",
        title: `Expired Document – ${doc.name}`,
        detail: `Expired ${doc.expiresOn} · action required`,
        href: "/compliance",
      });
    }
  }

  // WARNING – jobs due within 3 days (not yet overdue)
  for (const job of jobs) {
    const deadline = s(job, "deadline");
    if (deadline && deadline >= today && deadline <= addDays(today, 3) && !["Completed", "Cancelled"].includes(s(job, "stage"))) {
      const daysLeft = Math.round((Date.parse(deadline) - Date.now()) / 86400000);
      alarms.push({
        id: `job-due-soon-${s(job, "id")}`,
        severity: "warning",
        category: "job",
        division: dashboardDivision(s(job, "division")),
        title: `Job Due ${daysLeft === 0 ? "Today" : `in ${daysLeft}d`} – ${s(job, "number")}`,
        detail: `${s(job, "title")} · ${s(job, "client_name") || "Client"}`,
        href: `/jobs/${s(job, "id")}`,
        daysOverdue: -daysLeft,
      });
    }
  }

  // WARNING – compliance docs expiring within 30 days (not yet expired)
  for (const doc of compliance) {
    if (doc.expiresOn && doc.expiresOn >= today && doc.expiresOn <= soon) {
      alarms.push({
        id: `compliance-expiring-${doc.id ?? doc.name}`,
        severity: "warning",
        category: "compliance",
        title: `Document Expiring Soon – ${doc.name}`,
        detail: `Expires ${doc.expiresOn}`,
        href: "/compliance",
      });
    }
  }

  // WARNING – quotes viewed but no decision for >3 days
  for (const quote of quotes) {
    if (s(quote, "status") === "viewed") {
      const updMs = Date.parse(s(quote, "updated_at"));
      const staleDays = Math.round((Date.now() - updMs) / 86400000);
      if (staleDays >= 3) {
        alarms.push({
          id: `quote-stale-${s(quote, "id")}`,
          severity: "warning",
          category: "quote",
          division: dashboardDivision(s(quote, "division")),
          title: `Quote Opened – No Decision – ${s(quote, "number")}`,
          detail: `${s(quote, "client_name") || "Client"} viewed ${staleDays}d ago`,
          href: `/quotes/${s(quote, "id")}`,
          amountCents: asTotals(s(quote, "totals_json")).grandCents,
        });
      }
    }
  }

  // INFO – recently accepted quotes
  for (const quote of quotes) {
    if (s(quote, "status") === "accepted") {
      alarms.push({
        id: `quote-accepted-${s(quote, "id")}`,
        severity: "info",
        category: "quote",
        division: dashboardDivision(s(quote, "division")),
        title: `Quote Accepted – ${s(quote, "number")}`,
        detail: `${s(quote, "client_name") || "Client"} accepted online`,
        href: `/quotes/${s(quote, "id")}`,
        amountCents: asTotals(s(quote, "totals_json")).grandCents,
      });
    }
  }

  // INFO – recently signed job cards
  for (const jc of signedJobCards.slice(0, 3)) {
    alarms.push({
      id: `jc-signed-${jc.id}`,
      severity: "info",
      category: "job_card",
      division: jc.division,
      title: `Job Card Signed – ${jc.number}`,
      detail: `${jc.clientTitle} · signed by ${jc.clientName}`,
      href: `/job-cards/${jc.id}`,
    });
  }

  // INFO – recently signed deliveries
  for (const del of signedDeliveries.slice(0, 3)) {
    alarms.push({
      id: `del-signed-${del.id}`,
      severity: "info",
      category: "delivery",
      division: del.division,
      title: `Delivery Signed – ${del.number}`,
      detail: `${del.clientName} · received by ${del.signedName}`,
      href: `/deliveries/${del.id}`,
    });
  }

  const deliveryExceptions = await c.sql<Row>`select recent.id, recent.number, recent.status, recent.division,
      recent.delivery_address, recent.client_name
    from (
      select d.id, d.number, d.status, d.division, d.delivery_address, d.created_at,
        cl.name as client_name,
        row_number() over (partition by d.division order by d.created_at desc) as division_rank
      from delivery_notes d
      left join clients cl on cl.id = d.client_id
      where d.company_id = ${c.companyId}
        and d.status in ('delivered', 'failed', 'return_visit')
    ) recent
    where recent.division_rank <= 20
    order by recent.created_at desc`;
  for (const delivery of deliveryExceptions) {
    const status = s(delivery, "status");
    alarms.push({
      id: `delivery-exception-${s(delivery, "id")}`,
      severity: status === "failed" ? "critical" : "warning",
      category: "delivery",
      division: dashboardDivision(s(delivery, "division")),
      title: status === "delivered"
        ? `Delivery Awaiting Sign-off – ${s(delivery, "number")}`
        : status === "failed"
          ? `Delivery Failed – ${s(delivery, "number")}`
          : `Return Visit Required – ${s(delivery, "number")}`,
      detail: s(delivery, "client_name") || s(delivery, "delivery_address") || "Client",
      href: `/deliveries/${s(delivery, "id")}`,
    });
  }

  // Keep legacy reminders for backward-compat (old UI may still consume them)
  const reminders: { tone: string; text: string; href: string }[] = [];
  for (const jc of signedJobCards.slice(0, 2)) {
    reminders.push({
      tone: "ok",
      text: `✅ ${jc.number} (${jc.clientTitle}): Job Card signed by ${jc.clientName}.`,
      href: `/job-cards/${jc.id}`,
    });
  }
  for (const del of signedDeliveries.slice(0, 2)) {
    reminders.push({
      tone: "ok",
      text: `✅ ${del.number} (${del.clientName}): Handover signed by ${del.signedName}.`,
      href: `/deliveries/${del.id}`,
    });
  }
  for (const quote of quotes) {
    if (s(quote, "status") === "accepted") {
      reminders.push({
        tone: "ok",
        text: `🎉 ${s(quote, "number")} (${s(quote, "client_name") || "Client"}): Accepted online by client!`,
        href: `/quotes/${s(quote, "id")}`,
      });
    } else if (["sent", "viewed"].includes(s(quote, "status"))) {
      const isViewed = s(quote, "status") === "viewed";
      reminders.push({
        tone: isViewed ? "gold" : "muted",
        text: `${s(quote, "number")} (${s(quote, "client_name") || "Client"}): ${isViewed ? "👁 Opened by client (awaiting decision)" : "Sent to client"}.`,
        href: `/quotes/${s(quote, "id")}`,
      });
    }
  }
  for (const job of jobs) {
    const deadline = s(job, "deadline");
    if (deadline && deadline <= addDays(today, 7) && !["Completed", "Cancelled"].includes(s(job, "stage"))) {
      reminders.push({ tone: "ink", text: `${s(job, "number")} (${s(job, "title")}) is due ${deadline}.`, href: `/jobs/${s(job, "id")}` });
    }
  }
  for (const invoice of invoices) {
    if (invoice.status === "overdue") reminders.push({ tone: "danger", text: `${invoice.number} (${invoice.clientName}) is overdue.`, href: `/invoices/${invoice.id}` });
  }
  for (const doc of compliance) {
    if (doc.expiresOn && doc.expiresOn <= soon) {
      reminders.push({ tone: "danger", text: `${doc.name} expires ${doc.expiresOn}.`, href: "/compliance" });
    }
  }
  // Sort alarms: critical first, then warning, then info
  alarms.sort((a, b) => {
    const order = { critical: 0, warning: 1, info: 2 };
    return order[a.severity] - order[b.severity];
  });
  return {
    ...allStats,
    newRequestCount: newRequestRows.length ? n(newRequestRows[0], "total_new_count") : 0,
    newRequestCountByDivision,
    recentRequests: newRequestRows.map((r) => ({
      id: s(r, "id"),
      source: s(r, "source"),
      contactName: s(r, "contact_name"),
      companyName: s(r, "company_name"),
      product: s(r, "product"),
      division: divisionOf(s(r, "division")),
      createdAt: s(r, "created_at"),
    })),
    sentCount: sentish.length,
    collectedThisMonthCents,
    masterRateCardsCount,
    clientRateCardsCount,
    brandingStats: {
      quotes: brandingQuotesCount,
      jobs: brandingJobsCount,
    },
    signageStats: {
      quotes: signageQuotesCount,
      jobs: signageJobsCount,
    },
    divisionStats: {
      branding: brandingDivisionStats,
      signage: signageDivisionStats,
    },
    reminders: reminders.slice(0, 8),
    alarms,
    recentSignedDeliveries: signedDeliveries,
    recentSignedJobCards: signedJobCards,
    recentQuotes: quotes.slice(0, 5).map((q) => ({
      id: s(q, "id"),
      division: s(q, "division"),
      number: s(q, "number") || "Draft",
      projectTitle: s(q, "project_title"),
      clientName: s(q, "client_name") || "Client",
      status: s(q, "status"),
      grandCents: asTotals(s(q, "totals_json")).grandCents,
    })),
    recentQuotesByDivision: {
      branding: quotes.filter((q) => s(q, "division") === "branding").slice(0, 5).map((q) => ({
        id: s(q, "id"),
        division: s(q, "division"),
        number: s(q, "number") || "Draft",
        projectTitle: s(q, "project_title"),
        clientName: s(q, "client_name") || "Client",
        status: s(q, "status"),
        grandCents: asTotals(s(q, "totals_json")).grandCents,
      })),
      signage: quotes.filter((q) => s(q, "division") === "signage").slice(0, 5).map((q) => ({
        id: s(q, "id"),
        division: s(q, "division"),
        number: s(q, "number") || "Draft",
        projectTitle: s(q, "project_title"),
        clientName: s(q, "client_name") || "Client",
        status: s(q, "status"),
        grandCents: asTotals(s(q, "totals_json")).grandCents,
      })),
    },
    recentJobs: jobs.slice(0, 5).map((j) => ({
      id: s(j, "id"),
      division: s(j, "division"),
      number: s(j, "number"),
      title: s(j, "title"),
      clientName: s(j, "client_name") || "Client",
      stage: s(j, "stage"),
      deadline: s(j, "deadline"),
    })),
    recentJobsByDivision: {
      branding: jobs.filter((j) => s(j, "division") === "branding").slice(0, 5).map((j) => ({
        id: s(j, "id"),
        division: s(j, "division"),
        number: s(j, "number"),
        title: s(j, "title"),
        clientName: s(j, "client_name") || "Client",
        stage: s(j, "stage"),
        deadline: s(j, "deadline"),
      })),
      signage: jobs.filter((j) => s(j, "division") === "signage").slice(0, 5).map((j) => ({
        id: s(j, "id"),
        division: s(j, "division"),
        number: s(j, "number"),
        title: s(j, "title"),
        clientName: s(j, "client_name") || "Client",
        stage: s(j, "stage"),
        deadline: s(j, "deadline"),
      })),
    },
    pendingInvoices: invoices
      .filter((i) => i.kind !== "proforma" && i.balanceCents > 0)
      .slice(0, 5)
      .map((i) => ({
        id: i.id,
        division: i.division,
        number: i.number,
        clientName: i.clientName,
        grandCents: i.grandCents,
        balanceCents: i.balanceCents,
        dueDate: i.dueDate,
        status: i.status,
      })),
    pendingInvoicesByDivision: {
      branding: invoices.filter((i) => i.division === "branding" && i.kind !== "proforma" && i.balanceCents > 0).slice(0, 5).map((i) => ({
        id: i.id, division: i.division, number: i.number, clientName: i.clientName,
        grandCents: i.grandCents, balanceCents: i.balanceCents, dueDate: i.dueDate, status: i.status,
      })),
      signage: invoices.filter((i) => i.division === "signage" && i.kind !== "proforma" && i.balanceCents > 0).slice(0, 5).map((i) => ({
        id: i.id, division: i.division, number: i.number, clientName: i.clientName,
        grandCents: i.grandCents, balanceCents: i.balanceCents, dueDate: i.dueDate, status: i.status,
      })),
    },
  };
}

export async function report(
  userId: string,
  filter?: { from?: string; to?: string; division?: "all" | "branding" | "signage" },
) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "viewFinancials");
  const from = clip(filter?.from, 10) || "";
  const to = clip(filter?.to, 10) || "";
  const divFilter = filter?.division === "branding" || filter?.division === "signage" ? filter.division : "all";
  const inRange = (d: string) => {
    const day = (d || "").slice(0, 10);
    if (!day) return true;
    if (from && day < from) return false;
    if (to && day > to) return false;
    return true;
  };

  const invoices = await c.sql<Row>`select i.*, cl.name as client_name from invoices i left join clients cl on cl.id = i.client_id where i.company_id = ${c.companyId}`;
  const { paid, credited } = await paidMaps(c);
  const live = [];
  const allFilteredInvoices = [];
  for (const row of invoices) {
    const invoice = mapInvoice(row, paid.get(s(row, "id")) ?? 0, credited.get(s(row, "id")) ?? 0);
    invoice.clientName = s(row, "client_name");
    if (divFilter !== "all" && invoice.division !== divFilter) continue;
    if (!inRange(invoice.docDate)) continue;
    allFilteredInvoices.push(invoice);
    if (invoice.status === "draft" || invoice.status === "void" || invoice.kind === "proforma") continue;
    live.push(invoice);
  }

  const months = new Map<string, { branding: number; signage: number; collected: number; spend: number }>();
  const ensureMonth = (m: string) => {
    const cur = months.get(m) ?? { branding: 0, signage: 0, collected: 0, spend: 0 };
    months.set(m, cur);
    return cur;
  };

  for (const invoice of live) {
    const key = (invoice.docDate || todayNairobi()).slice(0, 7);
    const bucket = ensureMonth(key);
    bucket[invoice.division] += invoice.totals.grandCents;
  }

  const today = todayNairobi();
  const aging = { current: 0, d30: 0, d60: 0, d90: 0, d90plus: 0 };
  const overdueInvoices: Array<{ id: string; number: string; clientName: string; dueDate: string; daysOverdue: number; balanceCents: number }> = [];
  for (const invoice of live) {
    const balance = invoice.balanceCents ?? 0;
    if (balance <= 0) continue;
    const due = invoice.dueDate || invoice.docDate || today;
    const days = Math.round((Date.parse(today) - Date.parse(due)) / 86400000);
    if (days <= 0) aging.current += balance;
    else if (days <= 30) aging.d30 += balance;
    else if (days <= 60) aging.d60 += balance;
    else if (days <= 90) aging.d90 += balance;
    else aging.d90plus += balance;
    if (days > 0) {
      overdueInvoices.push({
        id: invoice.id,
        number: invoice.number || "Draft",
        clientName: invoice.clientName || "Client",
        dueDate: due,
        daysOverdue: days,
        balanceCents: balance,
      });
    }
  }
  overdueInvoices.sort((a, b) => b.daysOverdue - a.daysOverdue);

  const quoteRows = await c.sql<Row>`select status, division, created_at from quotations where company_id = ${c.companyId} and is_template = false`;
  const quotes = quoteRows.filter(
    (q) => (divFilter === "all" || s(q, "division") === divFilter) && inRange(s(q, "created_at")),
  );
  const count = (status: string) => quotes.filter((q) => s(q, "status") === status).length;

  const paymentRows = await c.sql<Row>`select method, amount_cents, paid_on, created_at from payments where company_id = ${c.companyId} and status = 'posted'`;
  const filteredPayments = paymentRows.filter((p) => inRange(s(p, "paid_on") || s(p, "created_at")));
  const byMethod = new Map<string, number>();
  let totalCollectedCents = 0;
  for (const row of filteredPayments) {
    const amt = n(row, "amount_cents");
    totalCollectedCents += amt;
    byMethod.set(s(row, "method"), (byMethod.get(s(row, "method")) ?? 0) + amt);
    const pm = (s(row, "paid_on") || s(row, "created_at") || today).slice(0, 7);
    if (pm.length === 7) ensureMonth(pm).collected += amt;
  }

  const purchaseRows = await c.sql<Row>`select p.*, sp.name as supplier_name from purchases p left join suppliers sp on sp.id = p.supplier_id where p.company_id = ${c.companyId}`;
  const filteredPurchases = purchaseRows.filter((p) => inRange(s(p, "created_at")));
  let totalProcurementCents = 0;
  const vendorSpend = new Map<string, { name: string; count: number; amountCents: number }>();
  for (const p of filteredPurchases) {
    const amt = n(p, "amount_cents");
    totalProcurementCents += amt;
    const pm = (s(p, "created_at") || today).slice(0, 7);
    if (pm.length === 7) ensureMonth(pm).spend += amt;
    const vName = s(p, "supplier_name") || "Vendor";
    const cur = vendorSpend.get(vName) ?? { name: vName, count: 0, amountCents: 0 };
    cur.count += 1;
    cur.amountCents += amt;
    vendorSpend.set(vName, cur);
  }

  // Peak Times Analytics (Day of Week & Hour of Day across audit log + documents)
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const byDay = dayNames.map((day) => ({ day, count: 0 }));
  const byHour = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }));
  const activityRows = await c.sql<Row>`select created_at from audit_log where company_id = ${c.companyId}`;
  for (const r of activityRows) {
    const ts = s(r, "created_at");
    if (!ts || !inRange(ts)) continue;
    const dt = new Date(ts);
    if (Number.isNaN(dt.getTime())) continue;
    const nairobi = new Date(dt.getTime() + 3 * 3600 * 1000);
    byDay[nairobi.getUTCDay()]!.count += 1;
    byHour[nairobi.getUTCHours()]!.count += 1;
  }

  // Operations Summary (Jobs, Job Cards, Deliveries)
  const jobRows = await c.sql<Row>`select id, number, title, stage, division, created_at from jobs where company_id = ${c.companyId}`;
  const filteredJobs = jobRows.filter((j) => (divFilter === "all" || s(j, "division") === divFilter) && inRange(s(j, "created_at")));
  const jobsByStageMap = new Map<string, number>();
  for (const j of filteredJobs) {
    const st = s(j, "stage") || "Brief / Sourcing";
    jobsByStageMap.set(st, (jobsByStageMap.get(st) ?? 0) + 1);
  }

  const jcRows = await c.sql<Row>`select status, division, doc_date from job_cards where company_id = ${c.companyId}`;
  const filteredJc = jcRows.filter((j) => (divFilter === "all" || s(j, "division") === divFilter) && inRange(s(j, "doc_date")));
  const dnRows = await c.sql<Row>`select status, division, doc_date from delivery_notes where company_id = ${c.companyId}`;
  const filteredDn = dnRows.filter((d) => (divFilter === "all" || s(d, "division") === divFilter) && inRange(s(d, "doc_date")));

  const clientTotals = new Map<string, { name: string; billed: number; paid: number; balance: number }>();
  for (const invoice of live) {
    const cur = clientTotals.get(invoice.clientId) ?? { name: invoice.clientName || "Client", billed: 0, paid: 0, balance: 0 };
    cur.billed += invoice.totals.grandCents;
    cur.paid += invoice.paidCents ?? 0;
    cur.balance += invoice.balanceCents ?? 0;
    clientTotals.set(invoice.clientId, cur);
  }

  let profit: { job: string; revenueCents: number; costCents: number; profitCents: number }[] | null = null;
  if (hasPermission(c.effectivePermissions, "viewCosts")) {
    profit = [];
    for (const job of filteredJobs) {
      const detail = await getJobForContext(userId, c, s(job, "id"));
      profit.push({
        job: `${s(job, "number")} ${s(job, "title")}`.trim(),
        revenueCents: detail.profit?.revenueCents ?? 0,
        costCents: detail.profit?.costCents ?? 0,
        profitCents: detail.profit?.profitCents ?? 0,
      });
    }
  }

  const plainCount = live.filter((i) => i.vatMode === "exempt").length;
  const taxCount = live.length - plainCount;

  return {
    salesByMonth: [...months.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, v]) => ({ month, ...v })),
    conversion: { approved: count("approved"), rejected: count("rejected"), expired: count("expired"), sent: count("sent") + count("viewed"), draft: count("draft") },
    vat: {
      taxableCents: live.reduce((sum, i) => sum + i.totals.taxableNetCents, 0),
      outputVatCents: live.reduce((sum, i) => sum + i.totals.vatCents, 0),
      plainCount,
      taxCount,
    },
    totals: {
      invoicedCents: live.reduce((sum, i) => sum + i.totals.grandCents, 0),
      collectedCents: totalCollectedCents,
      procurementCents: totalProcurementCents,
      invoiceCount: live.length,
      draftInvoiceCount: allFilteredInvoices.filter((i) => i.status === "draft").length,
    },
    aging,
    overdueInvoices: overdueInvoices.slice(0, 20),
    clients: [...clientTotals.values()].sort((a, b) => b.billed - a.billed).slice(0, 15),
    payments: [...byMethod.entries()].map(([method, amountCents]) => ({ method, amountCents })),
    vendors: [...vendorSpend.values()].sort((a, b) => b.amountCents - a.amountCents),
    peakTimes: {
      byDay,
      byHour,
    },
    operations: {
      totalJobs: filteredJobs.length,
      jobsByStage: [...jobsByStageMap.entries()].map(([stage, count]) => ({ stage, count })),
      jobCardsTotal: filteredJc.length,
      jobCardsSigned: filteredJc.filter((j) => s(j, "status") === "signed").length,
      deliveriesTotal: filteredDn.length,
      deliveriesSigned: filteredDn.filter((d) => s(d, "status") === "signed").length,
    },
    profit,
  };
}

export async function listAudit(userId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "viewAudit");
  const rows = await c.sql<Row>`select a.action, a.entity, a.entity_id, a.detail, a.created_at, a.user_id,
      coalesce(u.name, u.email, a.user_id) as user_name
    from audit_log a
    left join "user" u on u.id = a.user_id
    where a.company_id = ${c.companyId} order by a.id desc limit 150`;
  return rows.map((row) => ({
    action: s(row, "action"),
    entity: s(row, "entity"),
    entityId: s(row, "entity_id"),
    detail: s(row, "detail"),
    at: s(row, "created_at"),
    userId: s(row, "user_id"),
    userName: s(row, "user_name") || "System",
  }));
}

// ─── Rate Cards (Master Tariffs & Negotiated Framework Agreements) ──────────

function mapRateCardItem(
  row: Row,
  access?: Role | EffectivePermissions,
): RateCardItem {
  const canViewCommercialPricing = access === undefined || hasPermission(access, "viewCommercialPricing");
  const canViewCosts = access !== undefined && hasPermission(access, "viewCosts");
  const breakdownItems = j<RateCardItem["breakdownItems"]>(s(row, "breakdown_items_json"), undefined);
  return {
    id: s(row, "id"),
    rateCardId: s(row, "rate_card_id"),
    category: s(row, "category") || "General",
    name: s(row, "name"),
    description: s(row, "description"),
    pricingType: (s(row, "pricing_type") as PricingType) || "piece",
    unit: s(row, "unit") || "pcs",
    baseRateCents: canViewCommercialPricing ? n(row, "base_rate_cents") : 0,
    floorCostCents: canViewCosts ? n(row, "floor_cost_cents") : 0,
    setupFeeCents: canViewCommercialPricing ? n(row, "setup_fee_cents") : 0,
    minOrderQty: Math.max(1, n(row, "min_order_qty") || 1),
    sizeSpec: s(row, "size_spec") || "",
    tiers: canViewCommercialPricing ? j<RateCardTier[]>(s(row, "tiers_json"), []) : [],
    breakdownItems: canViewCosts
      ? breakdownItems
      : breakdownItems?.map((item) => ({ ...item, unitPriceCents: 0 })),
    notes: s(row, "notes"),
    sortOrder: n(row, "sort_order"),
  };
}

function mapRateCard(row: Row, items?: RateCardItem[]): RateCard {
  const acceptedAt = s(row, "accepted_at");
  const acceptedAtMs = Date.parse(acceptedAt);
  const updatedAt = s(row, "updated_at");
  const acceptedCurrentVersion = Number.isFinite(acceptedAtMs) && acceptedAtMs >= Date.parse(updatedAt);
  return {
    id: s(row, "id"),
    companyId: s(row, "company_id"),
    code: s(row, "code") || undefined,
    title: s(row, "title"),
    kind: s(row, "kind") === "client_contract" || s(row, "kind") === "client" || !!s(row, "client_id") ? "client" : "master",
    division: (s(row, "division") as Division | "all") || "all",
    clientId: s(row, "client_id"),
    clientName: s(row, "client_name") || undefined,
    status: (s(row, "status") as "draft" | "active" | "archived") || "active",
    validFrom: s(row, "valid_from") || undefined,
    validUntil: s(row, "valid_until") || undefined,
    currency: s(row, "currency") || "KES",
    vatMode: (s(row, "vat_mode") as VatMode) || "exclusive",
    terms: s(row, "terms"),
    itemsCount: items ? items.length : n(row, "items_count") || 0,
    categories: j<string[]>(s(row, "categories_json"), []),
    items: items || [],
    acceptedBy: acceptedCurrentVersion ? s(row, "accepted_by") : "",
    acceptedDesignation: acceptedCurrentVersion ? s(row, "accepted_designation") : "",
    acceptedAt: acceptedCurrentVersion ? acceptedAt : "",
    acceptedSignature: acceptedCurrentVersion ? s(row, "accepted_signature") : "",
    acceptedStampData: acceptedCurrentVersion ? s(row, "accepted_stamp_data") : "",
    createdAt: s(row, "created_at"),
    updatedAt: s(row, "updated_at"),
  };
}

// Initial bootstrap templates for Touchline standard tariffs if company has 0 rate cards
async function ensureRateCardsBootstrapped(c: Ctx) {
  const year = nairobiYear();

  // 1. Ensure Master Tariff exists and has items
  const masterRow = (
    await c.sql<Row>`select id from rate_cards where company_id = ${c.companyId} and kind = 'master' and (division in ('all', 'branding') or title ilike '%Master Tariff%') order by created_at asc limit 1`
  )[0];
  let masterId = masterRow ? s(masterRow, "id") : "";
  if (!masterId) {
    masterId = id();
    await c.sql`insert into rate_cards (
      id, company_id, title, kind, division, client_id, status, valid_from, valid_until, currency, vat_mode, terms, created_by
    ) values (
      ${masterId}, ${c.companyId}, ${`Touchline Standard Master Tariff ${year}`},
      'master', 'branding', '', 'active',
      ${`${year}-01-01`}, ${`${year}-12-31`}, 'KES', 'exclusive',
      'Rates are based on standard production turnarounds (3-5 business days). Rush orders attract a 25% surcharge. Quantities subject to +/- 5% fabrication variance.',
      ${c.userId}
    )`;
  }

  const seedItems: Omit<RateCardItem, "id" | "rateCardId">[] = [
    {
      category: "Corporate Apparel & Embroidery",
      name: "Pique Cotton Heavy Polo (220gsm) + Left Chest Embroidery",
      description: "Pre-shrunk 100% combed cotton, 2-button placket, reinforced collar & cuffs.",
      pricingType: "apparel",
      unit: "pcs",
      baseRateCents: 145000,
      setupFeeCents: 150000,
      minOrderQty: 10,
      tiers: [
        { minQty: 10, maxQty: 50, rateCents: 145000 },
        { minQty: 51, maxQty: 150, rateCents: 125000 },
        { minQty: 151, maxQty: 500, rateCents: 110000 },
        { minQty: 501, maxQty: null, rateCents: 95000 },
      ],
      notes: "Includes up to 8,000 stitches left chest embroidery.",
      sortOrder: 1,
    },
    {
      category: "Corporate Apparel & Embroidery",
      name: "Heavyweight Cotton Crewneck T-Shirt (180gsm) + Screen Print",
      description: "Round neck unisex cotton t-shirt with 2-color front screen print.",
      pricingType: "apparel",
      unit: "pcs",
      baseRateCents: 75000,
      setupFeeCents: 200000,
      minOrderQty: 25,
      tiers: [
        { minQty: 25, maxQty: 99, rateCents: 75000 },
        { minQty: 100, maxQty: 299, rateCents: 62000 },
        { minQty: 300, maxQty: 999, rateCents: 52000 },
        { minQty: 1000, maxQty: null, rateCents: 45000 },
      ],
      notes: "Assorted sizes S-3XL available.",
      sortOrder: 2,
    },
    {
      category: "Large Format & Outdoor Printing",
      name: "Teardrop / Feather Banner 3.5m (Single Sided)",
      description: "Knitted polyester fabric, fiberglass pole set, ground spike / cross base & carry bag.",
      pricingType: "piece",
      unit: "set",
      baseRateCents: 450000,
      setupFeeCents: 0,
      minOrderQty: 1,
      tiers: [
        { minQty: 1, maxQty: 4, rateCents: 450000 },
        { minQty: 5, maxQty: 19, rateCents: 380000 },
        { minQty: 20, maxQty: null, rateCents: 340000 },
      ],
      notes: "Double-sided blockout fabric available at +35%.",
      sortOrder: 10,
    },
    {
      category: "Large Format & Outdoor Printing",
      name: "Pull-Up / Roll-Up Banner Standard Aluminium Base (85cm × 200cm)",
      description: "Non-curl PET satin media print, tear-resistant, with luxury padded carry bag.",
      pricingType: "piece",
      unit: "set",
      baseRateCents: 550000,
      setupFeeCents: 0,
      minOrderQty: 1,
      tiers: [
        { minQty: 1, maxQty: 4, rateCents: 550000 },
        { minQty: 5, maxQty: 14, rateCents: 480000 },
        { minQty: 15, maxQty: null, rateCents: 420000 },
      ],
      notes: "Broad base luxury cassette option available at KES 7,500.",
      sortOrder: 11,
    },
    {
      category: "Large Format & Outdoor Printing",
      name: "Outdoor SAV Vinyl Sticker + Gloss/Matte Lamination",
      description: "High-resolution eco-solvent print on polymeric vinyl with UV protective laminate.",
      pricingType: "sqm",
      unit: "sqm",
      baseRateCents: 160000,
      setupFeeCents: 0,
      minOrderQty: 1,
      tiers: [
        { minQty: 1, maxQty: 10, rateCents: 160000 },
        { minQty: 11, maxQty: 50, rateCents: 135000 },
        { minQty: 51, maxQty: null, rateCents: 115000 },
      ],
      notes: "Per square metre rate.",
      sortOrder: 12,
    },
    {
      category: "3D Signage & Fabrication",
      name: "3D Fabricated Acrylic Backlit LED Channel Letters",
      description: "Cast acrylic face, aluminum composite returns, waterproof Samsung LED modules, power supply.",
      pricingType: "linear",
      unit: "metre",
      baseRateCents: 1800000,
      setupFeeCents: 0,
      minOrderQty: 1,
      tiers: [
        { minQty: 1, maxQty: 5, rateCents: 1800000 },
        { minQty: 6, maxQty: 15, rateCents: 1550000 },
        { minQty: 16, maxQty: null, rateCents: 1400000 },
      ],
      notes: "Rate per running metre of letter development.",
      sortOrder: 20,
    },
    {
      category: "Promotional Gifts & Giveaways",
      name: "Branded Thermal Stainless Steel Vacuum Flask 500ml",
      description: "Double-wall insulated flask with laser engraving or full-color UV print.",
      pricingType: "piece",
      unit: "pcs",
      baseRateCents: 125000,
      setupFeeCents: 100000,
      minOrderQty: 20,
      tiers: [
        { minQty: 20, maxQty: 49, rateCents: 125000 },
        { minQty: 50, maxQty: 199, rateCents: 105000 },
        { minQty: 200, maxQty: 499, rateCents: 92000 },
        { minQty: 500, maxQty: null, rateCents: 82000 },
      ],
      notes: "Gift boxed individually.",
      sortOrder: 30,
    },
  ];

  const masterItemsCount = (
    await c.sql<Row>`select count(*) as cnt from rate_card_items where rate_card_id = ${masterId} and company_id = ${c.companyId}`
  )[0];
  if (n(masterItemsCount ?? {}, "cnt") === 0) {
    for (const item of seedItems) {
      await c.sql`insert into rate_card_items (
        id, company_id, rate_card_id, category, name, description, pricing_type, unit, base_rate_cents, floor_cost_cents, size_spec, setup_fee_cents, min_order_qty, tiers_json, notes, sort_order
      ) values (
        ${id()}, ${c.companyId}, ${masterId}, ${item.category}, ${item.name}, ${item.description},
        ${item.pricingType}, ${item.unit}, ${item.baseRateCents}, ${(item as any).floorCostCents || 0}, ${(item as any).sizeSpec || ""}, ${item.setupFeeCents}, ${item.minOrderQty},
        ${JSON.stringify(item.tiers)}, ${item.notes}, ${item.sortOrder}
      )`;
    }
  }

  // 2. Ensure Touchline Signage Standard Tariff exists and has items
  const signageRow = (
    await c.sql<Row>`select id from rate_cards where company_id = ${c.companyId} and (title ilike '%Signage Standard Tariff%' or (kind = 'master' and division = 'signage')) order by created_at asc limit 1`
  )[0];
  let signageId = signageRow ? s(signageRow, "id") : "";
  if (!signageId) {
    signageId = id();
    await c.sql`insert into rate_cards (
      id, company_id, title, kind, division, client_id, status, valid_from, valid_until, currency, vat_mode, terms, created_by
    ) values (
      ${signageId}, ${c.companyId}, ${"Touchline Signage Standard Tariff 2026-2027"},
      'master', 'signage', '', 'active',
      ${`${year}-01-01`}, ${`${year + 1}-12-31`}, 'KES', 'inclusive',
      'All rates VAT inclusive. Supply, fabricate, deliver and install. Rates subject to site survey. Regional call-out charges may apply. +/- 5% fabrication variance. Rush surcharge 25%.',
      ${c.userId}
    )`;
  }

  const signageItems: Array<{
    category: string; name: string; description: string; sizeSpec: string;
    unit: string; baseRateCents: number; floorCostCents: number; pricingType: PricingType; sortOrder: number;
  }> = [
    // ── NEW SIGNS: FLEX MATERIAL ─────────────────────────────────────────────
    { category: "New Signs — Flex Material", name: "Fascia Sign (Flex)", description: "Complete with mainframe, LED tubes and 600gsm flex. Supply, fabricate, deliver and install.", sizeSpec: "Per Square Metre", unit: "sqm", baseRateCents: 1350000, floorCostCents: 850000, pricingType: "sqm", sortOrder: 1 },
    { category: "New Signs — Flex Material", name: "Retail / Corporate Branch Undercanopy Sign", description: "Double sided complete with mainframe, LED tubes and flex.", sizeSpec: "1220mm × 600mm", unit: "each", baseRateCents: 2500000, floorCostCents: 1250000, pricingType: "piece", sortOrder: 2 },
    { category: "New Signs — Flex Material", name: "Cash Point Undercanopy Sign", description: "Double sided complete with mainframe, LED tubes and flex.", sizeSpec: "1220mm × 600mm", unit: "each", baseRateCents: 2500000, floorCostCents: 1250000, pricingType: "piece", sortOrder: 3 },
    { category: "New Signs — Flex Material", name: "ABC Under Canopy Sign with LED", description: "Double sided complete with mainframe, LED tubes and flex.", sizeSpec: "1220mm × 600mm", unit: "each", baseRateCents: 2500000, floorCostCents: 1250000, pricingType: "piece", sortOrder: 4 },
    { category: "New Signs — Flex Material", name: "Photocell (ABB)", description: "Or equivalent and approved.", sizeSpec: "Standard", unit: "each", baseRateCents: 250000, floorCostCents: 120000, pricingType: "piece", sortOrder: 5 },
    { category: "New Signs — Flex Material", name: "Contactor (ABB)", description: "Or equivalent and approved.", sizeSpec: "Standard", unit: "each", baseRateCents: 350000, floorCostCents: 350000, pricingType: "piece", sortOrder: 6 },
    { category: "New Signs — Flex Material", name: "Circuit Breaker (ABB)", description: "Or equivalent and approved.", sizeSpec: "Standard", unit: "each", baseRateCents: 350000, floorCostCents: 150000, pricingType: "piece", sortOrder: 7 },
    { category: "New Signs — Flex Material", name: "LED Tubes (4ft)", description: "Replacement LED tubes for fascia signs.", sizeSpec: "4ft", unit: "each", baseRateCents: 40000, floorCostCents: 23000, pricingType: "piece", sortOrder: 8 },
    { category: "New Signs — Flex Material", name: "Electrical Cables / Wiring", description: "All cables from source to sign.", sizeSpec: "Per Metre", unit: "metre", baseRateCents: 45000, floorCostCents: 28000, pricingType: "linear", sortOrder: 9 },
    { category: "New Signs — Flex Material", name: "Road Sign", description: "Double sided.", sizeSpec: "8ft × 4ft", unit: "each", baseRateCents: 3784000, floorCostCents: 2160000, pricingType: "piece", sortOrder: 10 },
    // ── NEW SIGNS: 2D ALUCOBOND MATERIAL ────────────────────────────────────
    { category: "New Signs — 2D Alucobond", name: "Fascia Sign (2D Alucobond + 20mm Acrylic LED)", description: "Supply, fabricate, deliver and install. 4mm ACP backing on RHS steel structure. 20mm thick 2D face-lit acrylic letters/logo, LED modules, drivers, transformers, testing & commissioning.", sizeSpec: "Per Square Metre", unit: "sqm", baseRateCents: 1800000, floorCostCents: 950000, pricingType: "sqm", sortOrder: 11 },
    { category: "New Signs — 2D Alucobond", name: "Forex / Mastercard / ATM Undercanopy Sign", description: "Double sided illuminated 2D external fascia sign, white Alucobond with illuminated logo and letters.", sizeSpec: "1220mm × 600mm", unit: "each", baseRateCents: 3200000, floorCostCents: 1750000, pricingType: "piece", sortOrder: 12 },
    { category: "New Signs — 2D Alucobond", name: "Cash Point Undercanopy Sign (ACP + 20mm Acrylic)", description: "Cashpoint ATM 20mm facelit letters on ACP backing, double sided illuminated.", sizeSpec: "1600mm × 400mm", unit: "each", baseRateCents: 2800000, floorCostCents: 950000, pricingType: "piece", sortOrder: 13 },
    { category: "New Signs — 2D Alucobond", name: "Backlit Perspex Brand Artwork", description: "Supply and install backlit perspex brand artwork.", sizeSpec: "1200mm × 1800mm", unit: "each", baseRateCents: 3200000, floorCostCents: 1500000, pricingType: "piece", sortOrder: 14 },
    { category: "New Signs — 2D Alucobond", name: "ABC Under Canopy Sign with LED (Alucobond)", description: "Double sided illuminated 2D external fascia sign, white Alucobond with illuminated logo and letters.", sizeSpec: "1220mm × 600mm", unit: "each", baseRateCents: 2500000, floorCostCents: 1250000, pricingType: "piece", sortOrder: 15 },
    // ── INTERNAL SIGNS ────────────────────────────────────────────────────────
    { category: "Internal Signs", name: "Welcome Counter Sign", description: "Fabricated and installed welcome counter sign.", sizeSpec: "Standard", unit: "each", baseRateCents: 1250000, floorCostCents: 650000, pricingType: "piece", sortOrder: 20 },
    { category: "Internal Signs", name: "Hours of Business Sign", description: "Standard hours of business sign.", sizeSpec: "330mm × 230mm", unit: "each", baseRateCents: 680000, floorCostCents: 250000, pricingType: "piece", sortOrder: 21 },
    { category: "Internal Signs", name: "Senior Officers Board", description: "Standard senior officers board.", sizeSpec: "400mm × 300mm", unit: "each", baseRateCents: 750000, floorCostCents: 420000, pricingType: "piece", sortOrder: 22 },
    { category: "Internal Signs", name: "Door Sign", description: "Printed and fabricated door sign.", sizeSpec: "450mm × 80mm", unit: "each", baseRateCents: 350000, floorCostCents: 160000, pricingType: "piece", sortOrder: 23 },
    { category: "Internal Signs", name: "Teller Signs", description: "Standard teller position sign.", sizeSpec: "Standard", unit: "each", baseRateCents: 250000, floorCostCents: 35000, pricingType: "piece", sortOrder: 24 },
    { category: "Internal Signs", name: "Teller Sign Swoosh", description: "Teller sign with swoosh branding element.", sizeSpec: "500mm × 1800mm", unit: "each", baseRateCents: 650000, floorCostCents: 420000, pricingType: "piece", sortOrder: 25 },
    { category: "Internal Signs", name: "Internal Hanging Signs", description: "Standard internal hanging directional signs.", sizeSpec: "750mm standard", unit: "each", baseRateCents: 250000, floorCostCents: 180000, pricingType: "piece", sortOrder: 26 },
    { category: "Internal Signs", name: "Huddle Board", description: "5×3ft internal huddle / meeting room board.", sizeSpec: "5ft × 3ft", unit: "each", baseRateCents: 1800000, floorCostCents: 750000, pricingType: "piece", sortOrder: 27 },
    // ── DESK / REGULATORY SIGNS ───────────────────────────────────────────────
    { category: "Desk & Regulatory Signs", name: "Aluminium Desk Signage with Printed Insert", description: "Aluminium desk sign with printed branded insert.", sizeSpec: "Standard", unit: "each", baseRateCents: 350000, floorCostCents: 170000, pricingType: "piece", sortOrder: 30 },
    { category: "Desk & Regulatory Signs", name: "Thank You for Not Smoking Sign", description: "Printed regulatory sign.", sizeSpec: "380mm × 125mm", unit: "each", baseRateCents: 550000, floorCostCents: 180000, pricingType: "piece", sortOrder: 31 },
    { category: "Desk & Regulatory Signs", name: "Gents Pictogram", description: "Standard gents pictogram door sign.", sizeSpec: "160mm × 120mm", unit: "each", baseRateCents: 350000, floorCostCents: 130000, pricingType: "piece", sortOrder: 32 },
    { category: "Desk & Regulatory Signs", name: "Ladies Pictogram", description: "Standard ladies pictogram door sign.", sizeSpec: "160mm × 120mm", unit: "each", baseRateCents: 350000, floorCostCents: 130000, pricingType: "piece", sortOrder: 33 },
    { category: "Desk & Regulatory Signs", name: "Fire Exit Signs", description: "Compliant illuminated fire exit sign.", sizeSpec: "300mm × 80mm", unit: "each", baseRateCents: 320000, floorCostCents: 220000, pricingType: "piece", sortOrder: 34 },
    // ── WINDOW GRAPHICS ───────────────────────────────────────────────────────
    { category: "Window Graphics", name: "Window Branding (SAV)", description: "High-resolution SAV vinyl print applied to windows.", sizeSpec: "Per SqM", unit: "sqm", baseRateCents: 150000, floorCostCents: 75000, pricingType: "sqm", sortOrder: 40 },
    { category: "Window Graphics", name: "Window Debranding (Removal)", description: "Removal of existing window vinyl branding.", sizeSpec: "Per SqM", unit: "sqm", baseRateCents: 60000, floorCostCents: 35000, pricingType: "sqm", sortOrder: 41 },
    { category: "Window Graphics", name: "Window Tinting (Decorative / Reflective / Dual)", description: "Decorative or reflective window tint film, applied.", sizeSpec: "Per SqM", unit: "sqm", baseRateCents: 125000, floorCostCents: 65000, pricingType: "sqm", sortOrder: 42 },
    // ── OTHER ITEMS ──────────────────────────────────────────────────────────
    { category: "Other Items & Accessories", name: "Snapper Frame A4", description: "Front-loading aluminium snap frame.", sizeSpec: "A4", unit: "each", baseRateCents: 487000, floorCostCents: 280000, pricingType: "piece", sortOrder: 50 },
    { category: "Other Items & Accessories", name: "Snapper Frame A3", description: "Front-loading aluminium snap frame.", sizeSpec: "A3", unit: "each", baseRateCents: 520000, floorCostCents: 335000, pricingType: "piece", sortOrder: 51 },
    { category: "Other Items & Accessories", name: "Snapper Frame A2", description: "Front-loading aluminium snap frame.", sizeSpec: "A2", unit: "each", baseRateCents: 570000, floorCostCents: 370000, pricingType: "piece", sortOrder: 52 },
    { category: "Other Items & Accessories", name: "Snapper Frame A1", description: "Front-loading aluminium snap frame.", sizeSpec: "A1", unit: "each", baseRateCents: 650000, floorCostCents: 420000, pricingType: "piece", sortOrder: 53 },
    { category: "Other Items & Accessories", name: "Paper Stand / Brochure Holder (3-Pocket)", description: "600mm 3-pocket freestanding brochure holder.", sizeSpec: "600mm, 3 Pocket", unit: "each", baseRateCents: 850000, floorCostCents: 350000, pricingType: "piece", sortOrder: 54 },
    { category: "Other Items & Accessories", name: "Suggestion Box", description: "Standard branded suggestion box.", sizeSpec: "Standard", unit: "each", baseRateCents: 950000, floorCostCents: 450000, pricingType: "piece", sortOrder: 55 },
    { category: "Other Items & Accessories", name: "Cheque Book / Deposit Box", description: "Standard branded deposit/cheque box.", sizeSpec: "300mm standard", unit: "each", baseRateCents: 950000, floorCostCents: 450000, pricingType: "piece", sortOrder: 56 },
    { category: "Other Items & Accessories", name: "Wall Mount Notice Board", description: "Wall-mounted notice board.", sizeSpec: "900mm × 600mm", unit: "each", baseRateCents: 650000, floorCostCents: 320000, pricingType: "piece", sortOrder: 57 },
    // ── REPAIRS & MAINTENANCE ────────────────────────────────────────────────
    { category: "Repairs & Maintenance", name: "New Flex for Fascia Sign (Replacement)", description: "Supply and install replacement 600gsm flex on existing fascia sign mainframe.", sizeSpec: "Per SqM", unit: "sqm", baseRateCents: 180000, floorCostCents: 150000, pricingType: "sqm", sortOrder: 60 },
    { category: "Repairs & Maintenance", name: "Replacement LED Tubes / Modules (2D Fascia)", description: "Supply and install replacement LED tubes or modules.", sizeSpec: "Each", unit: "each", baseRateCents: 45000, floorCostCents: 30000, pricingType: "piece", sortOrder: 61 },
    { category: "Repairs & Maintenance", name: "Fascia Repainting", description: "Repaint existing fascia sign metalwork.", sizeSpec: "Per SqM", unit: "sqm", baseRateCents: 280000, floorCostCents: 150000, pricingType: "sqm", sortOrder: 62 },
    { category: "Repairs & Maintenance", name: "Replacing Mainframes", description: "Supply and install replacement mainframe extrusions.", sizeSpec: "Per LM", unit: "metre", baseRateCents: 950000, floorCostCents: 650000, pricingType: "linear", sortOrder: 63 },
    { category: "Repairs & Maintenance", name: "Undercanopy Sign Refurbishment (Retail/Corporate)", description: "Full refurbishment of undercanopy sign.", sizeSpec: "1220mm × 600mm", unit: "lot", baseRateCents: 1800000, floorCostCents: 950000, pricingType: "piece", sortOrder: 64 },
    { category: "Repairs & Maintenance", name: "Road Signs Rebranding", description: "Rebrand and reinstall road/pole sign.", sizeSpec: "8ft × 4ft", unit: "lot", baseRateCents: 1850000, floorCostCents: 1350000, pricingType: "piece", sortOrder: 65 },
    { category: "Repairs & Maintenance", name: "Fascia Cleaning & Preventive Maintenance", description: "Professional cleaning and PM service.", sizeSpec: "Per SqM", unit: "sqm", baseRateCents: 450000, floorCostCents: 300000, pricingType: "sqm", sortOrder: 66 },
  ];

  const signageItemsCount = (
    await c.sql<Row>`select count(*) as cnt from rate_card_items where rate_card_id = ${signageId} and company_id = ${c.companyId}`
  )[0];
  if (n(signageItemsCount ?? {}, "cnt") === 0) {
    for (const item of signageItems) {
      await c.sql`insert into rate_card_items (
        id, company_id, rate_card_id, category, name, description, pricing_type, unit,
        base_rate_cents, floor_cost_cents, size_spec, setup_fee_cents, min_order_qty, tiers_json, notes, sort_order
      ) values (
        ${id()}, ${c.companyId}, ${signageId}, ${item.category}, ${item.name}, ${item.description},
        ${item.pricingType}, ${item.unit}, ${item.baseRateCents}, ${item.floorCostCents}, ${item.sizeSpec},
        0, 1, '[]', '', ${item.sortOrder}
      )`;
    }
  }

  // ── FAMILY BANK KAMUKUNJI BRANCH SIGNAGE & BRANDING RFQ (SLA) ──────────────
  const familyBankItems: Array<{
    category: string; name: string; description: string; sizeSpec: string;
    unit: string; baseRateCents: number; floorCostCents: number; pricingType: PricingType; sortOrder: number;
    breakdownItems?: { id: string; name: string; qty: number; unit: string; unitPriceCents: number }[];
  }> = [
    {
      category: "Supply and Installation of Main Fascia Signage",
      name: "Two-Sided Main Fascia Sign (22.5m × 900mm) with 20mm Face-lit Acrylic",
      description: "Supply, fabricate, deliver, and install a new two-sided main fascia sign measuring 22,500mm × 900 mm, comprising a 4 mm thick Aluminium Composite Panel (Aluco Board) backing fixed onto an appropriately designed and fabricated RHS steel support structure. The signage shall incorporate 20 mm thick 2D face-lit acrylic letters and logo mounted on the ACP backing, complete with all necessary internal wiring, approved high-quality LED lighting modules, drivers, transformers, electrical connections, testing and commissioning.",
      sizeSpec: "22,500mm × 900 mm",
      unit: "each",
      baseRateCents: 85000000,
      floorCostCents: 52000000,
      pricingType: "piece",
      sortOrder: 1,
      breakdownItems: [
        { id: "fb-bom-1", name: "4mm Aluco Board ACP Backing", qty: 1, unit: "job", unitPriceCents: 12000000 },
        { id: "fb-bom-2", name: "RHS Steel Support Structure & Rigging", qty: 1, unit: "job", unitPriceCents: 18000000 },
        { id: "fb-bom-3", name: "20mm Face-lit Acrylic Letters & Logo", qty: 1, unit: "job", unitPriceCents: 25000000 },
        { id: "fb-bom-4", name: "Approved LED Lighting Modules & Drivers", qty: 1, unit: "job", unitPriceCents: 15000000 },
        { id: "fb-bom-5", name: "Weather-sealed Cabling & Connections", qty: 1, unit: "job", unitPriceCents: 5000000 },
        { id: "fb-bom-6", name: "Fabrication Labor, Testing & Commissioning", qty: 1, unit: "job", unitPriceCents: 10000000 },
      ],
    },
    {
      category: "Supply and Installation of Main Fascia Signage",
      name: "Cashpoint ATM 20mm Facelit Letters on ACP Backing (1600mm × 400mm)",
      description: "Cashpoint ATM 20mm facelit letters on ACP backing measuring 1600mm x 400mm, complete with internal LED lighting modules, driver, and weather-sealed wiring.",
      sizeSpec: "1600mm × 400mm",
      unit: "each",
      baseRateCents: 4800000,
      floorCostCents: 2800000,
      pricingType: "piece",
      sortOrder: 2,
      breakdownItems: [
        { id: "fb-bom-7", name: "4mm Aluco Board ACP Backing", qty: 1, unit: "pcs", unitPriceCents: 800000 },
        { id: "fb-bom-8", name: "20mm Face-lit Acrylic Letters", qty: 1, unit: "set", unitPriceCents: 1800000 },
        { id: "fb-bom-9", name: "LED Lighting Modules & 12V Driver", qty: 1, unit: "set", unitPriceCents: 1200000 },
        { id: "fb-bom-10", name: "Cabling, Weather-seal & Wiring", qty: 1, unit: "job", unitPriceCents: 400000 },
        { id: "fb-bom-11", name: "Fabrication & Assembly Labor", qty: 1, unit: "job", unitPriceCents: 600000 },
      ],
    },
    {
      category: "Supply and Installation of Main Fascia Signage",
      name: "Backlit Perspex Brand Artwork (1200mm × 1800mm)",
      description: "Supply and install backlit perspex Brand Artwork measuring 1200mm x 1800mm complete with perimeter aluminum frame and backlighting.",
      sizeSpec: "1200mm × 1800mm",
      unit: "each",
      baseRateCents: 3800000,
      floorCostCents: 2200000,
      pricingType: "piece",
      sortOrder: 3,
      breakdownItems: [
        { id: "fb-bom-12", name: "Perspex / Acrylic Sheet (1.2m × 1.8m)", qty: 1, unit: "sheet", unitPriceCents: 1200000 },
        { id: "fb-bom-13", name: "High-Res Translucent UV Printing", qty: 1, unit: "m²", unitPriceCents: 800000 },
        { id: "fb-bom-14", name: "Perimeter Extruded Aluminium Frame", qty: 1, unit: "set", unitPriceCents: 700000 },
        { id: "fb-bom-15", name: "High-Density LED Backlighting & Driver", qty: 1, unit: "set", unitPriceCents: 600000 },
        { id: "fb-bom-16", name: "Fabrication & Assembly Labor", qty: 1, unit: "job", unitPriceCents: 500000 },
      ],
    },
    {
      category: "Supply and Installation of Main Fascia Signage",
      name: "Printed Film Glass Window Branding (Graphical)",
      description: "Supply and fix Printed film on glass window branding - Graphical measuring as guided per architectural elevation.",
      sizeSpec: "Per SqM",
      unit: "sqm",
      baseRateCents: 280000,
      floorCostCents: 160000,
      pricingType: "sqm",
      sortOrder: 4,
    },
    {
      category: "Supply and Installation of Main Fascia Signage",
      name: "Frosted Vinyl Privacy Film Window Branding",
      description: "Supply and fix frosted glass manifestation and privacy vinyl film on exterior/interior glazing.",
      sizeSpec: "Per SqM",
      unit: "sqm",
      baseRateCents: 220000,
      floorCostCents: 130000,
      pricingType: "sqm",
      sortOrder: 5,
    },
    {
      category: "Supply and Installation of Main Fascia Signage",
      name: 'Standard Aluco Board Engraved "BUSINESS HOURS" (450mm × 330mm)',
      description: 'Supply and fix a standard aluco board engraved "BUSINESS HOURS" measuring 450mm x 330mm with vinyl lettering.',
      sizeSpec: "450mm × 330mm",
      unit: "each",
      baseRateCents: 450000,
      floorCostCents: 220000,
      pricingType: "piece",
      sortOrder: 6,
    },
    {
      category: "Welcome Counter Sign",
      name: "10mm Black Laser-Cut 2D Acrylic Counter Sign",
      description: "Supply and install 10mm thick BLACK laser cut 2D acrylic directly mounted to welcome counter facade.",
      sizeSpec: "Custom profile",
      unit: "each",
      baseRateCents: 1850000,
      floorCostCents: 950000,
      pricingType: "piece",
      sortOrder: 10,
      breakdownItems: [
        { id: "fb-bom-17", name: "10mm Solid Black Acrylic Sheet", qty: 1, unit: "pcs", unitPriceCents: 800000 },
        { id: "fb-bom-18", name: "Laser / CNC Profile Cutting", qty: 1, unit: "job", unitPriceCents: 450000 },
        { id: "fb-bom-19", name: "3M High-Bond VHB Adhesive & Studs", qty: 1, unit: "set", unitPriceCents: 250000 },
        { id: "fb-bom-20", name: "Edge Polish & Installation", qty: 1, unit: "job", unitPriceCents: 350000 },
      ],
    },
    {
      category: "Welcome Counter Sign",
      name: "Vinyl Sticker Swoosh with Family Bank Pantone Colors (1500mm × 310mm)",
      description: "Supply and install a vinyl sticker swoosh with FAMILY BANK PANTONE colors measuring 1500mm x 310mm.",
      sizeSpec: "1500mm × 310mm",
      unit: "each",
      baseRateCents: 380000,
      floorCostCents: 180000,
      pricingType: "piece",
      sortOrder: 11,
    },
    {
      category: "Welcome Counter Sign",
      name: "10mm Laser-Cut Acrylic Logo on Counter",
      description: "Supply and install 10mm thick laser cut acrylic logo directly on welcome counter with 3M VHB bonding.",
      sizeSpec: "400mm emblem",
      unit: "each",
      baseRateCents: 1650000,
      floorCostCents: 850000,
      pricingType: "piece",
      sortOrder: 12,
    },
    {
      category: "Brand Feature, Feature wall",
      name: "Laser-Cut Acrylic Architectural Pattern (3500mm × 3000mm)",
      description: "Supply and install Laser cut acrylic pattern mounted on painted feature wall measuring 3500mm x 3000mm as per architect detail.",
      sizeSpec: "3500mm × 3000mm",
      unit: "each",
      baseRateCents: 14500000,
      floorCostCents: 8500000,
      pricingType: "piece",
      sortOrder: 20,
    },
    {
      category: "Desk Signs",
      name: "10mm Family Bank Dark Blue Laser-Cut Acrylic Desk Sign",
      description: "Supply and install 10mm thick Family Bank Dark Blue laser cut acrylic desk signs for customer service officers.",
      sizeSpec: "300mm standard",
      unit: "each",
      baseRateCents: 320000,
      floorCostCents: 160000,
      pricingType: "piece",
      sortOrder: 30,
    },
    {
      category: "Teller Signs",
      name: "10mm White Laser-Cut Acrylic Direct Teller Sign",
      description: "Supply and install 10mm thick WHITE laser cut acrylic directly on teller cubicle counter partitions.",
      sizeSpec: "Custom profile",
      unit: "each",
      baseRateCents: 650000,
      floorCostCents: 320000,
      pricingType: "piece",
      sortOrder: 40,
    },
    {
      category: "Teller Signs",
      name: "Vinyl Sticker Swoosh with Family Bank Pantone Colors (500mm × 1800mm)",
      description: "Supply and install a vinyl sticker swoosh with FAMILY BANK PANTONE colors measuring 500mm x 1800mm across teller bulkhead.",
      sizeSpec: "500mm × 1800mm",
      unit: "each",
      baseRateCents: 420000,
      floorCostCents: 200000,
      pricingType: "piece",
      sortOrder: 41,
    },
    {
      category: "Senior Officers Board",
      name: "Perspex Senior Officers Directory Board with Chrome Spacers (400mm × 400mm)",
      description: "Supply and install Senior Officers Board as PERSPEX with chrome spacers and interchangeable photo/name slots.",
      sizeSpec: "400mm × 400mm",
      unit: "each",
      baseRateCents: 1450000,
      floorCostCents: 750000,
      pricingType: "piece",
      sortOrder: 50,
    },
    {
      category: "Door signs",
      name: "Aluminium Internal Door Signage (450mm × 80mm)",
      description: "Supply and fix Aluminium Internal door signage as guided and specified with modular slide inserts.",
      sizeSpec: "450mm × 80mm",
      unit: "each",
      baseRateCents: 280000,
      floorCostCents: 140000,
      pricingType: "piece",
      sortOrder: 60,
    },
    {
      category: "Under Canopy (Installation to be advised by the Architect)",
      name: "Under Canopy Double-Sided Forex/Aluco Hanging Sign (1200mm × 600mm)",
      description: "Supply and fix under canopy hanging double sided FOREX/MASTER sign measuring 1200mm x 600mm with steel suspension rods.",
      sizeSpec: "1200mm × 600mm",
      unit: "each",
      baseRateCents: 4200000,
      floorCostCents: 2400000,
      pricingType: "piece",
      sortOrder: 70,
      breakdownItems: [
        { id: "fb-bom-21", name: "High-Density Forex / Aluco Board (1.2m × 0.6m)", qty: 2, unit: "sheet", unitPriceCents: 600000 },
        { id: "fb-bom-22", name: "Double-Sided Vinyl Graphics & Matte Laminate", qty: 1, unit: "job", unitPriceCents: 1000000 },
        { id: "fb-bom-23", name: "Stainless Steel Suspension Rods & Brackets", qty: 1, unit: "set", unitPriceCents: 1000000 },
        { id: "fb-bom-24", name: "Assembly, Rigging & Hoisting", qty: 1, unit: "job", unitPriceCents: 1000000 },
      ],
    },
    {
      category: "Writing Counter Graphic",
      name: "Wall Mounted Printed Branding Stickers on Select Walls (1200mm)",
      description: "Supply and fix wall mounted printed stickers on select walls measuring 1200mm with protective matte overlaminate.",
      sizeSpec: "1200mm",
      unit: "each",
      baseRateCents: 450000,
      floorCostCents: 220000,
      pricingType: "piece",
      sortOrder: 80,
    },
    {
      category: "Writing Counter Graphic",
      name: "Wall Mounted Printed Branding Stickers (Secondary Wall Section)",
      description: "Supply and fix wall mounted printed stickers on select walls measuring 1200mm.",
      sizeSpec: "1200mm",
      unit: "each",
      baseRateCents: 450000,
      floorCostCents: 220000,
      pricingType: "piece",
      sortOrder: 81,
    },
    {
      category: "Writing Counter Graphic",
      name: "Standard Aluminium Desk Signage with Printed Insert (300mm × 60mm)",
      description: "Supply and fix standard Aluminium desk signage with printed insert measuring 300x60mm.",
      sizeSpec: "300mm × 60mm",
      unit: "each",
      baseRateCents: 240000,
      floorCostCents: 120000,
      pricingType: "piece",
      sortOrder: 82,
    },
    {
      category: "Writing Counter Graphic",
      name: 'Standard "THANK YOU FOR BANKING WITH US" Sign (500mm × 280mm)',
      description: 'Supply and fix a standard "THANK YOU FOR BANKING WITH US" acrylic sign measuring 500x280mm.',
      sizeSpec: "500mm × 280mm",
      unit: "each",
      baseRateCents: 350000,
      floorCostCents: 170000,
      pricingType: "piece",
      sortOrder: 83,
    },
    {
      category: "Writing Counter Graphic",
      name: 'Standard "THANK YOU FOR NOT SMOKING" Sign (380mm × 125mm)',
      description: 'Supply and fix a standard "THANK YOU FOR NOT SMOKING IN THE BANK" sign measuring 380x125mm.',
      sizeSpec: "380mm × 125mm",
      unit: "each",
      baseRateCents: 220000,
      floorCostCents: 110000,
      pricingType: "piece",
      sortOrder: 84,
    },
    {
      category: "Writing Counter Graphic",
      name: 'Standard "FIRE EXIT" Signage (300mm × 80mm)',
      description: 'Supply and fix a standard "FIRE EXIT" luminescent / acrylic signage measuring 300x80mm.',
      sizeSpec: "300mm × 80mm",
      unit: "each",
      baseRateCents: 180000,
      floorCostCents: 90000,
      pricingType: "piece",
      sortOrder: 85,
    },
    {
      category: "Writing Counter Graphic",
      name: 'Standard "LADIES / GENTS" Washroom Signage (300mm × 80mm)',
      description: 'Supply and fix a standard "LADIES/GENTS" signage measuring 300x80mm with universal pictograms.',
      sizeSpec: "300mm × 80mm",
      unit: "each",
      baseRateCents: 180000,
      floorCostCents: 90000,
      pricingType: "piece",
      sortOrder: 86,
    },
    {
      category: "Writing Counter Graphic",
      name: 'Standard Aluco Board Engraved "BUSINESS HOURS" (Interior)',
      description: 'Supply and fix a standard aluco board engraved "BUSINESS HOURS" measuring 450x330mm for customer lobby.',
      sizeSpec: "450mm × 330mm",
      unit: "each",
      baseRateCents: 450000,
      floorCostCents: 220000,
      pricingType: "piece",
      sortOrder: 87,
    },
    {
      category: "Writing Counter Graphic",
      name: "Suggestion Box / Cheque Deposit Box (300mm Standard)",
      description: 'Supply and fix a standard "SUGGESTION BOX / CHEQUE DEPOSIT BOX" with lock and key mechanism.',
      sizeSpec: "300mm standard",
      unit: "each",
      baseRateCents: 1850000,
      floorCostCents: 950000,
      pricingType: "piece",
      sortOrder: 88,
      breakdownItems: [
        { id: "fb-bom-25", name: "5mm Clear & Tinted Perspex", qty: 1, unit: "pcs", unitPriceCents: 750000 },
        { id: "fb-bom-26", name: "Laser Cutting & Heat Bending", qty: 1, unit: "job", unitPriceCents: 400000 },
        { id: "fb-bom-27", name: "Precision Cam Lock & Key Mechanism", qty: 1, unit: "set", unitPriceCents: 250000 },
        { id: "fb-bom-28", name: "Acrylic Chloroform Chemical Bonding", qty: 1, unit: "job", unitPriceCents: 200000 },
        { id: "fb-bom-29", name: "Screenprinted Front Graphics", qty: 1, unit: "job", unitPriceCents: 250000 },
      ],
    },
    {
      category: "Writing Counter Graphic",
      name: "Standard Acrylic Calendar Display (300mm × 300mm)",
      description: "Supply and fix a standard calendar as guided measuring 300x300mm with acrylic insert slot.",
      sizeSpec: "300mm × 300mm",
      unit: "each",
      baseRateCents: 380000,
      floorCostCents: 190000,
      pricingType: "piece",
      sortOrder: 89,
    },
    {
      category: "Writing Counter Graphic",
      name: "Pin-Up Notice Board with 10mm U-Profile (900mm × 600mm)",
      description: "Supply and fix a pin up NOTICE BOARD complete with 10mm U profile measuring 900x600 mm.",
      sizeSpec: "900mm × 600mm",
      unit: "each",
      baseRateCents: 950000,
      floorCostCents: 480000,
      pricingType: "piece",
      sortOrder: 90,
    },
    {
      category: "Writing Counter Graphic",
      name: "Standard Tiered Acrylic Brochure Holder",
      description: "Supply and fix a standard BROCHURE HOLDER as per the Family Bank branch branding guide.",
      sizeSpec: "A4 multi-tier",
      unit: "each",
      baseRateCents: 360000,
      floorCostCents: 180000,
      pricingType: "piece",
      sortOrder: 91,
    },
    {
      category: "Writing Counter Graphic",
      name: "Reserved Parking Pole Signage & Base",
      description: "Supply and fix RESERVED PARKING signage as per the guide with galvanized pole and concrete base.",
      sizeSpec: "450mm × 600mm",
      unit: "each",
      baseRateCents: 550000,
      floorCostCents: 280000,
      pricingType: "piece",
      sortOrder: 92,
    },
    {
      category: "Writing Counter Graphic",
      name: "Standard Branded Stainless Steel / Powder Coated Paper Waste Bins",
      description: "Supply and fix standard PAPER WASTE BINS as per the guide.",
      sizeSpec: "Standard lobby bin",
      unit: "each",
      baseRateCents: 250000,
      floorCostCents: 130000,
      pricingType: "piece",
      sortOrder: 93,
    },
    {
      category: "Writing Counter Graphic",
      name: "Statutory County Signage Approvals & Permits",
      description: "Allow for County approvals (Provide receipts; payment of quoted statutory fees to County Government).",
      sizeSpec: "Provisional Sum",
      unit: "sum",
      baseRateCents: 4500000,
      floorCostCents: 4500000,
      pricingType: "lump",
      sortOrder: 94,
    },
    {
      category: "Writing Counter Graphic",
      name: "Preliminaries (Hoisting to 3rd Floor, Transport, Scaffolding & Site Safety)",
      description: "Allow for preliminaries (Hoisting to 3rd floor, Transport, Scaffolding, Health & Safety, PPE and Site Access).",
      sizeSpec: "Provisional Sum",
      unit: "sum",
      baseRateCents: 6500000,
      floorCostCents: 4500000,
      pricingType: "lump",
      sortOrder: 95,
    },
    {
      category: "Writing Counter Graphic",
      name: "Contingency Sum (Expended Only Upon Written Approval)",
      description: "Allow a Contingency Sum of Fifty Thousand Shillings to be expended upon written approval of the Project Manager.",
      sizeSpec: "Contingency Sum",
      unit: "sum",
      baseRateCents: 5000000,
      floorCostCents: 5000000,
      pricingType: "lump",
      sortOrder: 96,
    },
  ];

  // 1. Ensure Family Bank client exists in clients directory
  const familyClient = (
    await c.sql<Row>`select id from clients where company_id = ${c.companyId} and name ilike '%Family Bank%' order by created_at asc limit 1`
  )[0];
  let familyClientId = familyClient ? s(familyClient, "id") : "";
  if (!familyClientId) {
    familyClientId = id();
    await c.sql`insert into clients (
      id, company_id, name, kra_pin, vat_status, client_type, physical_address, postal_address, town, industry,
      payment_terms_days, flag, notes
    ) values (
      ${familyClientId}, ${c.companyId}, 'Family Bank', 'P051111111A', 'registered', 'Corporate',
      'Kamukunji Branch, Nairobi', 'P.O. Box 74145 - 00200 Nairobi', 'Nairobi', 'Banking & Finance',
      30, 'active', 'Official banking SLA partner - Kamukunji branch & network rollouts'
    )`;
  }

  // 2. Ensure Family Bank SLA Rate Card exists
  const fbCardRow = (
    await c.sql<Row>`select id, title from rate_cards where company_id = ${c.companyId} and (code = 'FB-KMK-2026' or title ilike '%Family Bank%' or title = 'Family') order by created_at asc limit 1`
  )[0];
  let fbCardId = fbCardRow ? s(fbCardRow, "id") : "";
  if (!fbCardId) {
    fbCardId = id();
    await c.sql`insert into rate_cards (
      id, company_id, title, code, kind, division, client_id, status, valid_from, valid_until, currency, vat_mode, terms, created_by
    ) values (
      ${fbCardId}, ${c.companyId}, 'Family Bank Kamukunji Branch — Signage & Branding RFQ 2026', 'FB-KMK-2026',
      'client', 'signage', ${familyClientId}, 'active',
      ${`${year}-01-01`}, ${`${year + 1}-12-31`}, 'KES', 'exclusive',
      'Official contracted branch signage tariff for Family Bank Kamukunji Branch and network rollouts. Standard turnaround 5-7 business days.',
      ${c.userId}
    )`;
  } else {
    await c.sql`update rate_cards set
      title = 'Family Bank Kamukunji Branch — Signage & Branding RFQ 2026',
      code = 'FB-KMK-2026',
      kind = 'client',
      division = 'signage',
      client_id = ${familyClientId},
      status = 'active',
      updated_at = now()
      where id = ${fbCardId} and company_id = ${c.companyId}`;
  }

  // 3. Ensure items are populated for Family Bank
  const fbItemsCount = (
    await c.sql<Row>`select count(*) as cnt from rate_card_items where rate_card_id = ${fbCardId} and company_id = ${c.companyId}`
  )[0];
  if (n(fbItemsCount ?? {}, "cnt") === 0) {
    for (const item of familyBankItems) {
      await c.sql`insert into rate_card_items (
        id, company_id, rate_card_id, category, name, description, pricing_type, unit,
        base_rate_cents, floor_cost_cents, size_spec, setup_fee_cents, min_order_qty, tiers_json, breakdown_items_json, notes, sort_order
      ) values (
        ${id()}, ${c.companyId}, ${fbCardId}, ${item.category}, ${item.name}, ${item.description},
        ${item.pricingType}, ${item.unit}, ${item.baseRateCents}, ${item.floorCostCents}, ${item.sizeSpec},
        0, 1, '[]', ${JSON.stringify(item.breakdownItems || [])}, '', ${item.sortOrder}
      )`;
    }
  } else {
    // Backfill component breakdowns for existing FB items
    for (const item of familyBankItems) {
      if (item.breakdownItems) {
        await c.sql`update rate_card_items
          set breakdown_items_json = ${JSON.stringify(item.breakdownItems)}
          where rate_card_id = ${fbCardId} and company_id = ${c.companyId} and name = ${item.name} and (breakdown_items_json is null or breakdown_items_json = '[]')`;
      }
    }
  }
}

export async function listRateCards(userId: string, clientId?: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "viewCommercialPricing");
  await ensureRateCardsBootstrapped(c);

  const rows = clientId
    ? await c.sql<Row>`
        select r.*, cl.name as client_name,
          (select count(*) from rate_card_items where rate_card_id = r.id and company_id = r.company_id) as items_count,
          (select json_agg(distinct category) from rate_card_items where rate_card_id = r.id and company_id = r.company_id) as categories_json
        from rate_cards r
        left join clients cl on cl.id = r.client_id
        where r.company_id = ${c.companyId}
          and (r.client_id = ${clientId} or r.kind = 'master')
        order by (case when r.kind = 'master' then 0 else 1 end) asc, r.updated_at desc
      `
    : await c.sql<Row>`
        select r.*, cl.name as client_name,
          (select count(*) from rate_card_items where rate_card_id = r.id and company_id = r.company_id) as items_count,
          (select json_agg(distinct category) from rate_card_items where rate_card_id = r.id and company_id = r.company_id) as categories_json
        from rate_cards r
        left join clients cl on cl.id = r.client_id
        where r.company_id = ${c.companyId}
        order by (case when r.kind = 'master' then 0 else 1 end) asc, r.updated_at desc
      `;
  return rows.map((row) => mapRateCard(row));
}

export async function getRateCard(userId: string, rateCardId: string) {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "viewCommercialPricing");
  await ensureRateCardsBootstrapped(c);

  const row = (
    await c.sql<Row>`select r.*, cl.name as client_name
      from rate_cards r
      left join clients cl on cl.id = r.client_id
      where r.id = ${rateCardId} and r.company_id = ${c.companyId}`
  )[0];
  if (!row) throw new Error("Rate card not found.");

  const itemRows = await c.sql<Row>`
    select * from rate_card_items
    where rate_card_id = ${rateCardId} and company_id = ${c.companyId}
    order by category asc, sort_order asc, name asc
  `;
  const items = itemRows.map((itemRow) => mapRateCardItem(itemRow, c.effectivePermissions));
  return mapRateCard(row, items);
}

export async function saveRateCard(
  userId: string,
  input: {
    id?: string;
    title: string;
    code?: string;
    kind?: "master" | "client" | "client_contract";
    division?: "branding" | "signage" | "all";
    clientId?: string;
    status?: "draft" | "active" | "archived";
    validFrom?: string;
    validUntil?: string;
    currency?: string;
    vatMode?: "exclusive" | "inclusive";
    terms?: string;
  }
) {
  const c = await contextFor(userId);
  assertPricingWrite(c.effectivePermissions);

  const cardId = input.id ? clip(input.id, 80) : id();
  const title = must(input.title, "Rate Card Title", 200);
  const code = clip(input.code || "", 40);
  const isClient = input.kind === "client" || input.kind === "client_contract" || !!input.clientId;
  const kind = isClient ? "client" : "master";
  const division = ["branding", "signage", "all"].includes(String(input.division)) ? String(input.division) : "all";
  const clientId = isClient ? clip(input.clientId, 80) : "";
  if (clientId) {
    const client = (
      await c.sql<Row>`select id from clients
        where id = ${clientId} and company_id = ${c.companyId}`
    )[0];
    if (!client) throw new Error("Client not found.");
  }
  const status = ["draft", "active", "archived"].includes(String(input.status)) ? String(input.status) : "active";
  const validFrom = dateOrNull(clip(input.validFrom, 10));
  const validUntil = dateOrNull(clip(input.validUntil, 10));
  const vatMode = input.vatMode === "inclusive" ? "inclusive" : "exclusive";
  const terms = clip(input.terms, 3000);

  if (input.id) {
    await c.sql`update rate_cards set
      title = ${title}, code = ${code}, kind = ${kind}, division = ${division}, client_id = ${clientId},
      status = ${status}, valid_from = ${validFrom}, valid_until = ${validUntil},
      vat_mode = ${vatMode}, terms = ${terms}, updated_at = now()
      where id = ${cardId} and company_id = ${c.companyId}`;
    await audit(c, "update", "rate_card", cardId, title);
  } else {
    await c.sql`insert into rate_cards (
      id, company_id, title, code, kind, division, client_id, status, valid_from, valid_until, currency, vat_mode, terms, created_by
    ) values (
      ${cardId}, ${c.companyId}, ${title}, ${code}, ${kind}, ${division}, ${clientId},
      ${status}, ${validFrom}, ${validUntil}, 'KES', ${vatMode}, ${terms}, ${c.userId}
    )`;
    await audit(c, "create", "rate_card", cardId, title);
  }

  return getRateCard(userId, cardId);
}

export async function duplicateRateCard(
  userId: string,
  inputOrId:
    | {
        rateCardId?: string;
        id?: string;
        title?: string;
        newTitle?: string;
        kind?: "master" | "client_contract";
        clientId?: string;
      }
    | string,
  maybeTitle?: string
) {
  const c = await contextFor(userId);
  assertPricingWrite(c.effectivePermissions);

  const cardId = typeof inputOrId === "string" ? inputOrId : inputOrId.rateCardId || inputOrId.id || "";
  const source = await getRateCard(userId, cardId);
  const newId = id();
  const rawTitle =
    typeof inputOrId === "string"
      ? maybeTitle
      : inputOrId.title || inputOrId.newTitle || maybeTitle;
  const title = clip(rawTitle?.trim() || `${source.title} (Copy)`, 200);
  const kind =
    typeof inputOrId === "object"
      ? inputOrId.kind || (inputOrId.clientId ? "client_contract" : source.kind)
      : source.kind;
  const clientId =
    typeof inputOrId === "object"
      ? inputOrId.clientId || (kind === "client_contract" ? source.clientId : "")
      : source.clientId;
  if (clientId) {
    const client = (
      await c.sql<Row>`select id from clients
        where id = ${clientId} and company_id = ${c.companyId}`
    )[0];
    if (!client) throw new Error("Client not found.");
  }

  await c.sql`insert into rate_cards (
    id, company_id, title, kind, division, client_id, status, valid_from, valid_until, currency, vat_mode, terms, created_by
  ) values (
    ${newId}, ${c.companyId}, ${title}, ${kind}, ${source.division}, ${clientId},
    'active', ${source.validFrom || null}, ${source.validUntil || null}, ${source.currency}, ${source.vatMode}, ${source.terms}, ${c.userId}
  )`;

  for (const item of source.items || []) {
    await c.sql`insert into rate_card_items (
      id, company_id, rate_card_id, category, name, description, pricing_type, unit, base_rate_cents, floor_cost_cents, size_spec, setup_fee_cents, min_order_qty, tiers_json, notes, sort_order
    ) values (
      ${id()}, ${c.companyId}, ${newId}, ${item.category}, ${item.name}, ${item.description},
      ${item.pricingType}, ${item.unit}, ${item.baseRateCents}, ${item.floorCostCents || 0}, ${item.sizeSpec || ""}, ${item.setupFeeCents}, ${item.minOrderQty},
      ${JSON.stringify(item.tiers)}, ${item.notes}, ${item.sortOrder}
    )`;
  }

  await audit(c, "create", "rate_card", newId, `Cloned from ${source.title}`);
  return getRateCard(userId, newId);
}

export async function deleteRateCard(userId: string, rateCardId: string) {
  const c = await contextFor(userId);
  assertPricingWrite(c.effectivePermissions);

  const row = (await c.sql<Row>`select title from rate_cards where id = ${rateCardId} and company_id = ${c.companyId}`)[0];
  if (!row) throw new Error("Rate card not found.");

  await c.sql`delete from rate_card_items where rate_card_id = ${rateCardId} and company_id = ${c.companyId}`;
  await c.sql`delete from rate_cards where id = ${rateCardId} and company_id = ${c.companyId}`;
  await audit(c, "delete", "rate_card", rateCardId, s(row, "title"));
  return { ok: true };
}

export async function saveRateCardItem(
  userId: string,
  input: {
    id?: string;
    rateCardId: string;
    category: string;
    name: string;
    description?: string;
    sizeSpec?: string;
    pricingType: PricingType;
    unit?: string;
    baseRateCents: number;
    floorCostCents?: number;
    setupFeeCents?: number;
    minOrderQty?: number;
    tiers?: RateCardTier[];
    notes?: string;
    sortOrder?: number;
    breakdownItems?: { id: string; name: string; qty: number; unit: string; unitPriceCents: number }[];
  }
) {
  const c = await contextFor(userId);
  assertPricingWrite(c.effectivePermissions);

  const rateCardId = must(input.rateCardId, "Rate Card ID", 80);
  const card = (await c.sql<Row>`select id from rate_cards where id = ${rateCardId} and company_id = ${c.companyId}`)[0];
  if (!card) throw new Error("Rate card not found.");

  const itemId = input.id ? clip(input.id, 80) : id();
  const existingItem = input.id
    ? (await c.sql<Row>`select floor_cost_cents, breakdown_items_json from rate_card_items
        where id = ${itemId} and rate_card_id = ${rateCardId} and company_id = ${c.companyId}`)[0]
    : undefined;
  if (input.id && !existingItem) throw new Error("Rate card item not found.");
  const category = clip(input.category.trim() || "General", 80);
  const name = must(input.name, "Item Name", 200);
  const description = clip(input.description, 600);
  const pricingType = input.pricingType || "piece";
  const unit = clip(input.unit?.trim() || "pcs", 20);
  const baseRateCents = Math.max(0, int(input.baseRateCents));
  const setupFeeCents = Math.max(0, int(input.setupFeeCents ?? 0));
  const minOrderQty = Math.max(1, int(input.minOrderQty ?? 1));
  const tiers = (input.tiers || []).map((t) => ({
    minQty: Math.max(1, int(t.minQty)),
    maxQty: t.maxQty ? Math.max(1, int(t.maxQty)) : null,
    rateCents: Math.max(0, int(t.rateCents)),
  }));
  const submittedBreakdownItems = (input.breakdownItems || []).map((b) => ({
    id: b.id || id(),
    name: clip(b.name || "", 200),
    qty: Math.max(0, Number(b.qty) || 1),
    unit: clip(b.unit || "pcs", 20),
    unitPriceCents: Math.max(0, int(b.unitPriceCents || 0)),
  }));
  const costFields = protectRateCardItemCosts(
    c.effectivePermissions,
    {
      floorCostCents: Math.max(0, int(input.floorCostCents ?? 0)),
      breakdownItems: submittedBreakdownItems,
    },
    existingItem
      ? {
          floorCostCents: n(existingItem, "floor_cost_cents"),
          breakdownItems: j(s(existingItem, "breakdown_items_json"), []),
        }
      : undefined,
  );
  const breakdownItems = costFields.breakdownItems ?? [];
  const notes = clip(input.notes, 500);
  const sortOrder = int(input.sortOrder ?? 0);

  const floorCostCents = costFields.floorCostCents;
  const sizeSpec = clip(input.sizeSpec?.trim() || "", 100);

  if (input.id) {
    await c.sql`update rate_card_items set
      category = ${category}, name = ${name}, description = ${description},
      pricing_type = ${pricingType}, unit = ${unit}, base_rate_cents = ${baseRateCents},
      floor_cost_cents = ${floorCostCents}, size_spec = ${sizeSpec},
      setup_fee_cents = ${setupFeeCents}, min_order_qty = ${minOrderQty},
      tiers_json = ${JSON.stringify(tiers)}, breakdown_items_json = ${JSON.stringify(breakdownItems)},
      notes = ${notes}, sort_order = ${sortOrder}
      where id = ${itemId} and rate_card_id = ${rateCardId} and company_id = ${c.companyId}`;
  } else {
    await c.sql`insert into rate_card_items (
      id, company_id, rate_card_id, category, name, description, pricing_type, unit,
      base_rate_cents, floor_cost_cents, size_spec, setup_fee_cents, min_order_qty, tiers_json, breakdown_items_json, notes, sort_order
    ) values (
      ${itemId}, ${c.companyId}, ${rateCardId}, ${category}, ${name}, ${description},
      ${pricingType}, ${unit}, ${baseRateCents}, ${floorCostCents}, ${sizeSpec}, ${setupFeeCents}, ${minOrderQty},
      ${JSON.stringify(tiers)}, ${JSON.stringify(breakdownItems)}, ${notes}, ${sortOrder}
    )`;
  }

  await c.sql`update rate_cards set updated_at = now() where id = ${rateCardId} and company_id = ${c.companyId}`;
  return getRateCard(userId, rateCardId);
}

export async function deleteRateCardItem(
  userId: string,
  input: { rateCardId?: string; itemId: string } | string
) {
  const c = await contextFor(userId);
  assertPricingWrite(c.effectivePermissions);

  const itemId = typeof input === "string" ? input : input.itemId;
  const row = (
    await c.sql<Row>`select rate_card_id from rate_card_items where id = ${itemId} and company_id = ${c.companyId}`
  )[0];
  if (!row) return;
  const rateCardId = s(row, "rate_card_id");
  await c.sql`delete from rate_card_items where id = ${itemId} and company_id = ${c.companyId}`;
  await c.sql`update rate_cards set updated_at = now() where id = ${rateCardId} and company_id = ${c.companyId}`;
  return getRateCard(userId, rateCardId);
}

export async function createQuoteFromRateCard(
  userId: string,
  inputOrId:
    | {
        rateCardId: string;
        clientId?: string;
        projectTitle?: string;
        items?: { itemId: string; qty: number; widthMm?: number; heightMm?: number }[];
        itemQuantities?: { itemId: string; quantity: number }[];
      }
    | string,
  maybeItemQuantities?: { itemId: string; quantity: number }[]
) {
  const c = await contextFor(userId);
  assertModuleWrite(c.effectivePermissions, "viewCommercialPricing");

  const rateCardId = typeof inputOrId === "string" ? inputOrId : inputOrId.rateCardId;
  const card = await getRateCard(userId, rateCardId);

  let clientId = typeof inputOrId === "object" ? inputOrId.clientId || card.clientId : card.clientId;
  if (!clientId) {
    const firstClient = (
      await c.sql<Row>`select id from clients where company_id = ${c.companyId} order by created_at asc limit 1`
    )[0];
    if (firstClient) clientId = s(firstClient, "id");
  }
  if (!clientId) throw new Error("Please add a client first before creating a quotation.");

  const cardItemsMap = new Map((card.items || []).map((item) => [item.id, item]));

  const rawItems =
    typeof inputOrId === "object"
      ? inputOrId.items ||
        (inputOrId.itemQuantities || []).map((iq) => ({ itemId: iq.itemId, qty: iq.quantity }))
      : (maybeItemQuantities || []).map((iq) => ({ itemId: iq.itemId, qty: iq.quantity }));

  const lines: DocLine[] = [];
  for (const requested of rawItems) {
    const item = cardItemsMap.get(requested.itemId);
    if (!item) continue;

    const qty = Math.max(item.minOrderQty, requested.qty || 1);
    let applicableRateCents = item.baseRateCents;

    for (const tier of item.tiers) {
      if (qty >= tier.minQty && (tier.maxQty === null || qty <= tier.maxQty)) {
        applicableRateCents = tier.rateCents;
        break;
      }
    }

    lines.push({
      id: id(),
      pricingType: item.pricingType,
      qtyMilli: qty * 1000,
      unitPriceCents: applicableRateCents,
      widthMm: (requested as any).widthMm || 0,
      heightMm: (requested as any).heightMm || 0,
      vatCategory: "standard",
      lineDiscountKind: "none",
      lineDiscountValue: 0,
      optional: false,
      optionGroup: "",
      setupFeeCents: item.setupFeeCents,
      unitCostCents: item.floorCostCents || 0,
      description: item.name,
      spec: item.description,
      unit: item.unit,
      siteId: "",
      siteName: "",
      apparel: [],
      sectionTitle: item.category || undefined,
      breakdownItems: item.breakdownItems ? item.breakdownItems.map((b) => ({ ...b })) : undefined,
    });
  }

  if (lines.length === 0) throw new Error("Please select at least one item from the rate card.");

  const division = card.division === "all" ? "branding" : card.division;
  const prefix = division === "signage" ? c.company.quotePrefixSignage : c.company.quotePrefixBranding;
  const quoteNumber = await nextNumber(c.sql, c.companyId, prefix);
  const quoteId = id();
  const totals = calculate({
    lines,
    vatMode: card.vatMode,
    vatRateBps: 1600,
    discountKind: "none",
    discountValue: 0,
    selectedOptions: [],
    withholdingBps: 0,
    withholdingVatBps: 0,
    paymentsCents: 0,
    creditsCents: 0,
  });

  const projectTitle = clip(
    (typeof inputOrId === "object" ? inputOrId.projectTitle : undefined) || `Order from ${card.title}`,
    200
  );

  await c.sql`insert into quotations (
    id, company_id, root_id, number, revision, division, client_id, contact_id, project_title, client_ref,
    status, vat_mode, discount_kind, discount_value, cost_notes, prepared_by, lines_json, totals_json,
    is_template, template_name, tender, created_by, breakdown_display_mode
  ) values (
    ${quoteId}, ${c.companyId}, ${quoteId}, ${quoteNumber}, 1, ${division}, ${clientId}, ${""},
    ${projectTitle}, ${""}, 'draft', ${card.vatMode}, 'none', 0,
    ${`Generated from Rate Card: ${card.title}`}, ${c.userName}, ${JSON.stringify(lines)}, ${JSON.stringify(totals)},
    false, '', false, ${c.userId}, 'detailed'
  )`;

  await audit(c, "create", "quotation", quoteId, quoteNumber);
  return getQuote(userId, quoteId);
}

export async function getClientActiveRateCard(userId: string, clientId: string): Promise<RateCard | null> {
  const c = await contextFor(userId);
  assertPermission(c.effectivePermissions, "viewCommercialPricing");
  const row = (
    await c.sql<Row>`select r.*, cl.name as client_name
      from rate_cards r
      left join clients cl on cl.id = r.client_id
      where r.company_id = ${c.companyId} and r.client_id = ${clientId} and r.status = 'active'
      order by r.updated_at desc limit 1`
  )[0];
  if (!row) return null;
  const items = (await c.sql<Row>`select * from rate_card_items where rate_card_id = ${s(row, "id")} and company_id = ${c.companyId} order by category asc, sort_order asc`)
    .map((itemRow) => mapRateCardItem(itemRow, c.effectivePermissions));
  return mapRateCard(row, items);
}

export async function importRateCardItems(
  userId: string,
  input: {
    rateCardId: string;
    rows: Array<{
      category: string;
      name: string;
      description?: string;
      sizeSpec?: string;
      unit: string;
      baseRateCents: number;
      floorCostCents?: number;
      pricingType?: string;
    }>;
    mode: "merge" | "replace";
  }
) {
  const c = await contextFor(userId);
  assertPricingWrite(c.effectivePermissions);
  const canEditCosts = hasPermission(c.effectivePermissions, "editCosts");

  if (input.mode !== "merge" && input.mode !== "replace") {
    throw new Error("Choose merge or replace for the rate-card import.");
  }
  if (!Array.isArray(input.rows)) {
    throw new Error("Rate-card import rows must be an array.");
  }
  const optionalText = (value: unknown, field: string) => {
    if (value === undefined || value === null) return "";
    if (typeof value !== "string") throw new Error(`${field} must be text.`);
    return value.trim();
  };
  const rows = input.rows.flatMap((row) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      throw new Error("Each rate-card import row must be an object.");
    }
    if (typeof row.name !== "string") throw new Error("Every rate-card import row must have a text item name.");
    if (!row.name.trim()) return [];
    const categoryText = optionalText(row.category, "Category");
    const category = clip(categoryText || "General", 80);
    const name = clip(row.name.trim(), 200);
    const validTypes: PricingType[] = ["piece", "sqm", "letter", "linear", "lump", "apparel"];
    const pricingType: PricingType = validTypes.includes(row.pricingType as PricingType)
      ? row.pricingType as PricingType
      : "piece";
    return [{
      category,
      name,
      description: clip(optionalText(row.description, "Description"), 600),
      sizeSpec: clip(optionalText(row.sizeSpec, "Size/specification"), 100),
      unit: clip(optionalText(row.unit, "Unit") || "pcs", 20),
      baseRateCents: Math.max(0, int(row.baseRateCents)),
      submittedFloorCostCents: Math.max(0, int(row.floorCostCents ?? 0)),
      pricingType,
    }];
  });
  if (rows.length === 0) throw new Error("The import contains no valid rate-card items.");
  const duplicateRows = duplicateRateCardImportRows(rows);
  if (duplicateRows.length > 0) {
    throw new Error(`The import contains duplicate items in rows ${duplicateRows.join(", ")}.`);
  }

  const rateCardId = must(input.rateCardId, "Rate Card ID", 80);
  const card = (await c.sql<Row>`select id from rate_cards where id = ${rateCardId} and company_id = ${c.companyId}`)[0];
  if (!card) throw new Error("Rate card not found.");

  if (input.mode === "replace") {
    if (!canEditCosts) {
      throw new Error("Cost-edit permission is required to replace rate card items.");
    }
    await c.sql`delete from rate_card_items where rate_card_id = ${rateCardId} and company_id = ${c.companyId}`;
  }

  let sortOrder = 0;
  for (const row of rows) {
    const { category, name, description, sizeSpec, unit, baseRateCents, submittedFloorCostCents, pricingType } = row;

    if (input.mode === "merge") {
      const existing = (await c.sql<Row>`select id, floor_cost_cents from rate_card_items where rate_card_id = ${rateCardId} and company_id = ${c.companyId} and lower(name) = ${name.toLowerCase()} and lower(category) = ${category.toLowerCase()}`)[0];
      if (existing) {
        const floorCostCents = canEditCosts ? submittedFloorCostCents : n(existing, "floor_cost_cents");
        await c.sql`update rate_card_items set
          description = ${description}, size_spec = ${sizeSpec}, unit = ${unit},
          base_rate_cents = ${baseRateCents}, floor_cost_cents = ${floorCostCents}, pricing_type = ${pricingType}
          where id = ${s(existing, "id")} and company_id = ${c.companyId}`;
        continue;
      }
    }

    const floorCostCents = canEditCosts ? submittedFloorCostCents : 0;
    await c.sql`insert into rate_card_items (
      id, company_id, rate_card_id, category, name, description, pricing_type, unit,
      base_rate_cents, floor_cost_cents, size_spec, setup_fee_cents, min_order_qty, tiers_json, notes, sort_order
    ) values (
      ${id()}, ${c.companyId}, ${rateCardId}, ${category}, ${name}, ${description},
      ${pricingType}, ${unit}, ${baseRateCents}, ${floorCostCents}, ${sizeSpec}, 0, 1, '[]', '', ${sortOrder}
    )`;
    sortOrder++;
  }

  await c.sql`update rate_cards set updated_at = now() where id = ${rateCardId} and company_id = ${c.companyId}`;
  await audit(c, "update", "rate_card", rateCardId, `Imported ${input.rows.length} items (${input.mode})`);
  return getRateCard(userId, rateCardId);
}

export async function createRateCardFromQuote(
  userId: string,
  input: {
    quoteId: string;
    title?: string;
    kind?: "master" | "client";
    validFrom?: string;
    validUntil?: string;
  }
) {
  const c = await contextFor(userId);
  assertPricingWrite(c.effectivePermissions);

  const res = await getQuote(userId, input.quoteId);
  if (!res || !res.quote) throw new Error("Quotation not found.");
  const quote = res.quote;

  const lines = (quote.lines || []) as DocLine[];
  if (lines.length === 0) throw new Error("Quotation has no line items to promote.");

  const clientId = quote.clientId || "";
  const kind: "master" | "client" = input.kind || (clientId ? "client" : "master");
  const division = quote.division === "signage" ? "signage" : "branding";

  const title =
    clip(input.title || `${quote.clientName || "Client"} SLA — from ${quote.projectTitle || quote.number}`, 200);

  const cardId = id();
  const validFrom = dateOrNull(clip(input.validFrom || new Date().toISOString().slice(0, 10), 10));
  // Default 1 year validity
  const defaultUntil = new Date();
  defaultUntil.setFullYear(defaultUntil.getFullYear() + 1);
  const validUntil = dateOrNull(clip(input.validUntil || defaultUntil.toISOString().slice(0, 10), 10));

  await c.sql`insert into rate_cards (
    id, company_id, title, code, kind, division, client_id, status, valid_from, valid_until, currency, vat_mode, terms, created_by
  ) values (
    ${cardId}, ${c.companyId}, ${title}, ${""}, ${kind}, ${division}, ${clientId},
    'active', ${validFrom}, ${validUntil}, 'KES', ${quote.vatMode || "exclusive"}, ${""}, ${c.userId}
  )`;
  await audit(c, "create", "rate_card", cardId, title);

  // Group lines by sectionTitle for category mapping
  let sortOrder = 0;
  for (const line of lines) {
    const category = clip(line.sectionTitle || "General", 80);
    const name = clip(line.description || "Item", 200);
    const validPricingTypes: PricingType[] = ["piece", "sqm", "letter", "linear", "lump", "apparel"];
    const pricingType: PricingType = validPricingTypes.includes(line.pricingType as PricingType)
      ? (line.pricingType as PricingType)
      : "piece";
    const unit = clip(line.unit || "pcs", 20);
    const baseRateCents = Math.max(0, int(line.unitPriceCents || 0));
    const setupFeeCents = Math.max(0, int(line.setupFeeCents || 0));
    const description = clip(line.spec || "", 600);
    const itemId = id();
    const breakdownItems = line.breakdownItems ? line.breakdownItems.map((b) => ({ ...b })) : [];

    await c.sql`insert into rate_card_items (
      id, company_id, rate_card_id, category, name, description, pricing_type, unit,
      base_rate_cents, floor_cost_cents, size_spec, setup_fee_cents, min_order_qty, tiers_json, breakdown_items_json, notes, sort_order
    ) values (
      ${itemId}, ${c.companyId}, ${cardId}, ${category}, ${name}, ${description},
      ${pricingType}, ${unit}, ${baseRateCents}, ${line.unitCostCents || 0}, ${""}, ${setupFeeCents}, ${1},
      ${JSON.stringify([])}, ${JSON.stringify(breakdownItems)}, ${""}, ${sortOrder}
    )`;
    sortOrder++;
  }

  await c.sql`update rate_cards set updated_at = now() where id = ${cardId} and company_id = ${c.companyId}`;
  await audit(c, "update", "rate_card", cardId, `Promoted ${lines.length} lines from quote ${quote.number}`);

  return getRateCard(userId, cardId);
}

export async function checkMpesa(userId: string, code: string) {
  await contextFor(userId);
  return matchMpesaReference(code);
}

export { amountInWords, matchMpesaReference };

