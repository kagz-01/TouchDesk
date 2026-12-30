import type { CalcLine, CalcResult, DiscountKind, PricingType, VatCategory, VatMode } from "./calc.ts";
import type { WorkspaceConfig } from "./workspace-config.ts";
export type { WorkspaceConfig } from "./workspace-config.ts";

export type Role = "boss" | "admin" | "sales" | "operations" | "finance" | "viewer";
export type CustomRole = {
  id: string;
  companyId: string;
  name: string;
  slug: string;
  isSystem: boolean;
  active: boolean;
  permissions: Record<string, boolean>;
};
export type Division = "branding" | "signage";
export type ClientFlag = "active" | "slow" | "hold";
export type CompanyJobStage = {
  key: (typeof JOB_STAGES)[number];
  label: string;
};

export type Company = {
  id: string;
  legalName: string;
  tradingName: string;
  slogan: string;
  poBox: string;
  city: string;
  country: string;
  phones: string;
  email: string;
  website: string;
  kraPin: string;
  vatNumber: string;
  vatRateBps: number;
  currencyCode: string;
  currencySymbol: string;
  bankName: string;
  bankBranch: string;
  bankPoBox: string;
  bankAccountName: string;
  bankAccountNumber: string;
  bankCode: string;
  mpesaPaybill: string;
  mpesaAccount: string;
  mpesaBusinessName: string;
  mpesaContact: string;
  defaultTerms: string;
  defaultValidityDays: number;
  defaultDepositPercent: number;
  sessionIdleMinutes: number;
  adminApprovalLimitCents: number;
  quotePrefixBranding: string;
  quotePrefixSignage: string;
  divisionBrandingLabel: string;
  divisionSignageLabel: string;
  jobStages?: CompanyJobStage[];
  jobPrefix: string;
  jcPrefix: string;
  dnPrefix: string;
  invPrefix: string;
  rctPrefix: string;
  cnPrefix: string;
  poPrefix: string;
  publicRequestToken: string;
  etimsMode: "mock" | "off" | "live";
  logoCompany: string;
  logoBranding: string;
  logoSignage: string;
};

export type Workspace = {
  role: Role;
  userName: string;
  email: string;
  company: Company;
  memberships: { companyId: string; companyName: string; role: Role }[];
  activeCompanyId: string;
  effectivePermissions: Record<string, boolean>;
  customRoles: CustomRole[];
  workspaceConfig: WorkspaceConfig;
  hasPublishedCustomForms: boolean;
};

export type Contact = {
  id: string;
  clientId: string;
  name: string;
  jobTitle: string;
  phone: string;
  whatsapp: string;
  email: string;
  primaryQuotes: boolean;
  primaryInvoices: boolean;
};

export type Site = {
  id: string;
  clientId: string;
  name: string;
  address: string;
  contactName: string;
  phone: string;
};

export type Client = {
  id: string;
  name: string;
  tradingName: string;
  kraPin: string;
  vatStatus: string;
  clientType: string;
  physicalAddress: string;
  postalAddress: string;
  town: string;
  industry: string;
  notes: string;
  paymentTermsDays: number;
  creditLimitCents: number | null;
  whtEnabled: boolean;
  whtRateBps: number;
  whtVatEnabled: boolean;
  whtVatRateBps: number;
  flag: ClientFlag;
  outstandingCents?: number;
  primaryContactName?: string;
  primaryPhone?: string;
  primaryEmail?: string;
  contacts?: Contact[];
  sites?: Site[];
  logoUrl?: string;
};

export type PriceBreak = {
  minQtyMilli: number;
  maxQtyMilli: number | null;
  unitPriceCents: number;
};

export type CatalogItem = {
  id: string;
  division: Division;
  name: string;
  description: string;
  category: string;
  pricingType: PricingType;
  unit: string;
  defaultPriceCents: number;
  defaultCostCents: number;
  vatCategory: VatCategory;
  setupFeeCents: number;
  priceBreaks: PriceBreak[];
  active: boolean;
  /** Raw material / component breakdown (BOM) */
  breakdownItems?: { id: string; name: string; qty: number; unit: string; unitPriceCents: number }[];
};

export type DocLine = CalcLine & {
  description: string;
  spec: string;
  unit: string;
  siteId: string;
  siteName: string;
  apparel: { size: string; color: string; qtyMilli: number }[];
  /** Optional section header this line belongs to — e.g. "1. BRANDED TENT CARD" */
  sectionTitle?: string;
  /** Raw material / component breakdown (BOM). Each item contributes to the line unit price. */
  breakdownItems?: { id: string; name: string; qty: number; unit: string; unitPriceCents: number }[];
};

export type Quotation = {
  id: string;
  rootId: string;
  number: string;
  revision: number;
  division: Division;
  clientId: string;
  contactId: string;
  projectTitle: string;
  clientRef: string;
  status: string;
  vatMode: VatMode;
  discountKind: DiscountKind;
  discountValue: number;
  selectedOptions: string[];
  validityUntil: string;
  terms: string;
  internalNotes: string;
  costNotes: string;
  preparedBy: string;
  createdBy: string;
  submittedBy: string;
  approvedBy: string;
  approvedByName: string;
  approvedAt: string;
  acceptedBy: string;
  acceptedAt: string;
  acceptedLpo: string;
  acceptedNotes: string;
  acceptedSignature?: string;
  acceptedStampData?: string;
  lines: DocLine[];
  totals: CalcResult;
  isTemplate: boolean;
  templateName: string;
  tender: boolean;
  /** Controls what the client sees on PDFs: "detailed" shows component breakdown rows, "summary" shows only deliverable totals. Boss/admin sets this. */
  breakdownDisplayMode?: "detailed" | "summary";
  showUnitPrice?: boolean;
  showLineTotal?: boolean;
  clientName?: string;
  clientLogoUrl?: string;
  showClientLogo?: boolean;
  updatedAt?: string;
};

export type QuoteTraceability = {
  jobs: { id: string; number: string; title: string; stage: string }[];
  deliveries: { id: string; number: string; status: string; docDate: string; jobNumber: string }[];
  invoices: { id: string; number: string; status: string; dueDate: string }[];
  payments: {
    id: string;
    receiptId: string;
    receiptNumber: string;
    invoiceId: string;
    invoiceNumber: string;
    amountCents: number;
    method: string;
    paidOn: string;
    verificationStatus: "recorded" | "verified";
  }[];
};

export type Job = {
  id: string;
  number: string;
  quoteId: string;
  clientId: string;
  division: Division;
  title: string;
  lpoNumber: string;
  stage: string;
  deadline: string;
  priority: string;
  assignee: string;
  notes: string;
  artworkApproved: boolean;
  artworkApprovedAt: string;
  measurements: string;
  /** Custom agreed payment date — set when the job is a tender/credit job. */
  paymentDueDate?: string;
  /** True when the job is a government/corporate tender paid after delivery. */
  isTender: boolean;
  clientName?: string;
  clientLogoUrl?: string;
  quoteNumber?: string;
};

export type JobReadinessApplicability = "undecided" | "required" | "not_required";
export type JobReadinessProgress = "pending" | "missing" | "received";

export type JobReadinessItem = {
  id: string;
  jobId: string;
  label: string;
  applicability: JobReadinessApplicability;
  progress: JobReadinessProgress;
  notes: string;
  applicabilityUpdatedByName: string;
  progressUpdatedByName: string;
  applicabilityUpdatedAt: string;
  progressUpdatedAt: string;
};

export type JobQualityOutcome = "pending" | "pass" | "fail" | "exception";

export type JobQualityCheck = {
  id: string;
  jobId: string;
  checkPoint: string;
  outcome: JobQualityOutcome;
  notes: string;
  recordedByName: string;
  recordedAt: string;
  updatedAt: string;
};

export type JobArtworkDecision = "pending" | "approved" | "changes_requested" | "rejected";

export type JobArtworkRevision = {
  id: string;
  jobId: string;
  revision: string;
  fileId: string;
  fileName: string;
  externalUrl: string;
  decision: JobArtworkDecision;
  decisionNote: string;
  isCurrent: boolean;
  submittedByName: string;
  decidedByName: string;
  submittedAt: string;
  decidedAt: string;
};

export type DeliveryLine = {
  id: string;
  sourceLineId: string;
  description: string;
  qtyMilli: number;
  orderedMilli: number;
  sectionTitle?: string;
};

export type DeliveryNote = {
  id: string;
  number: string;
  jobId: string;
  sourceQuoteId?: string;
  sourceQuoteNumber?: string;
  clientId: string;
  division: Division;
  status: string;
  docDate: string;
  lpoNumber: string;
  invoiceNumber: string;
  recipientName: string;
  deliveryAddress: string;
  driverName?: string;
  driverPhone?: string;
  vehicleReg?: string;
  dispatchedAt?: string;
  lines: DeliveryLine[];
  signatureData: string;
  signedName: string;
  signedAt: string;
  receiverTitle: string;
  stampData: string;
  goodsCondition: string;
  preparedBy?: string;
  approvedByName?: string;
  clientName?: string;
  clientLogoUrl?: string;
};

export type JobCardLine = {
  id: string;
  description: string;
  qty: number;
  unitPriceCents: number;
  totalCents: number;
  sectionTitle?: string;
  siteName?: string;
  apparelBreakdown?: { size: string; color: string; qtyMilli: number }[];
  breakdownItems?: { id: string; name: string; qty: number; unit: string; unitPriceCents: number }[];
};

export type JobCard = {
  id: string;
  companyId: string;
  number: string;
  jobId: string;
  quoteId: string;
  clientId: string;
  division: Division;
  status: string;
  docDate: string;
  dateWorkReady: string;
  repairsWorks: string;
  siteMeasurements: string;
  companyRep: string;
  companyRepDate: string;
  pricingMode: "with_prices" | "technical_no_prices";
  showUnitPrice?: boolean;
  showLineTotal?: boolean;
  lines: JobCardLine[];
  subtotalCents: number;
  vatCents: number;
  grandCents: number;
  clientComments: string;
  clientName: string;
  clientDesignation: string;
  clientSignature: string;
  clientSignedAt: string;
  internalNotes: string;
  preparedBy?: string;
  approvedByName?: string;
  /** Client's company stamp image — uploaded during signing (data URL). */
  stampData: string;
  artworkRevisionId: string;
  artworkRevision: string;
  artworkFileName: string;
  artworkExternalUrl: string;
  artworkDecision: JobArtworkDecision | "";
  artworkIsCurrent: boolean;
  internalArtworkVisible: boolean;
  createdAt: string;
  clientTitle?: string;
  clientPhone?: string;
  clientTown?: string;
  jobNumber?: string;
  quoteNumber?: string;
  clientLogoUrl?: string;
};

export type Invoice = {
  id: string;
  number: string;
  kind: string;
  status: string;
  division: Division;
  clientId: string;
  contactId: string;
  quoteId: string;
  jobId: string;
  projectTitle: string;
  lpoNumber: string;
  deliveryNoteNumber: string;
  docDate: string;
  dueDate: string;
  vatMode: VatMode;
  discountKind: DiscountKind;
  discountValue: number;
  lines: DocLine[];
  totals: CalcResult;
  terms: string;
  etimsControl: string;
  etimsQr: string;
  etimsProvider: string;
  voidReason: string;
  breakdownDisplayMode?: "detailed" | "summary";
  showUnitPrice?: boolean;
  showLineTotal?: boolean;
  preparedBy?: string;
  approvedByName?: string;
  clientName?: string;
  clientLogoUrl?: string;
  quoteNumber?: string;
  paidCents?: number;
  creditedCents?: number;
  balanceCents?: number;
};

export type Receipt = {
  id: string;
  number: string;
  paymentId: string;
  clientId: string;
  invoiceId: string;
  amountCents: number;
  status: string;
  method?: string;
  reference?: string;
  paidOn?: string;
  clientName?: string;
  invoiceNumber?: string;
  snapshot: CalcResult | null;
  verificationStatus: "recorded" | "verified";
  verificationReference: string;
  verifiedAt: string;
};

export type RequestRow = {
  id: string;
  source: string;
  requestType: string;
  contactName: string;
  companyName: string;
  phone: string;
  email: string;
  product: string;
  quantity: string;
  deadline: string;
  message: string;
  division: Division;
  status: string;
  quoteId: string;
  createdAt: string;
  createdByName?: string;
};

export type Supplier = {
  id: string;
  name: string;
  phone: string;
  email: string;
  category?: string;
  kraPin?: string;
  address?: string;
  materials?: string[];
  notes: string;
  active: boolean;
};

export type Purchase = {
  id: string;
  number: string;
  supplierId: string;
  jobId: string;
  description: string;
  amountCents: number;
  status: string;
  supplierName?: string;
};

export type Expense = {
  id: string;
  jobId: string;
  category: string;
  description: string;
  amountCents: number;
  spentOn: string;
};

export type OperationalFormKind =
  | "purchase_requisition"
  | "purchase_order"
  | "goods_received"
  | "material_requisition"
  | "variation_order"
  | "work_service_request";

export const OPERATIONAL_FORM_KINDS: readonly OperationalFormKind[] = [
  "purchase_requisition",
  "purchase_order",
  "goods_received",
  "material_requisition",
  "variation_order",
  "work_service_request",
];

export type OperationalFormStatus =
  | "draft"
  | "submitted"
  | "approved"
  | "rejected"
  | "cancelled";

export type OperationalFormLine = {
  id: string;
  description: string;
  quantity: number;
  unit: string;
  amountCents: number;
  notes: string;
};

export type OperationalForm = {
  id: string;
  companyId: string;
  kind: OperationalFormKind;
  number: string;
  title: string;
  status: OperationalFormStatus;
  priority: "low" | "normal" | "high" | "urgent";
  department: string;
  requesterName: string;
  requestedFor: string;
  dueDate: string;
  supplierId?: string;
  supplierName?: string;
  jobId?: string;
  jobNumber?: string;
  quoteId?: string;
  invoiceId?: string;
  payload: {
    division: Division;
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
    lines: OperationalFormLine[];
    custom: Record<string, string>;
  };
  preparedBy: string;
  submittedBy: string;
  submittedAt: string;
  approvedBy: string;
  approvedByName: string;
  approvedAt: string;
  rejectedReason: string;
  cancelledReason: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export type ComplianceDoc = {
  id: string;
  name: string;
  reference: string;
  expiresOn: string;
  notes: string;
};

export type FileMeta = {
  id: string;
  entity: string;
  entityId: string;
  label: string;
  filename: string;
  mime: string;
  createdAt: string;
};

export const CLIENT_TYPES = [
  "Government / County",
  "Corporate",
  "Retail chain",
  "NGO",
  "School / Institution",
  "Individual",
] as const;

export const JOB_STAGES = [
  "Approved",
  "Artwork",
  "Production / Sourcing",
  "Ready",
  "Delivery / Installation",
  "Completed",
  "On Hold",
  "Cancelled",
] as const;

export const QUOTE_STATUSES = [
  "draft",
  "sent",
  "viewed",
  "approved",
  "rejected",
  "expired",
  "revised",
] as const;

export type StatementLedgerEntry = {
  date: string;
  type: "invoice" | "payment" | "credit_note";
  reference: string;
  description: string;
  debitCents: number;
  creditCents: number;
  runningBalanceCents: number;
};

export type StatementSummary = {
  totalInvoicedCents: number;
  totalPaidCents: number;
  totalCreditedCents: number;
  closingBalanceCents: number;
};

export type RateCardTier = {
  minQty: number;
  maxQty: number | null;
  rateCents: number;
};

export type RateCardItem = {
  id: string;
  rateCardId: string;
  category: string;
  name: string;
  description: string;
  pricingType: PricingType;
  unit: string;
  baseRateCents: number;
  floorCostCents?: number;      // internal COGS / production cost (boss/admin only)
  sizeSpec?: string;            // e.g. "1220mm x 600mm" or "Per SqM"
  setupFeeCents: number;
  minOrderQty: number;
  leadTimeDays?: number;
  tiers: RateCardTier[];
  notes: string;
  sortOrder: number;
  breakdownItems?: { id: string; name: string; qty: number; unit: string; unitPriceCents: number }[];
};

export type RateCard = {
  id: string;
  companyId: string;
  code?: string;
  title: string;
  kind: "master" | "client" | "client_contract";
  division: Division | "all";
  clientId: string;
  clientName?: string;
  status: "draft" | "active" | "archived";
  validFrom?: string;
  validUntil?: string;
  currency: string;
  vatMode: VatMode;
  description?: string;
  terms: string;
  version?: number;
  itemsCount?: number;
  categories?: string[];
  items?: RateCardItem[];
  acceptedBy?: string;
  acceptedDesignation?: string;
  acceptedAt?: string;
  acceptedSignature?: string;
  acceptedStampData?: string;
  createdAt: string;
  updatedAt: string;
};

export type AlarmSeverity = "critical" | "warning" | "info";
export type AlarmCategory = "invoice" | "job" | "quote" | "compliance" | "delivery" | "job_card" | "purchase";

export type AlarmItem = {
  id: string;
  severity: AlarmSeverity;
  category: AlarmCategory;
  division?: Division;
  title: string;
  detail: string;
  href: string;
  amountCents?: number;
  daysOverdue?: number;
};


