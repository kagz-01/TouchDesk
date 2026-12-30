import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Activity,
  AlertTriangle,
  Bell,
  Briefcase,
  Building,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  Grid,
  Image as ImageIcon,
  KeyRound,
  List,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Printer,
  Receipt,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  Users,
  Wrench,
  Copy,
  Wallet,
  X,
} from "lucide-react";
import { PageTitle, setGlobalAlarmCount } from "./shell";
import { OperationsGuide } from "./operations-guide";
import { QuoteEditor } from "./quote-editor";
import { AttachmentsPanel } from "./attachments-panel";
import { ClientImportPanel } from "./client-import-panel";
import { CatalogImportPanel } from "./catalog-import-panel";
import { OpenQuoteImportPanel } from "./open-quote-import-panel";
import { OpenJobImportPanel } from "./open-job-import-panel";
import { NotificationSettings } from "./notification-settings";
import { WorkspaceBuilder } from "./workspace-builder";
import {
  filterDashboardMetrics,
  filterDashboardCards,
  filterDashboardAlarms,
  filterDashboardNewRequests,
} from "@/lib/touchline/dashboard-metrics";
import {
  DASHBOARD_CARDS,
  DASHBOARD_METRICS,
  WORKSPACE_MODULES,
  workspaceNavigation,
} from "@/lib/touchline/workspace-config";
import {
  hideUnavailableCustomFormNavigation,
  visibleNavigationGroups,
} from "@/lib/touchline/navigation";
import { DeliveryPaper, InvoicePaper, JobCardPaper, QuotePaper, RateCardPaper, ReceiptPaper, StatementPaper, type DocumentPrintOptions } from "./paper";
import { CopyLinkButton, SendDialog } from "./send-dialog";
import { DEFAULT_DOC_PRINT_OPTIONS, DocumentActionsBar, GenerateDropdown, PrintButton, PrintOptionsDropdown, SaveDropdown, touchlineWhatsAppUrl, triggerSavePdf } from "./print-dialog";
import { DocumentSignoffFields } from "./document-signoff-fields";
import { downloadDocumentDocx, downloadQuotationDocx } from "@/lib/touchline/docx-export";
import { serializeCsv } from "@/lib/csv-export";
import { PublicDocError } from "./error-pages";
import { ConfirmDeleteDialog } from "./confirm-delete";
import { SignatureCanvas } from "./signature-canvas";
import { Button, BottomSheet, Empty, Field, Money, Panel, Pill, Select, Spinner, StampUploadField, StickyDetailBar, TextArea, TextInput, run, statusTone, useViewMode, ViewToggle } from "./ui";
import { useFormDraft } from "@/lib/use-form-draft";
import { divisionDisplayName } from "@/lib/touchline/division-labels";
import {
  addExpense,
  archiveJobReadinessItem,
  addTeammate,
  checkMpesa,
  clientStatement,
  convertRequest,
  createFieldLead,
  createCreditNote,
  createDelivery,
  createDeliveryFromQuote,
  createDirectDelivery,
  createDirectJob,
  createDirectJobCard,
  createInvoice,
  createJobCardFromJob,
  createJobArtworkRevision,
  createJobQualityCheck,
  createJobReadinessItem,
  decideJobArtworkRevision,
  updateJobQualityCheck,
  createQuoteFromJobCard,
  createQuoteFromRateCard,
  createShareLink,
  dashboard,
  deleteCatalogItem,
  deleteClient,
  deleteCompliance,
  deleteDraftDelivery,
  deleteDraftInvoice,
  deleteDraftJobCard,
  deleteFile,
  deleteQuote,
  deleteRateCard,
  deleteRateCardItem,
  deleteSupplier,
  duplicateQuote,
  duplicateRateCard,
  exportCompanyData,
  getFile,
  getClient,
  getClientActiveRateCard,
  getDelivery,
  getInvoice,
  getJob,
  getJobCard,
  getQuote,
  getRateCard,
  getReceipt,
  getWorkspace,
  issueInvoice,
  listAudit,
  listCatalog,
  listCatalogThumbnails,
  listClients,
  listClientUnpaidInvoices,
  listCompliance,
  listDeliveries,
  listFiles,
  listInvoices,
  listJobCards,
  listJobs,
  listPayments,
  listQuotes,
  listRateCards,
  listRequests,
  listSuppliers,
  listTeam,
  markPurchaseReceived,
  removeTeammate,
  listCompanyRoles,
  saveCompanyRole,
  deleteCompanyRole,
  loadPublic,
  publicAcceptQuote,
  publicAcceptRateCard,
  publicSignDelivery,
  publicSignJobCard,
  recordDirectPayment,
  recordPayment,
  report,
  saveCatalogItem,
  saveClient,
  saveCompany,
  saveCompliance,
  saveContact,
  saveDelivery,
  saveInvoice,
  saveJobCard,
  savePurchase,
  importRateCardItems,
  saveRateCard,
  saveRateCardItem,
  saveSite,
  saveSupplier,
  setRequestStatus,
  signDelivery,
  signJobCard,
  updateDeliveryDispatch,
  updateJob,
  updateJobReadinessItem,
  uploadFile,
  voidReceipt,
  verifyPayment,
} from "@/lib/touchline/api";
import { addDays, dimensionToMm, formatCurrency, formatKes, parseKes, todayNairobi, type DimUnit } from "@/lib/touchline/money";
import type { Workspace, Invoice, Quotation, RateCard, RateCardItem, StatementLedgerEntry, StatementSummary, AlarmItem } from "@/lib/touchline/types";
import { CLIENT_TYPES } from "@/lib/touchline/types";
import { parseJobReadinessApplicability, parseJobReadinessProgress } from "@/lib/touchline/job-readiness";
import { parseJobArtworkDecision } from "@/lib/touchline/job-artwork";
import { parseJobQualityOutcome } from "@/lib/touchline/job-quality";
import { parseDeliveryStatus } from "@/lib/touchline/delivery-status";
import {
  DEFAULT_JOB_STAGE_CONFIG,
  jobStageLabel,
} from "@/lib/touchline/job-stages";
import { hasPermission } from "@/lib/touchline/permissions";
import type { PricingType } from "@/lib/touchline/calc";
import { parseRateFile, type ParsedRateRow } from "@/lib/touchline/import-parser";
import { reviewRateCardImport } from "@/lib/touchline/rate-card-import-review";
import { CompanySetupCard } from "./company-setup-card";

const TEAM_ROLE_LABELS = {
  boss: "Boss",
  admin: "Admin",
  sales: "Sales",
  operations: "Operations",
  finance: "Finance",
  viewer: "Viewer",
} as const;

const RATE_CARD_PRICING_TYPES: { value: PricingType; label: string; icon: string; hint: string }[] = [
  { value: "piece", label: "Per Piece / Set", icon: "📦", hint: "Quantity × unit price" },
  { value: "sqm", label: "Per m² (Area)", icon: "📐", hint: "Width × Height × Qty × unit price" },
  { value: "letter", label: "Per Letter / Character", icon: "🔤", hint: "Letter count × Qty × unit price" },
  { value: "linear", label: "Per Metre (Linear)", icon: "📏", hint: "Length × Qty × unit price" },
  { value: "lump", label: "Lump Sum", icon: "💰", hint: "Fixed total amount" },
  { value: "apparel", label: "Apparel / Uniforms", icon: "👕", hint: "Qty × unit price (sizes tracked separately)" },
];

const JOB_READINESS_SUGGESTIONS = [
  "LPO / purchase order",
  "Deposit / advance",
  "Artwork / proof approval",
  "Site measurements / access",
  "Materials / sourcing",
];

function useWs() {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const refresh = () => {
      getWorkspace()
        .then((next) => {
          if (active) {
            setWs(next);
            setError("");
          }
        })
        .catch((err: unknown) => {
          if (active) setError(err instanceof Error ? err.message : "Could not refresh Touchline");
        });
    };
    refresh();
    window.addEventListener("touchdesk:workspace-config-updated", refresh);
    return () => {
      active = false;
      window.removeEventListener("touchdesk:workspace-config-updated", refresh);
    };
  }, []);
  return { ws, error };
}

function Wait({ error, text }: { error?: string; text: string }) {
  if (error) return <p className="text-sm text-danger">{error}</p>;
  return <p className="text-sm text-muted">{text}</p>;
}

function Table({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto rounded-2xl border border-line bg-card"><table className="w-full min-w-[640px] text-left text-sm">{children}</table></div>;
}

function Th({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <th className={`px-3 py-2 font-display text-xs uppercase tracking-wide text-muted ${className}`}>{children}</th>;
}

function Td({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <td className={`border-t border-line px-3 py-3 align-middle ${className}`}>{children}</td>;
}

// ─── Dashboard skeleton loader ───────────────────────────────────────────────
function DashboardSkeleton() {
  return (
    <div className="grid gap-6 animate-pulse">
      {/* title bar */}
      <div className="h-10 w-64 rounded-xl bg-line/60" />
      {/* filter row */}
      <div className="h-14 rounded-2xl bg-line/40" />
      {/* stat cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-24 rounded-2xl bg-line/40" />
        ))}
      </div>
      {/* three-col panels */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-64 rounded-2xl bg-line/40" />
        ))}
      </div>
    </div>
  );
}

// ─── Win-Rate Arc Gauge (SVG) ─────────────────────────────────────────────────
function WinRateGauge({ pct }: { pct: number }) {
  const r = 22;
  const circ = Math.PI * r; // half-circle arc length
  const dash = Math.min(pct / 100, 1) * circ;
  const color =
    pct >= 60 ? "#16a34a" : pct >= 35 ? "#c4962c" : "#e11d48";
  return (
    <svg viewBox="0 0 60 36" className="h-10 w-20" aria-hidden>
      {/* track */}
      <path
        d="M5,30 A25,25,0,0,1,55,30"
        fill="none"
        stroke="currentColor"
        strokeWidth={5}
        className="text-line"
      />
      {/* progress */}
      <path
        d="M5,30 A25,25,0,0,1,55,30"
        fill="none"
        stroke={color}
        strokeWidth={5}
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
      />
      <text x="30" y="30" textAnchor="middle" fontSize="10" fontWeight="700" fill={color}>
        {pct}%
      </text>
    </svg>
  );
}

// ─── Keyboard shortcut hook ───────────────────────────────────────────────────
function useKeyboardShortcut(key: string, metaOrCtrl: boolean, cb: () => void) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (metaOrCtrl && !(e.metaKey || e.ctrlKey)) return;
      if (e.key.toLowerCase() === key.toLowerCase()) {
        // ignore if inside an input / textarea
        if (["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement).tagName)) return;
        e.preventDefault();
        cb();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [key, metaOrCtrl, cb]);
}

// ─── Debounced value ──────────────────────────────────────────────────────────
function useDebounce<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

// ─── Operations Attention Strip (Urgent Blockers Only) ────────────────────────
function OperationsAlarmCenter({
  alarms,
  dismissedIds,
  onDismiss,
  onRestore,
  currencyCode = "KES",
  currencySymbol = "",
}: {
  alarms: AlarmItem[];
  dismissedIds: Set<string>;
  onDismiss: (id: string) => void;
  onRestore: () => void;
  currencyCode?: string;
  currencySymbol?: string;
}) {
  const [filter, setFilter] = useState<"urgent" | "critical" | "warning">("urgent");

  // Only surface actionable blockers (critical / warning) in the attention strip;
  // positive sign-offs live in the Recent Sign-offs feed below.
  const actionableAlarms = useMemo(() => {
    return alarms.filter((a) => a.severity !== "info" && !dismissedIds.has(a.id));
  }, [alarms, dismissedIds]);

  const filtered = useMemo(() => {
    if (filter === "urgent") return actionableAlarms;
    return actionableAlarms.filter((a) => a.severity === filter);
  }, [actionableAlarms, filter]);

  const criticalCount = useMemo(() => actionableAlarms.filter((a) => a.severity === "critical").length, [actionableAlarms]);
  const warningCount = useMemo(() => actionableAlarms.filter((a) => a.severity === "warning").length, [actionableAlarms]);

  if (actionableAlarms.length === 0) {
    return (
      <div
        role="region"
        aria-label="Operational status"
        className="flex items-center justify-between gap-3 rounded-xl border border-line/70 bg-card/60 px-4 py-2.5 text-xs text-muted"
      >
        <div className="flex items-center gap-2">
          <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>All operational pipelines clear — no overdue blockers.</span>
        </div>
        {dismissedIds.size > 0 && (
          <button
            type="button"
            onClick={onRestore}
            className="text-[11px] font-medium text-muted underline hover:text-ink transition cursor-pointer"
          >
            Restore dismissed ({dismissedIds.size})
          </button>
        )}
      </div>
    );
  }

  return (
    <section
      role="region"
      aria-label="Needs attention"
      className="rounded-2xl border border-line bg-card shadow-2xs overflow-hidden"
    >
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className={`size-2 rounded-full ${criticalCount > 0 ? "bg-rose-500" : "bg-amber-500"}`} />
          <h2 className="font-display text-xs font-bold uppercase tracking-wider text-ink">
            Needs Attention
          </h2>
          <span className="rounded-full bg-line/60 px-2 py-0.5 text-[10px] font-bold text-ink tabular-nums">
            {actionableAlarms.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {[
            { key: "urgent", label: `All (${actionableAlarms.length})` },
            { key: "critical", label: `Critical (${criticalCount})`, hidden: criticalCount === 0 },
            { key: "warning", label: `Due Soon (${warningCount})`, hidden: warningCount === 0 },
          ]
            .filter((t) => !t.hidden)
            .map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key as "urgent" | "critical" | "warning")}
                className={[
                  "rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                  filter === tab.key
                    ? "bg-action text-on-action"
                    : "text-muted hover:text-ink hover:bg-background",
                ].join(" ")}
              >
                {tab.label}
              </button>
            ))}

          {dismissedIds.size > 0 && (
            <button
              type="button"
              onClick={onRestore}
              className="text-[11px] text-muted underline hover:text-ink ml-1 cursor-pointer"
            >
              Restore ({dismissedIds.size})
            </button>
          )}
        </div>
      </div>

      {/* Scannable Hairline-Divided Rows */}
      <div className="divide-y divide-line/60">
        {filtered.map((item) => {
          const Icon =
            item.category === "invoice"
              ? CreditCard
              : item.category === "job"
                ? Briefcase
                : item.category === "quote"
                  ? FileText
                  : item.category === "compliance"
                    ? Shield
                    : item.category === "delivery"
                      ? Truck
                      : Wrench;
          const isCritical = item.severity === "critical";

          return (
            <div
              key={item.id}
              className={[
                "group flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 px-4 py-2.5 border-l-2 transition-colors hover:bg-paper/40",
                isCritical ? "border-l-rose-500" : "border-l-amber-500",
              ].join(" ")}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <Icon className={`size-4 shrink-0 ${isCritical ? "text-rose-500" : "text-amber-500"}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-ink truncate">{item.title}</span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                      {item.category.replace("_", " ")}
                    </span>
                  </div>
                  <p className="text-xs text-muted truncate">{item.detail}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0 ml-auto">
                {item.amountCents !== undefined && item.amountCents > 0 && (
                  <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                    <Money cents={item.amountCents} currencyCode={currencyCode} currencySymbol={currencySymbol} />
                  </span>
                )}
                <a
                  href={item.href}
                  className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-semibold text-ink hover:border-gold hover:text-gold transition-colors"
                >
                  Resolve <ChevronRight className="size-3" />
                </a>
                <button
                  type="button"
                  onClick={() => onDismiss(item.id)}
                  className="size-6 rounded-md text-muted hover:text-ink hover:bg-line/40 flex items-center justify-center transition cursor-pointer"
                  title="Dismiss for this session"
                  aria-label="Dismiss"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { ws } = useWs();
  const permissions = ws?.effectivePermissions ?? ws?.role;
  const canViewFinancials = hasPermission(ws?.effectivePermissions ?? ws?.role, "viewFinancials");
  const canViewRequests = hasPermission(permissions, "viewRequests");
  const canViewOperations = hasPermission(permissions, "viewOperations");
  const canViewCommercialPricing = hasPermission(permissions, "viewCommercialPricing");
  const canViewCustomForms = hasPermission(permissions, "viewForms");
  const canWriteQuote =
    hasPermission(permissions, "write") && hasPermission(permissions, "viewCommercialPricing");
  const [data, setData] = useState<Awaited<ReturnType<typeof dashboard>> | null>(null);
  const [error, setError] = useState("");
  const [divisionFilter, setDivisionFilter] = useState<"all" | "branding" | "signage">("all");
  const [searchRaw, setSearchRaw] = useState("");
  const search = useDebounce(searchRaw, 300);
  const searchRef = useRef<HTMLInputElement>(null);

  const [dismissedAlarms, setDismissedAlarms] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(sessionStorage.getItem("tl-dismissed-alarms") || "[]"));
    } catch {
      return new Set();
    }
  });

  const handleDismissAlarm = useCallback((id: string) => {
    setDismissedAlarms((prev) => {
      const next = new Set(prev);
      next.add(id);
      try {
        sessionStorage.setItem("tl-dismissed-alarms", JSON.stringify([...next]));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleRestoreAlarms = useCallback(() => {
    setDismissedAlarms(new Set());
    try {
      sessionStorage.removeItem("tl-dismissed-alarms");
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    dashboard().then(setData).catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load the desk"));
  }, []);

  useEffect(() => {
    if (!data) return;
    const allAlarms: AlarmItem[] = (data as any).alarms || [];
    const activeUrgent = allAlarms.filter((a) => a.severity !== "info" && !dismissedAlarms.has(a.id)).length;
    setGlobalAlarmCount(activeUrgent);
  }, [data, dismissedAlarms]);

  // ⌘/Ctrl+N → New Quotation
  useKeyboardShortcut("n", true, useCallback(() => {
    if (canWriteQuote) void navigate({ to: "/quotes/new" });
  }, [navigate, canWriteQuote]));
  // "/" → Focus search
  useKeyboardShortcut("/", false, useCallback(() => { searchRef.current?.focus(); }, []));

  if (!data && !error) return <DashboardSkeleton />;
  if (!data) return <Wait error={error} text="Opening TouchDesk operations hub…" />;

  const selectedStats = divisionFilter === "all" ? data : data.divisionStats[divisionFilter];
  const winRate = Math.round(selectedStats.winRateBps / 100);
  const recentQuotes =
    divisionFilter === "all" ? data.recentQuotes : data.recentQuotesByDivision[divisionFilter];
  const recentJobs =
    divisionFilter === "all" ? data.recentJobs : data.recentJobsByDivision[divisionFilter];
  const pendingInvoices =
    divisionFilter === "all" ? data.pendingInvoices : data.pendingInvoicesByDivision[divisionFilter];
  const filteredAlarms = filterDashboardAlarms(data.alarms, divisionFilter);
  const signedDeliveries = data.recentSignedDeliveries.filter(
    (delivery) => divisionFilter === "all" || delivery.division === divisionFilter,
  );
  const signedJobCards = data.recentSignedJobCards.filter(
    (jobCard) => divisionFilter === "all" || jobCard.division === divisionFilter,
  );

  // Filter the selected division's recent queues by the search query.
  const filteredQuotes = recentQuotes.filter((q) => {
    if (search.trim()) {
      const qLower = search.toLowerCase();
      const match =
        q.number.toLowerCase().includes(qLower) ||
        (q.clientName || "").toLowerCase().includes(qLower) ||
        (q.projectTitle || "").toLowerCase().includes(qLower);
      if (!match) return false;
    }
    return true;
  });

  const filteredJobs = recentJobs.filter((j) => {
    if (search.trim()) {
      const qLower = search.toLowerCase();
      const match =
        j.number.toLowerCase().includes(qLower) ||
        (j.clientName || "").toLowerCase().includes(qLower) ||
        (j.title || "").toLowerCase().includes(qLower);
      if (!match) return false;
    }
    return true;
  });

  const filteredInvoices = pendingInvoices.filter((inv) => {
    if (search.trim()) {
      const qLower = search.toLowerCase();
      const match =
        inv.number.toLowerCase().includes(qLower) ||
        (inv.clientName || "").toLowerCase().includes(qLower);
      if (!match) return false;
    }
    return true;
  });
  const filteredNewRequests = filterDashboardNewRequests(data.recentRequests, divisionFilter);
  const filteredNewRequestCount =
    divisionFilter === "all" ? data.newRequestCount : data.newRequestCountByDivision[divisionFilter];
  const configuredDashboardCardIds = ws?.workspaceConfig.dashboardCardIds ?? DASHBOARD_CARDS.map((card) => card.id);
  const visibleDashboardCardIds = filterDashboardCards(configuredDashboardCardIds, {
    financials: canViewFinancials,
    operations: canViewOperations,
    requests: canViewRequests,
    customForms: canViewCustomForms && ws?.hasPublishedCustomForms === true,
  });
  const visibleCustomMetricIds = new Set(filterDashboardMetrics(
    DASHBOARD_METRICS.map((metric) => metric.id),
    { financials: canViewFinancials, operations: canViewOperations },
  ));
  const visibleShortcutModuleHrefs = new Set(ws
    ? visibleNavigationGroups(
        hideUnavailableCustomFormNavigation(
          workspaceNavigation(ws.workspaceConfig),
          ws.hasPublishedCustomForms,
        ),
        ws.role,
        ws.effectivePermissions,
      ).flatMap((group) => group.items.map((item) => item.href))
    : []);
  const visibleCustomDashboardCards = ws?.workspaceConfig.customDashboardCards.filter(
    (card) => {
      if (!card.enabled) return false;
      if (card.kind === "metric") {
        return visibleCustomMetricIds.has(card.metricId);
      }
      const module = WORKSPACE_MODULES.find((item) => item.id === card.moduleId);
      return Boolean(module && visibleShortcutModuleHrefs.has(module.href));
    },
  ) ?? [];
  const visibleDashboardCardCount = visibleDashboardCardIds.length + visibleCustomDashboardCards.length;
  const dashboardCardColumns = visibleDashboardCardCount <= 1
    ? "xl:grid-cols-1"
    : visibleDashboardCardCount <= 3
      ? "xl:grid-cols-3"
      : "xl:grid-cols-4";
  const dashboardCardPosition = (cardId: string) => ({
    order: ws
      ? ws.workspaceConfig.dashboardCardOrder.indexOf(cardId)
      : DASHBOARD_CARDS.findIndex((card) => card.id === cardId),
  });

  return (
    <div className="grid gap-5">
      {/* Focused Header: 1 Primary CTA + 1 Utility Action (Sidebar already holds navigation) */}
      <PageTitle title="Operations Hub">
        {canViewCommercialPricing && (
          <>
            <Link to="/rate-cards" title="Rate Cards & Estimator">
              <Button variant="ghost" className="font-semibold">
                <Tag className="size-4 text-muted" /> Estimator
              </Button>
            </Link>
          </>
        )}
        {canWriteQuote && (
          <>
            <Link to="/quotes/new" title="New Quotation (⌘N)">
              <Button variant="gold" className="shadow-xs font-bold">
                <Plus className="size-4" /> New Quotation
              </Button>
            </Link>
          </>
        )}
      </PageTitle>

      {/* Unified Division Segmented Control + Quick Search */}
      <div
        role="region"
        aria-label="Division filter and search"
        className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
      >
        <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-card p-1 self-start">
          {[
            { key: "all", label: "All Divisions" },
            {
              key: "branding",
              label: `${divisionDisplayName("branding", ws?.company)} (${(data as any).brandingStats?.jobs ?? 0})`,
            },
            {
              key: "signage",
              label: `${divisionDisplayName("signage", ws?.company)} (${(data as any).signageStats?.jobs ?? 0})`,
            },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setDivisionFilter(tab.key as "all" | "branding" | "signage")}
              aria-pressed={divisionFilter === tab.key}
              className={[
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                divisionFilter === tab.key
                  ? "bg-action text-on-action shadow-2xs"
                  : "text-muted hover:text-ink",
              ].join(" ")}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-72">
          <div className="relative">
            <Search className="size-3.5 absolute left-3 top-2.5 text-muted pointer-events-none" aria-hidden />
            <input
              ref={searchRef}
              type="text"
              value={searchRaw}
              onChange={(e) => setSearchRaw(e.target.value)}
              placeholder="Search ref, job, or client… (/)"
              aria-label="Search quotations, jobs and invoices"
              className="w-full rounded-xl border border-line bg-card pl-8 pr-7 py-1.5 text-xs text-ink placeholder:text-muted/70 focus:border-gold focus:outline-none transition-colors"
            />
            {searchRaw && (
              <button
                type="button"
                onClick={() => setSearchRaw("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-2 text-xs text-muted hover:text-ink cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Company-configured cards remain subject to each member's permissions. */}
      <div role="region" aria-label="Dashboard cards" className={`grid grid-cols-1 gap-3.5 sm:grid-cols-2 ${dashboardCardColumns}`}>
        {visibleDashboardCardCount === 0 ? (
          <p className="rounded-2xl border border-dashed border-line p-4 text-sm text-muted">
            No dashboard cards are available for your role or enabled for this workspace.
          </p>
        ) : (
          <>
        {canViewFinancials && visibleDashboardCardIds.includes("collected-mtd") && (
        <Link
          style={dashboardCardPosition("collected-mtd")}
          to="/payments"
          title="Payments collected this month"
          className="group rounded-2xl border border-line bg-card p-4 transition-colors hover:border-gold/50 flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action"
        >
          <div className="flex items-center justify-between text-xs text-muted">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Collected MTD</span>
            <Wallet className="size-4 text-muted group-hover:text-ink transition-colors" />
          </div>
          <div className="mt-2.5">
            <span className="font-display text-2xl font-black text-ink tabular-nums tracking-tight">
              <Money cents={selectedStats.collectedThisMonthCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-muted">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            <span>M-Pesa &amp; Bank posted</span>
          </div>
        </Link>
        )}

        {canViewFinancials && visibleDashboardCardIds.includes("unpaid-invoices") && (
        <Link
          style={dashboardCardPosition("unpaid-invoices")}
          to="/invoices"
          title="Unpaid invoice balances"
          className="group rounded-2xl border border-line bg-card p-4 transition-colors hover:border-gold/50 flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action"
        >
          <div className="flex items-center justify-between text-xs text-muted">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Unpaid Invoices</span>
            <CreditCard className="size-4 text-muted group-hover:text-ink transition-colors" />
          </div>
          <div className="mt-2.5">
            <span className="font-display text-2xl font-black text-ink tabular-nums tracking-tight">
              <Money cents={selectedStats.owedCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs">
            {selectedStats.overdueCents > 0 ? (
              <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400 truncate tabular-nums">
                <AlertTriangle className="size-3 shrink-0" /> Overdue <Money cents={selectedStats.overdueCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-muted">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                No overdue balance
              </span>
            )}
          </div>
        </Link>
        )}

        {canViewFinancials && visibleDashboardCardIds.includes("sales-pipeline") && (
        <Link
          style={dashboardCardPosition("sales-pipeline")}
          to="/quotes"
          title="Quotations & active proposals"
          className="group rounded-2xl border border-line bg-card p-4 transition-colors hover:border-gold/50 flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action"
        >
          <div className="flex items-center justify-between text-xs text-muted">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Sales Pipeline</span>
            <FileText className="size-4 text-muted group-hover:text-ink transition-colors" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="font-display text-2xl font-black text-ink tabular-nums">{selectedStats.quotesThisMonth}</span>
            <span className="text-xs text-muted">quotes this month</span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted">
            <span className="truncate">
              {selectedStats.awaiting > 0 ? `${selectedStats.awaiting} awaiting decision` : "All proposals cleared"}
            </span>
            <div className="shrink-0">
              <WinRateGauge pct={winRate} />
            </div>
          </div>
        </Link>
        )}

        {canViewOperations && visibleDashboardCardIds.includes("production-due") && (
        <Link
          style={dashboardCardPosition("production-due")}
          to="/jobs"
          title="Jobs due this week"
          className="group rounded-2xl border border-line bg-card p-4 transition-colors hover:border-gold/50 flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action"
        >
          <div className="flex items-center justify-between text-xs text-muted">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Production Due</span>
            <Briefcase className="size-4 text-muted group-hover:text-ink transition-colors" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className={`font-display text-2xl font-black tabular-nums ${selectedStats.jobsDue > 0 ? "text-rose-600 dark:text-rose-400" : "text-ink"}`}>
              {selectedStats.jobsDue}
            </span>
            <span className="text-xs text-muted">{selectedStats.jobsDue === 1 ? "job due this week" : "jobs due this week"}</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs">
            <span className={`size-1.5 rounded-full ${selectedStats.jobsDue > 0 ? "bg-rose-500" : "bg-emerald-500"}`} />
            <span className={selectedStats.jobsDue > 0 ? "font-semibold text-rose-600 dark:text-rose-400" : "text-muted"}>
              {selectedStats.jobsDue > 0 ? "Requires schedule check" : "Schedule on track"}
            </span>
          </div>
        </Link>
        )}

        {canViewRequests && visibleDashboardCardIds.includes("requests-shortcut") && (
          <Link
            style={dashboardCardPosition("requests-shortcut")}
            to="/requests"
            className="group rounded-2xl border border-line bg-card p-4 transition-colors hover:border-gold/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action"
          >
            <div className="flex items-center justify-between text-xs text-muted">
              <span className="font-semibold uppercase tracking-wider text-[11px]">Requests</span>
              <Mail className="size-4 text-muted group-hover:text-ink transition-colors" />
            </div>
            <p className="mt-2.5 font-display text-lg font-bold text-ink">Review customer requests</p>
            <p className="mt-1 text-xs text-muted">Open the request queue and follow up with customers.</p>
          </Link>
        )}

        {canViewCustomForms && visibleDashboardCardIds.includes("custom-forms-shortcut") && (
          <Link
            style={dashboardCardPosition("custom-forms-shortcut")}
            to="/custom-forms"
            className="group rounded-2xl border border-line bg-card p-4 transition-colors hover:border-gold/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action"
          >
            <div className="flex items-center justify-between text-xs text-muted">
              <span className="font-semibold uppercase tracking-wider text-[11px]">Forms</span>
              <FileText className="size-4 text-muted group-hover:text-ink transition-colors" />
            </div>
            <p className="mt-2.5 font-display text-lg font-bold text-ink">Open published forms</p>
            <p className="mt-1 text-xs text-muted">Complete and review forms your company has made available.</p>
          </Link>
        )}
        {visibleCustomDashboardCards.map((card) => {
          if (card.kind === "metric") {
            let value: ReactNode;
            let valueClassName = "text-ink";
            switch (card.metricId) {
              case "collected-mtd":
                value = <Money cents={selectedStats.collectedThisMonthCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />;
                break;
              case "unpaid-invoices":
                value = <Money cents={selectedStats.owedCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />;
                break;
              case "sales-pipeline":
                value = selectedStats.quotesThisMonth;
                break;
              case "production-due":
                value = selectedStats.jobsDue;
                if (selectedStats.jobsDue > 0) valueClassName = "text-rose-600 dark:text-rose-400";
                break;
            }
            return (
              <article
                key={card.id}
                style={dashboardCardPosition(card.id)}
                className="flex flex-col justify-between rounded-2xl border border-line bg-card p-4"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{card.label}</p>
                <p className={`mt-2.5 font-display text-2xl font-black tabular-nums ${valueClassName}`}>{value}</p>
                <p className="mt-2 text-xs text-muted">{card.description}</p>
              </article>
            );
          }
          const module = WORKSPACE_MODULES.find((item) => item.id === card.moduleId);
          if (!module) throw new Error(`Workspace module "${card.moduleId}" is not registered.`);
          return (
            <a
              key={card.id}
              style={dashboardCardPosition(card.id)}
              href={module.href}
              className="group rounded-2xl border border-line bg-card p-4 transition-colors hover:border-gold/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action"
            >
              <div className="flex items-center justify-between text-xs text-muted">
                <span className="font-semibold uppercase tracking-wider text-[11px]">{card.label}</span>
                <ChevronRight className="size-4 text-muted transition-colors group-hover:text-ink" />
              </div>
              <p className="mt-2.5 font-display text-lg font-bold text-ink">
                {ws?.workspaceConfig.moduleLabels[module.id] ?? module.label}
              </p>
              <p className="mt-1 text-xs text-muted">{card.description}</p>
            </a>
          );
        })}
          </>
        )}
      </div>

      {/* Calm Actionable Attention Strip */}
      <OperationsAlarmCenter
        alarms={filteredAlarms}
        dismissedIds={dismissedAlarms}
        onDismiss={handleDismissAlarm}
        onRestore={handleRestoreAlarms}
        currencyCode={ws?.company.currencyCode}
        currencySymbol={ws?.company.currencySymbol}
      />

      {/* Scannable operational queues */}
      <div
        className={`grid grid-cols-1 gap-4 ${
          canViewFinancials
            ? canViewRequests
              ? "lg:grid-cols-2 2xl:grid-cols-4"
              : "lg:grid-cols-3"
            : canViewRequests
              ? "lg:grid-cols-2"
              : "lg:grid-cols-1"
        }`}
      >
        {canViewRequests && (
          <section
            role="region"
            aria-label="New requests"
            className="flex flex-col overflow-hidden rounded-2xl border border-line bg-card"
          >
            <div className="flex items-center justify-between border-b border-line/70 px-4 py-3">
              <div className="flex items-center gap-2">
                <Mail className="size-4 text-muted" />
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-ink">
                  New Requests
                </h3>
                <span className="text-[11px] font-semibold tabular-nums text-muted">
                  ({filteredNewRequestCount})
                </span>
              </div>
              <Link
                to="/requests"
                className="flex items-center gap-0.5 text-xs font-semibold text-muted transition-colors hover:text-ink"
              >
                Review <ChevronRight className="size-3.5" />
              </Link>
            </div>
            <div className="flex-1 divide-y divide-line/60">
              {filteredNewRequests.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 p-8 text-center">
                  <p className="text-xs text-muted">
                    {filteredNewRequestCount === 0
                      ? "No new requests"
                      : "No new requests in this division"}
                  </p>
                </div>
              ) : (
                filteredNewRequests.map((request) => (
                  <Link
                    key={request.id}
                    to="/requests"
                    aria-label={`Review request from ${request.companyName || request.contactName || "a customer"}`}
                    className="group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-paper/50 focus-visible:bg-paper/50 focus-visible:outline-none"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-ink">
                        {request.companyName ||
                          request.contactName ||
                          "New customer request"}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {request.product || "Project details provided"}
                      </p>
                      <p className="mt-1 text-[11px] text-muted">
                        {request.source === "website"
                          ? "Website"
                          : request.source === "client_portal"
                            ? "Customer portal"
                            : request.source === "field"
                              ? "Field / walk-in"
                              : request.source}
                        {" · "}
                        {divisionDisplayName(request.division, ws?.company)}
                      </p>
                      <p className="mt-0.5 text-[10px] text-muted">
                        {new Date(request.createdAt).toLocaleString("en-KE", {
                          timeZone: "Africa/Nairobi",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold text-ink">
                      New
                    </span>
                  </Link>
                ))
              )}
            </div>
          </section>
        )}

        {/* 1. Recent Quotations */}
        {canViewFinancials && (
        <section role="region" aria-label="Recent quotations" className="flex flex-col rounded-2xl border border-line bg-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <FileText className="size-4 text-muted" />
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-ink">Recent Quotations</h3>
              {filteredQuotes.length > 0 && (
                <span className="text-[11px] font-semibold text-muted tabular-nums">({filteredQuotes.length})</span>
              )}
            </div>
            <Link to="/quotes" className="flex items-center gap-0.5 text-xs font-semibold text-muted hover:text-ink transition-colors">
              View all <ChevronRight className="size-3.5" />
            </Link>
          </div>
          <div className="flex-1 divide-y divide-line/60">
            {filteredQuotes.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 p-8 text-center">
                <p className="text-xs text-muted">
                  {search ? `No quotations match "${search}"` : "No recent quotations"}
                </p>
                {!search && (
                  <Link to="/quotes/new">
                    <Button variant="ghost" className="mt-1 text-xs">Create quotation</Button>
                  </Link>
                )}
              </div>
            ) : (
              filteredQuotes.map((q) => (
                <Link
                  key={q.id}
                  to="/quotes/$quoteId"
                  params={{ quoteId: q.id }}
                  className="group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-paper/50 focus-visible:outline-none focus-visible:bg-paper/50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-ink">{q.number}</span>
                      <Pill tone={statusTone(q.status)}>{q.status}</Pill>
                    </div>
                    <p className="mt-0.5 truncate text-xs font-medium text-ink">{q.projectTitle || "Quotation"}</p>
                    <p className="truncate text-[11px] text-muted">{q.clientName}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-xs font-bold text-ink tabular-nums">
                      <Money cents={q.grandCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                    </p>
                    <span className="text-[11px] text-muted group-hover:text-ink transition-colors">Open →</span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>
        )}

        {/* 2. Active Production Jobs */}
        <section role="region" aria-label="Active production jobs" className="flex flex-col rounded-2xl border border-line bg-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <Briefcase className="size-4 text-muted" />
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-ink">Production Jobs</h3>
              {filteredJobs.length > 0 && (
                <span className="text-[11px] font-semibold text-muted tabular-nums">({filteredJobs.length})</span>
              )}
            </div>
            <Link to="/jobs" className="flex items-center gap-0.5 text-xs font-semibold text-muted hover:text-ink transition-colors">
              View all <ChevronRight className="size-3.5" />
            </Link>
          </div>
          <div className="flex-1 divide-y divide-line/60">
            {filteredJobs.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 p-8 text-center">
                <p className="text-xs text-muted">
                  {search ? `No jobs match "${search}"` : "No active production jobs"}
                </p>
              </div>
            ) : (
              filteredJobs.map((j) => (
                <Link
                  key={j.id}
                  to="/jobs/$jobId"
                  params={{ jobId: j.id }}
                  className="group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-paper/50 focus-visible:outline-none focus-visible:bg-paper/50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-ink">{j.number}</span>
                      <Pill tone={statusTone(j.stage)}>{jobStageLabel(j.stage, ws?.company.jobStages)}</Pill>
                    </div>
                    <p className="mt-0.5 truncate text-xs font-medium text-ink">{j.title}</p>
                    <p className="truncate text-[11px] text-muted">{j.clientName}</p>
                  </div>
                  <div className="text-right shrink-0">
                    {j.deadline ? (
                      <div className={`flex items-center justify-end gap-1 font-mono text-[11px] tabular-nums ${j.deadline <= new Date().toISOString().slice(0, 10) ? "text-rose-600 dark:text-rose-400 font-semibold" : "text-muted"}`}>
                        <Calendar className="size-3" />
                        <span>{j.deadline}</span>
                      </div>
                    ) : (
                      <span className="text-[11px] text-muted">Ongoing</span>
                    )}
                    <span className="block text-[11px] text-muted group-hover:text-ink transition-colors">Open →</span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>

        {/* 3. Pending Invoices / Collections */}
        {canViewFinancials && (
        <section role="region" aria-label="Pending invoices" className="flex flex-col rounded-2xl border border-line bg-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <CreditCard className="size-4 text-muted" />
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-ink">Pending Invoices</h3>
              {filteredInvoices.length > 0 && (
                <span className="text-[11px] font-semibold text-muted tabular-nums">({filteredInvoices.length})</span>
              )}
            </div>
            <Link to="/invoices" className="flex items-center gap-0.5 text-xs font-semibold text-muted hover:text-ink transition-colors">
              View all <ChevronRight className="size-3.5" />
            </Link>
          </div>
          <div className="flex-1 divide-y divide-line/60">
            {filteredInvoices.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted">All invoice balances cleared.</div>
            ) : (
              filteredInvoices.map((inv) => (
                <Link
                  key={inv.id}
                  to="/invoices/$invoiceId"
                  params={{ invoiceId: inv.id }}
                  className="group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-paper/50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-ink">{inv.number}</span>
                      <Pill tone={statusTone(inv.status)}>{inv.status}</Pill>
                    </div>
                    <p className="mt-0.5 truncate text-xs font-medium text-ink">{inv.clientName}</p>
                    {inv.dueDate ? (
                      <p className="text-[11px] text-muted">Due {inv.dueDate}</p>
                    ) : null}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                      <Money cents={inv.balanceCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                    </p>
                    <span className="text-[11px] text-muted tabular-nums">of <Money cents={inv.grandCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>
        )}
      </div>

      {/* Quiet Sign-Offs Feed (Deliveries & Job Cards) */}
      {(signedDeliveries.length > 0 || signedJobCards.length > 0) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {signedDeliveries.length > 0 && (
            <section className="rounded-2xl border border-line bg-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-line/70 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Truck className="size-4 text-muted" />
                  <h2 className="font-display text-xs font-bold uppercase tracking-wider text-ink">Recent Delivery Sign-offs</h2>
                </div>
                <Link to="/deliveries" className="flex items-center gap-0.5 text-xs font-semibold text-muted hover:text-ink transition-colors">
                  All Deliveries <ChevronRight className="size-3.5" />
                </Link>
              </div>
              <div className="divide-y divide-line/60">
                {signedDeliveries.map((del) => (
                  <Link
                    key={del.id}
                    to="/deliveries/$deliveryId"
                    params={{ deliveryId: del.id }}
                    className="group flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-paper/50 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-ink">{del.number}</span>
                        <span className="text-xs text-ink truncate">{del.clientName}</span>
                      </div>
                      <p className="text-[11px] text-muted truncate">
                        Received by {del.signedName}{del.receiverTitle ? ` (${del.receiverTitle})` : ""}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      {del.signedAt && (
                        <span className="font-mono text-[11px] text-muted tabular-nums">
                          {new Date(del.signedAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi", month: "short", day: "numeric" })}
                        </span>
                      )}
                      <span className="block text-[11px] text-muted group-hover:text-ink">Open →</span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {signedJobCards.length > 0 && (
            <section className="rounded-2xl border border-line bg-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-line/70 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Wrench className="size-4 text-muted" />
                  <h2 className="font-display text-xs font-bold uppercase tracking-wider text-ink">Recent Job Card Approvals</h2>
                </div>
                <Link to="/job-cards" className="flex items-center gap-0.5 text-xs font-semibold text-muted hover:text-ink transition-colors">
                  All Job Cards <ChevronRight className="size-3.5" />
                </Link>
              </div>
              <div className="divide-y divide-line/60">
                {signedJobCards.map((jc) => (
                  <Link
                    key={jc.id}
                    to="/job-cards/$jobCardId"
                    params={{ jobCardId: jc.id }}
                    className="group flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-paper/50 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-ink">{jc.number}</span>
                        <span className="text-xs text-ink truncate">{jc.clientTitle}</span>
                      </div>
                      <p className="text-[11px] text-muted truncate">
                        Approved by {jc.clientName}{jc.clientDesignation ? ` (${jc.clientDesignation})` : ""}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      {jc.clientSignedAt && (
                        <span className="font-mono text-[11px] text-muted tabular-nums">
                          {new Date(jc.clientSignedAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi", month: "short", day: "numeric" })}
                        </span>
                      )}
                      <span className="block text-[11px] text-muted group-hover:text-ink">Open →</span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export function RequestsPage() {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listRequests>> | null>(null);
  const [error, setError] = useState("");
  const { ws } = useWs();
  const permissions = ws?.effectivePermissions ?? ws?.role;
  const canViewRequests = hasPermission(permissions, "viewRequests");
  const canManageRequests = canViewRequests && hasPermission(permissions, "write");
  const canCreateRequestQuote = canManageRequests && hasPermission(permissions, "viewCommercialPricing");
  const [leadOpen, setLeadOpen] = useState(false);
  const [leadContact, setLeadContact] = useState("");
  const [leadCompany, setLeadCompany] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadProduct, setLeadProduct] = useState("");
  const [leadQuantity, setLeadQuantity] = useState("");
  const [leadMessage, setLeadMessage] = useState("");
  const [leadDivision, setLeadDivision] = useState<"branding" | "signage">("branding");
  const load = () => listRequests().then(setRows).catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load requests"));
  useEffect(() => { void load(); }, []);
  const navigate = useNavigate();
  if (!rows) return <Wait error={error} text="Opening requests…" />;
  return (
    <div className="grid gap-4">
      <PageTitle title="Requests" />
      {canManageRequests && (
        <Panel
          title="Record a Street / Walk-in Lead"
          action={
            <Button variant="ghost" className="text-xs h-8" onClick={() => setLeadOpen((open) => !open)}>
              {leadOpen ? "Close" : "+ Add lead"}
            </Button>
          }
        >
          {leadOpen && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Contact name *">
                <TextInput value={leadContact} onChange={(event) => setLeadContact(event.target.value)} placeholder="Person met" />
              </Field>
              <Field label="Company / organization">
                <TextInput value={leadCompany} onChange={(event) => setLeadCompany(event.target.value)} placeholder="Optional" />
              </Field>
              <Field label="Phone">
                <TextInput value={leadPhone} onChange={(event) => setLeadPhone(event.target.value)} placeholder="Customer phone" />
              </Field>
              <Field label="Product / requirement *">
                <TextInput value={leadProduct} onChange={(event) => setLeadProduct(event.target.value)} placeholder="What do they need?" />
              </Field>
              <Field label="Division">
                <Select value={leadDivision} onChange={(event) => setLeadDivision(event.target.value as "branding" | "signage")}>
                  <option value="branding">Branding</option>
                  <option value="signage">Signage</option>
                </Select>
              </Field>
              <Field label="Quantity">
                <TextInput value={leadQuantity} onChange={(event) => setLeadQuantity(event.target.value)} placeholder="e.g. 20 pcs" />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Message / notes">
                  <TextArea value={leadMessage} onChange={(event) => setLeadMessage(event.target.value)} placeholder="Sizes, location, deadline, or other details" />
                </Field>
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <Button
                  variant="gold"
                  disabled={!leadContact.trim() || !leadProduct.trim()}
                  onClick={() => void run("Field lead recorded", () =>
                    createFieldLead({
                      data: {
                        contactName: leadContact.trim(),
                        companyName: leadCompany.trim() || undefined,
                        phone: leadPhone.trim() || undefined,
                        product: leadProduct.trim(),
                        quantity: leadQuantity.trim() || undefined,
                        message: leadMessage.trim() || undefined,
                        division: leadDivision,
                      },
                    }).then((next) => {
                      setRows(next);
                      setLeadOpen(false);
                      setLeadContact("");
                      setLeadCompany("");
                      setLeadPhone("");
                      setLeadProduct("");
                      setLeadQuantity("");
                      setLeadMessage("");
                    }),
                  )}
                >
                  Save lead
                </Button>
              </div>
            </div>
          )}
        </Panel>
      )}
      {rows.length === 0 ? <Empty text="No website requests yet. They land here when someone asks for a price." /> : (
        <div className="grid gap-3">
          {rows.map((row) => (
            <Panel key={row.id} title={row.companyName || row.contactName || "Request"} action={<Pill tone={statusTone(row.status)}>{row.status}</Pill>}>
              <p className="text-sm">{row.product} {row.quantity ? `· ${row.quantity}` : ""}</p>
              <p className="text-sm text-muted">{row.phone} {row.email}</p>
              <p className="mt-1 text-[11px] text-muted">
                {row.requestType.replaceAll("_", " ")} request · {row.source === "field" ? "Field / walk-in lead" : row.source === "website" ? "Website request" : row.source === "client_portal" ? "Customer portal request" : row.source}
                {row.createdByName ? ` · Recorded by ${row.createdByName}` : ""}
              </p>
              {row.message ? <p className="mt-2 text-sm text-pretty">{row.message}</p> : null}
              <div className="mt-3 flex flex-wrap gap-2">
                {row.requestType === "rate_card" && hasPermission(permissions, "viewCommercialPricing") ? (
                  <Link to="/rate-cards"><Button variant="ghost">Open rate cards</Button></Link>
                ) : row.quoteId && hasPermission(permissions, "viewCommercialPricing") ? (
                  <Link to="/quotes/$quoteId" params={{ quoteId: row.quoteId }}><Button variant="ghost">Open quotation</Button></Link>
                ) : !row.quoteId && canCreateRequestQuote ? (
                  <Button onClick={() => void run("Quotation started", () => convertRequest({ data: row.id }).then((q) => navigate({ to: "/quotes/$quoteId", params: { quoteId: q.quote.id } })))}>Make quotation</Button>
                ) : null}
                  {canManageRequests ? (
                    <>
                      <Button variant="ghost" onClick={() => void run("Updated", () => setRequestStatus({ data: { id: row.id, status: "contacted" } }).then(setRows))}>Mark contacted</Button>
                      <Button variant="ghost" onClick={() => void run("Closed", () => setRequestStatus({ data: { id: row.id, status: "closed" } }).then(setRows))}>Close</Button>
                    </>
                  ) : null}
              </div>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}

export function ClientsPage() {
  const { ws } = useWs();
  const permissions = ws?.effectivePermissions ?? ws?.role;
  const canManageClients =
    hasPermission(permissions, "write") && hasPermission(permissions, "viewRequests");
  const canWriteQuote =
    hasPermission(permissions, "write") && hasPermission(permissions, "viewCommercialPricing");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listClients>> | null>(null);
  const [error, setError] = useState("");
  const [showClientImport, setShowClientImport] = useState(false);
  const [viewMode, setViewMode] = useViewMode("clients", "linear");
  const navigate = useNavigate();

  const load = (query: string) =>
    listClients({ data: query })
      .then(setRows)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load clients"));

  useEffect(() => {
    void load("");
  }, []);

  return (
    <div className="grid gap-6">
      <PageTitle title="Clients" onRefresh={() => load(q)}>
        {canManageClients && (
          <Button variant="ghost" onClick={() => setShowClientImport((visible) => !visible)}>
            <FileSpreadsheet className="size-4" /> Import CSV
          </Button>
        )}
        {canManageClients && (
          <Button variant="gold" onClick={() => navigate({ to: "/clients/$clientId", params: { clientId: "new" } })}>
            <Plus className="size-4" /> Add Client
          </Button>
        )}
      </PageTitle>

      {showClientImport && canManageClients && (
        <ClientImportPanel
          onClose={() => setShowClientImport(false)}
          onImported={() => void load("")}
        />
      )}

      {/* Search and Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <TextInput
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              void load(e.target.value);
            }}
            placeholder="Search by company name, contact, phone, town or KRA PIN…"
            className="pl-10"
          />
        </div>
        <ViewToggle mode={viewMode} onChange={setViewMode} />
      </div>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {!rows ? (
        <Wait text="Loading clients…" />
      ) : rows.length === 0 ? (
        <Empty text={q ? "No clients matching your search." : "No clients yet. Add your first client above."} />
      ) : viewMode === "linear" ? (
        <div className="grid gap-1.5">
          {rows.map((client) => (
            <Link
              key={client.id}
              to="/clients/$clientId"
              params={{ clientId: client.id }}
              className="group flex items-center justify-between gap-3 rounded-xl border border-line bg-card px-4 py-3 transition-all hover:border-action/40 hover:bg-paper/60"
            >
              <div className="flex items-center gap-3 min-w-0">
                {client.logoUrl ? (
                  <img src={client.logoUrl} alt="" className="size-7 rounded object-contain bg-white p-0.5 border border-line shrink-0" />
                ) : (
                  <div className="size-7 rounded bg-action/10 flex items-center justify-center shrink-0 text-xs font-black text-action">
                    {client.name[0]}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-ink group-hover:text-action truncate">{client.name}</p>
                  <p className="text-xs text-muted">{client.clientType} · {client.town || "Nairobi"}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {client.flag !== "active" && (
                  <Pill tone={client.flag === "hold" ? "danger" : "gold"}>{client.flag}</Pill>
                )}
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((client) => (
            <div key={client.id} className="group rounded-2xl border border-line bg-card p-4 shadow-2xs transition-all hover:border-action/40 hover:shadow-sm">
              <Link to="/clients/$clientId" params={{ clientId: client.id }} className="block">
                <div className="flex items-start gap-3">
                  {client.logoUrl ? (
                    <img src={client.logoUrl} alt="" className="size-10 rounded-lg object-contain bg-white p-0.5 border border-line shrink-0" />
                  ) : (
                    <div className="size-10 rounded-lg bg-action/10 flex items-center justify-center shrink-0 text-sm font-black text-action">
                      {client.name[0]}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm text-ink group-hover:text-action truncate">{client.name}</p>
                    <p className="text-xs text-muted">{client.clientType}</p>
                    {client.primaryPhone && (
                      <p className="mt-0.5 text-xs font-mono text-muted truncate">{client.primaryPhone}</p>
                    )}
                  </div>
                </div>
              </Link>
              <div className="mt-3 flex items-center justify-between border-t border-line/40 pt-2.5">
                <p className="text-xs text-muted">{client.town || "Nairobi"}</p>
                {canWriteQuote && (
                  <Link to="/quotes/new" search={{ clientId: client.id }}>
                    <Button variant="gold" className="min-h-7 px-2.5 py-1 text-xs shadow-2xs">
                      <Plus className="size-3" /> Quote
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ClientPage({ clientId }: { clientId: string }) {
  const navigate = useNavigate();
  const { ws } = useWs();
  const permissions = ws?.effectivePermissions ?? ws?.role;
  const canViewFinancials = hasPermission(permissions, "viewFinancials");
  const canManageClients =
    hasPermission(permissions, "write") && hasPermission(permissions, "viewRequests");
  const canWriteQuote =
    hasPermission(permissions, "write") && hasPermission(permissions, "viewCommercialPricing");
  const canViewCommercialPricing = hasPermission(permissions, "viewCommercialPricing");
  const canManagePricing =
    canWriteQuote && hasPermission(permissions, "editPricing");
  const isNew = clientId === "new";
  const [data, setData] = useState<Awaited<ReturnType<typeof getClient>> | null>(null);
  const [error, setError] = useState("");
  const [contact, setContact] = useState({ name: "", phone: "", email: "" });
  const [site, setSite] = useState({ name: "", address: "" });
  const [kraPinInput, setKraPinInput] = useState("");
  const [savingPin, setSavingPin] = useState(false);
  const [logoUrl, setLogoUrl] = useState("");
  const [savingLogo, setSavingLogo] = useState(false);
  const [activeRateCard, setActiveRateCard] = useState<RateCard | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // New Client (/clients/new) state
  const [savingNew, setSavingNew] = useState(false);
  const { state: newForm, updateField, clearDraft, hasDraft } = useFormDraft("new-client", {
    name: "",
    clientType: "Corporate",
    contactName: "",
    phone: "",
    email: "",
    town: "Nairobi",
    physicalAddress: "",
    kraPin: "",
    logoUrl: "",
  });

  const load = () => {
    if (isNew) return Promise.resolve();
    getClientActiveRateCard({ data: clientId })
      .then(setActiveRateCard)
      .catch(() => setActiveRateCard(null));
    return getClient({ data: clientId })
      .then((res) => {
        setData(res);
        setKraPinInput(res.client.kraPin || "");
        setLogoUrl(res.client.logoUrl || "");
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Client not found"));
  };

  useEffect(() => {
    void load();
  }, [clientId]);

  const handleCreateClient = async () => {
    if (!newForm.name.trim()) {
      alert("Please enter the client or company name.");
      return;
    }
    setSavingNew(true);
    try {
      await run("Client saved", async () => {
        const saved = await saveClient({
          data: {
            name: newForm.name.trim(),
            clientType: newForm.clientType,
            contactName: newForm.contactName.trim(),
            phone: newForm.phone.trim(),
            email: newForm.email.trim(),
            town: newForm.town.trim() || "Nairobi",
            physicalAddress: newForm.physicalAddress.trim(),
            kraPin: newForm.kraPin.trim().toUpperCase(),
            paymentTermsDays: 30,
            flag: "active",
            logoUrl: newForm.logoUrl || "",
          },
        });
        clearDraft();
        navigate({ to: "/clients/$clientId", params: { clientId: saved.client.id } });
      });
    } finally {
      setSavingNew(false);
    }
  };

  if (isNew && !canManageClients) {
    return <Wait error="Client maintenance is not available for this role." text="Access restricted" />;
  }

  if (isNew) {
    return (
      <div className="grid gap-4 pb-16">
        {/* Layer 0: Sticky Header */}
        <StickyDetailBar
          backTo="/clients"
          backLabel="Clients"
          title={newForm.name.trim() || "New Client"}
          subtitle={`${newForm.clientType} · ${newForm.town.trim() || "Nairobi"}`}
        >
          {canManageClients && <Button
            variant="gold"
            disabled={savingNew || !newForm.name.trim()}
            onClick={() => void handleCreateClient()}
            className="h-9 text-xs px-3.5 font-bold"
          >
            💾 {savingNew ? "Saving…" : "Save Client"}
          </Button>}
        </StickyDetailBar>

        {hasDraft && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-500/10 border border-amber-500/20 px-3.5 py-2 text-xs text-amber-700 dark:text-amber-400">
            <span className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-amber-500 animate-pulse" />
              Restored unsaved draft from your device
            </span>
            <button
              type="button"
              onClick={clearDraft}
              className="font-semibold underline hover:text-ink cursor-pointer"
            >
              Discard draft
            </button>
          </div>
        )}

        {/* Layer 1: Client Identity */}
        <Panel title="1. Client Identity">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Client / Company Name *">
              <TextInput
                value={newForm.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder="e.g. Safaricom PLC or Walk-in Customer"
                autoFocus
              />
            </Field>
            <Field label="Client Category">
              <Select value={newForm.clientType} onChange={(e) => updateField("clientType", e.target.value)}>
                {CLIENT_TYPES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </Panel>

        {/* Layer 2: Primary Contact Person */}
        <Panel title="2. Primary Contact Person">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Contact Person Name">
              <TextInput
                value={newForm.contactName}
                onChange={(e) => updateField("contactName", e.target.value)}
                placeholder="e.g. Sarah Mwangi (Procurement)"
              />
            </Field>
            <Field label="Phone / WhatsApp">
              <TextInput
                type="tel"
                inputMode="tel"
                value={newForm.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                placeholder="e.g. 0722 000 111"
              />
            </Field>
            <Field label="Email Address">
              <TextInput
                type="email"
                inputMode="email"
                value={newForm.email}
                onChange={(e) => updateField("email", e.target.value)}
                placeholder="e.g. sarah@example.co.ke"
              />
            </Field>
          </div>
        </Panel>

        {/* Layer 3: Location & Tax (KRA PIN) */}
        <Panel title="3. Location &amp; Tax (KRA)">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Town / City">
              <TextInput
                value={newForm.town}
                onChange={(e) => updateField("town", e.target.value)}
                placeholder="Nairobi"
              />
            </Field>
            <Field label="Physical / Delivery Address">
              <TextInput
                value={newForm.physicalAddress}
                onChange={(e) => updateField("physicalAddress", e.target.value)}
                placeholder="Building, Street, Floor"
              />
            </Field>
            <Field label="KRA PIN (Optional)">
              <TextInput
                value={newForm.kraPin}
                onChange={(e) => updateField("kraPin", e.target.value.toUpperCase())}
                placeholder="P05... (Leave blank if none)"
              />
            </Field>
          </div>
          <p className="mt-2.5 text-xs text-muted">
            💡 <strong>KRA PIN is optional.</strong> Leave blank for walk-ins or plain invoices. Fill in if they require an official eTIMS tax invoice.
          </p>
        </Panel>

        {/* Layer 4: Corporate Logo (Optional) */}
        <Panel title="4. Corporate Logo (Optional)">
          <StampUploadField
            value={newForm.logoUrl}
            onChange={(url) => updateField("logoUrl", url)}
            label=""
            hint="Upload from device or snap a photo of their letterhead. The logo appears on Quotations, Invoices, Delivery Notes and Job Cards."
          />
        </Panel>
      </div>
    );
  }

  if (!data) return <Wait error={error} text="Opening the client…" />;
  const client = data.client;

  const handleSavePin = async () => {
    setSavingPin(true);
    await run("KRA PIN saved", () =>
      saveClient({
        data: {
          ...client,
          kraPin: kraPinInput.trim().toUpperCase(),
        },
      }).then((updated) => {
        setData(updated);
        setKraPinInput(updated.client.kraPin || "");
      }),
    );
    setSavingPin(false);
  };

  const handleSaveLogo = async (url: string) => {
    setSavingLogo(true);
    await run("Logo saved", () =>
      saveClient({
        data: { ...client, logoUrl: url },
      }).then((updated) => {
        setData(updated);
        setLogoUrl(updated.client.logoUrl || "");
      }),
    );
    setSavingLogo(false);
  };

  return (
    <div className="grid gap-6">
      <PageTitle title={client.name}>
        {canWriteQuote && (
          <Link to="/quotes/new" search={{ clientId }}>
            <Button variant="gold" className="shadow-xs">
              <Plus className="size-4" /> New Quotation
            </Button>
          </Link>
        )}
        {canViewFinancials && <StatementButton clientId={clientId} />}
        {canManageClients && (
          <Button
            variant="ghost"
            className="text-red-600 hover:text-red-700 hover:bg-red-500/10"
            onClick={() => setShowDeleteModal(true)}
          >
            <Trash2 className="size-4" /> Delete Client
          </Button>
        )}
      </PageTitle>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Billing & Tax Profile */}
        <Panel title="Client Profile &amp; Billing">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted">Category</p>
              <p className="text-sm font-semibold text-ink">{client.clientType}</p>
            </div>
            <div>
              <p className="text-xs text-muted">Town / City</p>
              <p className="text-sm font-semibold text-ink">{client.town || "Nairobi"}</p>
            </div>
            <div>
              <p className="text-xs text-muted">Payment Terms</p>
              <p className="text-sm font-semibold text-ink">
                {client.paymentTermsDays === 0 ? "Immediate / Cash" : `${client.paymentTermsDays} Days`}
              </p>
            </div>
            {canViewFinancials && (
            <div>
              <p className="text-xs text-muted">Current Balance</p>
              <p className={`font-display text-sm font-bold ${(client.outstandingCents ?? 0) > 0 ? "text-danger" : "text-ok"}`}>
                <Money cents={client.outstandingCents ?? 0} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
              </p>
            </div>
            )}
          </div>

          {client.physicalAddress ? (
            <div className="mt-3 border-t border-line pt-2 text-xs text-muted">
              <span className="font-medium text-ink">Delivery / Physical: </span>
              {client.physicalAddress}
            </div>
          ) : null}

          {/* KRA PIN Section */}
          <div className="mt-4 rounded-xl border border-line bg-paper p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink">KRA PIN (eTIMS)</span>
              {client.kraPin ? (
                <span className="font-mono text-xs font-bold text-ok">{client.kraPin}</span>
              ) : (
                <span className="text-xs text-muted">Not registered / Walk-in</span>
              )}
            </div>
            <p className="mt-1 text-[11px] text-muted">
              A KRA PIN is required only if the client requests an official eTIMS VAT invoice. Walk-in customers and individuals can remain blank.
            </p>
            {canManageClients && (
              <div className="mt-3 flex gap-2">
                <TextInput
                  value={kraPinInput}
                  onChange={(e) => setKraPinInput(e.target.value.toUpperCase())}
                  placeholder="e.g. P051549952X"
                  className="font-mono text-xs"
                />
                <Button variant="ghost" disabled={savingPin} onClick={() => void handleSavePin()} className="text-xs min-h-9">
                  {savingPin ? "Saving…" : "Update PIN"}
                </Button>
              </div>
            )}
          </div>

          {/* Corporate Logo Section */}
          <div className="mt-4 rounded-xl border border-line bg-paper p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-ink">Corporate Logo</span>
              {savingLogo && <span className="text-[11px] text-muted animate-pulse">Saving…</span>}
            </div>
            <p className="text-[11px] text-muted mb-3">
              Appears on Quotations, Invoices, Delivery Notes and Job Cards for this client.
            </p>
            {canManageClients && (
              <StampUploadField
                value={logoUrl}
                onChange={(url) => { setLogoUrl(url); void handleSaveLogo(url); }}
                label=""
                hint="Upload from device or snap a photo of their letterhead."
              />
            )}
          </div>
        </Panel>

        {/* Contacts Panel */}
        <Panel title="Contact Persons">
          {client.contacts?.length ? (
            <div className="grid gap-2">
              {client.contacts.map((item) => (
                <div key={item.id} className="flex items-center justify-between rounded-xl border border-line bg-paper p-3 text-sm">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-ink">{item.name}</span>
                      {item.primaryQuotes ? <Pill tone="gold">Quotes</Pill> : null}
                    </div>
                    {item.jobTitle ? <p className="text-xs text-muted">{item.jobTitle}</p> : null}
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted">
                      {item.phone ? (
                        <a href={`tel:${item.phone}`} className="flex items-center gap-1 hover:text-gold-deep">
                          <Phone className="size-3" /> {item.phone}
                        </a>
                      ) : null}
                      {item.email ? (
                        <a href={`mailto:${item.email}`} className="flex items-center gap-1 hover:text-gold-deep">
                          <Mail className="size-3" /> {item.email}
                        </a>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">No contacts recorded yet.</p>
          )}

          {canManageClients && (
            <div className="mt-4 border-t border-line pt-3">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">+ Add Another Contact</h4>
              <div className="grid gap-2 sm:grid-cols-3">
                <TextInput
                  placeholder="Contact Name"
                  value={contact.name}
                  onChange={(e) => setContact({ ...contact, name: e.target.value })}
                />
                <TextInput
                  placeholder="Phone / WhatsApp"
                  value={contact.phone}
                  onChange={(e) => setContact({ ...contact, phone: e.target.value })}
                />
                <TextInput
                  placeholder="Email"
                  type="email"
                  value={contact.email}
                  onChange={(e) => setContact({ ...contact, email: e.target.value })}
                />
              </div>
              <Button
                variant="ghost"
                className="mt-2 text-xs"
                disabled={!contact.name.trim()}
                onClick={() =>
                  void run("Contact saved", () =>
                    saveContact({
                      data: { clientId, ...contact, whatsapp: contact.phone, primaryQuotes: !client.contacts?.length },
                    }).then((next) => {
                      setData(next);
                      setContact({ name: "", phone: "", email: "" });
                    }),
                  )
                }
              >
                Add Contact
              </Button>
            </div>
          )}
        </Panel>
      </div>

      {/* Sites */}
      <Panel title="Delivery &amp; Installation Sites">
        {client.sites?.length ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {client.sites.map((item) => (
              <div key={item.id} className="flex items-center gap-2 rounded-xl border border-line bg-paper p-3 text-sm">
                <MapPin className="size-4 shrink-0 text-muted" />
                <div>
                  <p className="font-semibold text-ink">{item.name}</p>
                  <p className="text-xs text-muted">{item.address}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">No installation sites recorded. Helpful for multi-branch signage contracts.</p>
        )}
        {canManageClients && (
          <>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <TextInput
                placeholder="Site / Branch name (e.g. Westlands Branch)"
                value={site.name}
                onChange={(e) => setSite({ ...site, name: e.target.value })}
              />
              <TextInput
                placeholder="Physical Address / Landmark"
                value={site.address}
                onChange={(e) => setSite({ ...site, address: e.target.value })}
              />
            </div>
            <Button
              className="mt-2 text-xs"
              variant="ghost"
              disabled={!site.name.trim()}
              onClick={() =>
                void run("Site saved", () =>
                  saveSite({ data: { clientId, ...site } }).then((next) => {
                    setData(next);
                    setSite({ name: "", address: "" });
                  }),
                )
              }
            >
              Add Site
            </Button>
          </>
        )}
      </Panel>

      {/* Contract Rate Card & Framework SLA */}
      {canViewCommercialPricing && <Panel
        title="Contracted Rate Card &amp; Volume SLA"
        action={
          activeRateCard ? (
            <Link to="/rate-cards/$rateCardId" params={{ rateCardId: activeRateCard.id }}>
              <Button variant="ghost" className="min-h-8 text-xs font-semibold text-action">
                ⚡ Open SLA Sandbox
              </Button>
            </Link>
          ) : (
            <Link to="/rate-cards">
              <Button variant="ghost" className="min-h-8 text-xs font-semibold text-action">
                + Link / Create Rate Card
              </Button>
            </Link>
          )
        }
      >
        {activeRateCard ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-action/30 bg-action/5 p-3.5">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-sm font-bold text-ink">{activeRateCard.title}</span>
                {activeRateCard.code && (
                  <span className="font-mono text-2xs rounded bg-card px-1.5 py-0.5 font-bold border border-line text-muted">
                    {activeRateCard.code}
                  </span>
                )}
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600 uppercase">
                  Active SLA
                </span>
              </div>
              <p className="mt-1 text-xs text-muted">
                {activeRateCard.items?.length ?? 0} contracted line items with volume discounts · Division:{" "}
                <span className="font-semibold capitalize text-ink">{activeRateCard.division}</span>
              </p>
            </div>
            <Link to="/rate-cards/$rateCardId" params={{ rateCardId: activeRateCard.id }}>
              <Button variant="gold" className="text-xs font-bold">
                View Contract Rates
              </Button>
            </Link>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs text-muted">
            <span>No specific SLA framework attached. Standard Master Tariff rates apply to this client.</span>
            {canManagePricing && <Link to="/rate-cards">
              <span className="font-semibold text-action hover:underline cursor-pointer">Set up Client Rate Card →</span>
            </Link>}
          </div>
        )}
      </Panel>}

      {/* History */}
      {(canViewCommercialPricing || canViewFinancials) && <div className="grid gap-5 lg:grid-cols-2">
        {canViewCommercialPricing && (
        <Panel
          title="Quotations"
          action={
            canWriteQuote ? <Link to="/quotes/new" search={{ clientId }}>
              <Button variant="ghost" className="min-h-8 text-xs">
                + New Quote
              </Button>
            </Link> : undefined
          }
        >
          {data.quotes.length === 0 ? (
            <Empty text="No quotations for this client yet." />
          ) : (
            <div className="divide-y divide-line">
              {data.quotes.map((quote) => (
                <div key={quote.id} className="flex items-center justify-between py-2 text-sm">
                  <div>
                    <Link
                      to="/quotes/$quoteId"
                      params={{ quoteId: quote.id }}
                      className="font-semibold text-ink hover:text-gold-deep"
                    >
                      {quote.number || "Draft"}
                    </Link>
                    <p className="truncate text-xs text-muted">{quote.projectTitle || "Quotation"}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-xs font-bold text-ink">
                      <Money cents={quote.grandCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                    </p>
                    <Pill tone={statusTone(quote.status)}>{quote.status}</Pill>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
        )}

        {canViewFinancials && (
        <Panel title="Invoices">
          {data.invoices.length === 0 ? (
            <Empty text="No invoices issued for this client yet." />
          ) : (
            <div className="divide-y divide-line">
              {data.invoices.map((invoice) => (
                <div key={invoice.id} className="flex items-center justify-between py-2 text-sm">
                  <div>
                    <Link
                      to="/invoices/$invoiceId"
                      params={{ invoiceId: invoice.id }}
                      className="font-semibold text-ink hover:text-gold-deep"
                    >
                      {invoice.number}
                    </Link>
                    {invoice.docDate ? <p className="text-xs text-muted">Date: {invoice.docDate}</p> : null}
                  </div>
                  <div className="text-right">
                    <p className="font-display text-xs font-bold text-ink">
                      <Money cents={invoice.grandCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                    </p>
                    <Pill tone={statusTone(invoice.status)}>{invoice.status}</Pill>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
        )}
      </div>}

      {/* Confirmation modal for client deletion */}
      <ConfirmDeleteDialog
        isOpen={showDeleteModal}
        title={`Delete Client "${client.name}"?`}
        message="Only clients with no linked business records, rate cards, files, or share-link history can be permanently deleted."
        confirmWord={client.name}
        warningDetails={[
          "Contacts and delivery sites will also be removed.",
          "Use rejected/cancelled statuses to preserve business history; hard deletion is for isolated drafts or confirmed test duplicates only.",
        ]}
        loading={deleteLoading}
        onConfirm={async () => {
          setDeleteLoading(true);
          try {
            await run("Client deleted", async () => {
              await deleteClient({ data: clientId });
              navigate({ to: "/clients" });
            });
          } finally {
            setDeleteLoading(false);
          }
        }}
        onCancel={() => setShowDeleteModal(false)}
      />
    </div>
  );
}

export function QuotesPage() {
  const navigate = useNavigate();
  const { ws } = useWs();
  const permissions = ws?.effectivePermissions ?? ws?.role;
  const canWriteQuotes =
    hasPermission(permissions, "write") && hasPermission(permissions, "viewCommercialPricing");
  const canImportOpenQuotes =
    canWriteQuotes && hasPermission(permissions, "editPricing");
  const canWriteOperations =
    hasPermission(permissions, "write") && hasPermission(permissions, "viewOperations");
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listQuotes>> | null>(null);
  const [error, setError] = useState("");
  const [showOpenQuoteImport, setShowOpenQuoteImport] = useState(false);
  const [filter, setFilter] = useState<"all" | "accepted" | "viewed" | "sent" | "draft">("all");
  const [deletingQuote, setDeletingQuote] = useState<Awaited<ReturnType<typeof listQuotes>>[number] | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [viewMode, setViewMode] = useViewMode("quotes", "linear");
  const refreshQuotes = () => {
    listQuotes().then(setRows).catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load quotations"));
  };
  useEffect(() => { refreshQuotes(); }, []);

  const nonTemplates = rows?.filter((q) => !q.isTemplate) ?? [];
  const filtered = nonTemplates.filter((q) => {
    if (filter === "accepted") return q.status === "accepted" || q.status === "approved";
    if (filter === "viewed") return q.status === "viewed";
    if (filter === "sent") return q.status === "sent" || q.status === "viewed";
    if (filter === "draft") return q.status === "draft";
    return true;
  });

  return (
    <div className="grid gap-4">
      <PageTitle title="Quotations" onRefresh={refreshQuotes}>
        {canImportOpenQuotes && (
          <Button
            variant="ghost"
            onClick={() => setShowOpenQuoteImport((visible) => !visible)}
          >
            <FileSpreadsheet className="size-4" /> Import open quotations
          </Button>
        )}
        {canWriteQuotes && <Link to="/quotes/new"><Button>New quotation</Button></Link>}
      </PageTitle>

      {showOpenQuoteImport && canImportOpenQuotes && (
        <OpenQuoteImportPanel
          company={ws?.company}
          onClose={() => setShowOpenQuoteImport(false)}
          onImported={refreshQuotes}
        />
      )}

      <div className="flex gap-1.5 flex-wrap items-center">
        {[
          { key: "all", label: "All" },
          { key: "accepted", label: "✅ Accepted" },
          { key: "viewed", label: "👁 Viewed" },
          { key: "sent", label: "✉ Sent" },
          { key: "draft", label: "Draft" },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key as typeof filter)}
            className={[
              "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all",
              filter === f.key
                ? "border-action/60 bg-action/10 text-action"
                : "border-line/60 bg-background/50 text-muted hover:border-action/30 hover:text-ink",
            ].join(" ")}
          >
            {f.label}
          </button>
        ))}
        {rows && (
          <span className="ml-1 self-center text-xs text-muted">
            {filtered.length} quote{filtered.length !== 1 ? "s" : ""}
          </span>
        )}
        <div className="ml-auto"><ViewToggle mode={viewMode} onChange={setViewMode} /></div>
      </div>

      {!rows ? (
        <Wait error={error} text="Loading quotations…" />
      ) : filtered.length === 0 ? (
        <Empty text={filter === "all" ? canWriteQuotes ? "No quotations yet. Start one for the next job." : "No quotations available." : `No quotations matching filter "${filter}".`} />
      ) : viewMode === "linear" ? (
        <div className="grid gap-1.5">
          {filtered.map((quote) => (
            <Link
              key={quote.id}
              to="/quotes/$quoteId"
              params={{ quoteId: quote.id }}
              className="group flex items-center justify-between gap-3 rounded-xl border border-line bg-card px-4 py-3 text-sm transition-all hover:border-action/40 hover:bg-paper/60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-mono text-xs font-black text-action shrink-0">
                  {quote.number || "Draft"}{quote.revision > 1 ? ` R${quote.revision}` : ""}
                </span>
                <span className="font-medium text-ink truncate">{quote.clientName}</span>
                <span className="hidden sm:block truncate text-xs text-muted max-w-48">{quote.projectTitle}</span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <Pill tone={statusTone(quote.status)}>{quote.status}</Pill>
                <span className="font-mono text-xs font-bold text-ink"><Money cents={quote.grandCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((quote) => (
            <div key={quote.id} className="group rounded-2xl border border-line bg-card p-4 shadow-2xs transition-all hover:border-action/40 hover:shadow-sm">
              <Link to="/quotes/$quoteId" params={{ quoteId: quote.id }} className="block">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-xs font-black text-action group-hover:underline">
                        {quote.number || "Draft"}{quote.revision > 1 ? ` Rev ${quote.revision}` : ""}
                      </span>
                      <Pill tone={statusTone(quote.status)}>{quote.status}</Pill>
                    </div>
                    <p className="mt-1 font-semibold text-sm text-ink truncate">{quote.clientName}</p>
                    <p className="text-xs text-muted truncate">{quote.projectTitle}</p>
                  </div>
                  <span className="font-mono text-sm font-black text-ink shrink-0"><Money cents={quote.grandCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></span>
                </div>
              </Link>
              <div className="mt-3 flex items-center gap-2 border-t border-line/40 pt-2.5">
                {canWriteOperations && <button
                  type="button"
                  onClick={() => void run("Creating delivery note", async () => {
                    const del = await createDeliveryFromQuote({ data: { quoteId: quote.id } });
                    navigate({ to: "/deliveries/$deliveryId", params: { deliveryId: del.id } });
                  })}
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-background px-2 py-1 text-xs font-bold text-action hover:border-action/40 transition-colors"
                >🚚 Delivery</button>}
                {canWriteQuotes && <CopyLinkButton kind="quote" docId={quote.id} title={`Quotation ${quote.number || "Draft"}`} />}
                {canWriteQuotes && <button
                  type="button"
                  onClick={() => void run("Creating draft", () => duplicateQuote({ data: quote.id }).then((res) => navigate({ to: "/quotes/$quoteId", params: { quoteId: res.quote.id } })))}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-action px-1"
                >📄 Clone</button>}
                {canWriteQuotes && <button
                  type="button"
                  onClick={() => setDeletingQuote(quote)}
                  className="ml-auto p-1 text-muted hover:text-danger transition-colors"
                  title="Delete"
                ><Trash2 className="size-3.5" /></button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {deletingQuote && (
        <ConfirmDeleteDialog
          isOpen={!!deletingQuote}
          title={`Delete Quotation ${deletingQuote.number || "Draft"}?`}
          message={
            deletingQuote.status === "draft"
              ? "This draft quotation will be permanently removed. This cannot be undone."
              : `This quotation is currently "${deletingQuote.status}". Deleting it will permanently erase the record.`
          }
          confirmWord={deletingQuote.status !== "draft" ? deletingQuote.number || "DELETE" : undefined}
          warningDetails={[
            "All line items, specifications, and client-specific pricing will be wiped.",
            "Only an unissued draft with no revisions, linked records, files, or share links can be permanently deleted.",
          ]}
          loading={deleteLoading}
          onConfirm={async () => {
            setDeleteLoading(true);
            try {
              await run("Quotation deleted", async () => {
                await deleteQuote({ data: deletingQuote.id });
                setDeletingQuote(null);
                setRows((prev) => prev?.filter((q) => q.id !== deletingQuote.id) ?? null);
              });
            } finally {
              setDeleteLoading(false);
            }
          }}
          onCancel={() => setDeletingQuote(null)}
        />
      )}
    </div>
  );
}

export function QuotePage({ quoteId, initialClientId, initialCatalogItemId }: { quoteId: string; initialClientId?: string; initialCatalogItemId?: string }) {
  const { ws, error } = useWs();
  if (!ws) return <Wait error={error} text="Opening the quotation…" />;
  const permissions = ws.effectivePermissions ?? ws.role;
  const canWriteQuote =
    hasPermission(permissions, "write") && hasPermission(permissions, "viewCommercialPricing");
  const canWriteOperations =
    hasPermission(permissions, "write") && hasPermission(permissions, "viewOperations");
  const canManageFinance = hasPermission(permissions, "manageFinance");
  const canManagePricing =
    canWriteQuote && hasPermission(permissions, "editPricing");
  if (quoteId === "new" && !canWriteQuote) {
    return <Wait error="Quotation creation is not available for this role." text="Access restricted" />;
  }
  return <QuoteEditor quoteId={quoteId} initialClientId={initialClientId} initialCatalogItemId={initialCatalogItemId} company={ws.company} role={ws.role} permissions={permissions} canWriteQuote={canWriteQuote} canWriteOperations={canWriteOperations} canManageFinance={canManageFinance} canManagePricing={canManagePricing} />;
}

// ─── Job stage config ─────────────────────────────────────────────────────────

const STAGE_CFG: Record<string, { icon: string; color: string; desc: string }> = {
  "Approved":               { icon: "✅", color: "bg-emerald-500/15 text-emerald-700 border-emerald-300/40 dark:text-emerald-400", desc: "Quote approved, job opened" },
  "Artwork":                { icon: "🎨", color: "bg-indigo-500/15 text-indigo-700 border-indigo-300/40 dark:text-indigo-400", desc: "Artwork / design in progress" },
  "Production / Sourcing":  { icon: "⚙️", color: "bg-blue-500/15 text-blue-700 border-blue-300/40 dark:text-blue-400", desc: "Being produced or sourced" },
  "Ready":                  { icon: "📦", color: "bg-teal-500/15 text-teal-700 border-teal-300/40 dark:text-teal-400", desc: "Ready for delivery or installation" },
  "Delivery / Installation":{ icon: "🚚", color: "bg-amber-500/15 text-amber-700 border-amber-300/40 dark:text-amber-400", desc: "Being delivered or installed" },
  "Completed":              { icon: "🏁", color: "bg-zinc-500/15 text-zinc-500 border-zinc-300/40", desc: "Job complete" },
  "On Hold":                { icon: "⏸️", color: "bg-orange-500/15 text-orange-700 border-orange-300/40 dark:text-orange-400", desc: "Paused — waiting on client or materials" },
  "Cancelled":              { icon: "✕", color: "bg-red-500/15 text-red-700 border-red-300/40 dark:text-red-400", desc: "Cancelled" },
};

function StagePill({ stage, label = stage }: { stage: string; label?: string }) {
  const cfg = STAGE_CFG[stage];
  if (!cfg) return <span className="text-xs text-muted">{label}</span>;
  return (
    <span className={["inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold", cfg.color].join(" ")}>
      {cfg.icon} {label}
    </span>
  );
}

// ─── Jobs list page ───────────────────────────────────────────────────────────

export function JobsPage() {
  const { ws } = useWs();
  const permissions = ws?.effectivePermissions ?? ws?.role;
  const canImportOpenJobs =
    hasPermission(permissions, "write") &&
    hasPermission(permissions, "viewOperations") &&
    hasPermission(permissions, "viewCommercialPricing") &&
    hasPermission(permissions, "editPricing");
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listJobs>> | null>(null);
  const [clients, setClients] = useState<Awaited<ReturnType<typeof listClients>>>([]);
  const [error, setError] = useState("");
  const [stageFilter, setStageFilter] = useState("active");
  const [divisionFilter, setDivisionFilter] = useState<"all" | "branding" | "signage">("all");
  const [search, setSearch] = useState("");
  const [showNewJobModal, setShowNewJobModal] = useState(false);
  const [showJobImport, setShowJobImport] = useState(false);
  const [creatingJob, setCreatingJob] = useState(false);
  const [viewMode, setViewMode] = useViewMode("jobs", "linear");
  const navigate = useNavigate();

  // New Direct Job Form State
  const [clientId, setClientId] = useState("");
  const [title, setTitle] = useState("");
  const [division, setDivision] = useState<"branding" | "signage">("branding");
  const [lpoNumber, setLpoNumber] = useState("");
  const [deadline, setDeadline] = useState("");
  const [assignee, setAssignee] = useState("");
  const [priority, setPriority] = useState("normal");
  const [notes, setNotes] = useState("");
  const [isTender, setIsTender] = useState(false);
  const [paymentDueDate, setPaymentDueDate] = useState("");

  const load = () => {
    listJobs()
      .then(setRows)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load jobs"));
  };

  useEffect(() => {
    load();
  }, []);

  const openModal = () => {
    setShowNewJobModal(true);
    setClientId("");
    setTitle("");
    setDivision("branding");
    setLpoNumber("");
    setDeadline("");
    setAssignee("");
    setPriority("normal");
    setNotes("");
    setIsTender(false);
    setPaymentDueDate("");
    listClients({ data: "" }).then(setClients).catch(() => undefined);
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId) {
      alert("Please select a client.");
      return;
    }
    if (!title.trim()) {
      alert("Please enter a job title or scope.");
      return;
    }
    setCreatingJob(true);
    try {
      const res = await createDirectJob({
        data: {
          clientId,
          title: title.trim(),
          division,
          lpoNumber: lpoNumber.trim(),
          deadline: deadline || undefined,
          priority,
          assignee: assignee.trim(),
          notes: notes.trim(),
          isTender,
          paymentDueDate: isTender && paymentDueDate ? paymentDueDate : undefined,
        },
      });
      setShowNewJobModal(false);
      navigate({ to: "/jobs/$jobId", params: { jobId: res.job.id } });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to create job");
    } finally {
      setCreatingJob(false);
    }
  };

  const filtered = rows?.filter((j) => {
    if (stageFilter === "active" && ["Completed", "Cancelled"].includes(j.stage)) return false;
    if (stageFilter === "done" && !["Completed", "Cancelled"].includes(j.stage)) return false;
    if (divisionFilter !== "all" && j.division !== divisionFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const match =
        j.number.toLowerCase().includes(q) ||
        j.title.toLowerCase().includes(q) ||
        (j.clientName || "").toLowerCase().includes(q) ||
        (j.lpoNumber || "").toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  }) ?? [];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Production Jobs</h1>
          <p className="text-sm text-muted">Track production through workshop sign-offs, deliveries, and invoicing</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canImportOpenJobs && (
            <Button
              variant="ghost"
              onClick={() => setShowJobImport((visible) => !visible)}
            >
              <FileSpreadsheet className="size-4" /> Import open jobs
            </Button>
          )}
          <Button variant="gold" onClick={openModal}>
            <Plus className="size-4" /> New Job
          </Button>
        </div>
      </div>

      {showJobImport && canImportOpenJobs && (
        <OpenJobImportPanel
          onClose={() => setShowJobImport(false)}
          onImported={load}
        />
      )}

      {/* Unified Filter & Search Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-line bg-card p-1">
            {[{ key: "active", label: "Active" }, { key: "all", label: "All" }, { key: "done", label: "Done" }].map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setStageFilter(f.key)}
                className={[
                  "rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                  stageFilter === f.key ? "bg-action text-on-action" : "text-muted hover:text-ink",
                ].join(" ")}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="inline-flex rounded-xl border border-line bg-card p-1">
            {[{ key: "all", label: divisionDisplayName("all") }, { key: "branding", label: divisionDisplayName("branding", ws?.company) }, { key: "signage", label: divisionDisplayName("signage", ws?.company) }].map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => setDivisionFilter(d.key as "all" | "branding" | "signage")}
                className={[
                  "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                  divisionFilter === d.key ? "bg-action text-on-action" : "text-muted hover:text-ink",
                ].join(" ")}
              >
                {d.label}
              </button>
            ))}
          </div>
          {rows && <span className="text-xs text-muted tabular-nums">{filtered.length} job{filtered.length !== 1 ? "s" : ""}</span>}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="size-3.5 absolute left-3 top-2.5 text-muted pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search job #, title, client, LPO…"
              className="w-full rounded-xl border border-line bg-card pl-8 pr-7 py-1.5 text-xs text-ink placeholder:text-muted/70 focus:border-gold focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-2 text-muted hover:text-ink cursor-pointer"
                aria-label="Clear search"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
          <ViewToggle mode={viewMode} onChange={setViewMode} />
        </div>
      </div>

      {!rows ? (
        <Wait error={error} text="Loading jobs…" />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-8 text-center bg-card/40">
          <p className="text-base font-semibold text-ink">No jobs found</p>
          <p className="mt-1 text-sm text-muted">Create a direct job or approve a quotation to start production</p>
          <Button variant="gold" className="mt-4" onClick={openModal}>
            <Plus className="size-4" /> Open First Job
          </Button>
        </div>
      ) : viewMode === "linear" ? (
        <div className="grid gap-1.5">
          {filtered.map((job) => {
            const isUrgent = !!job.deadline && new Date(job.deadline) <= new Date(Date.now() + 2 * 86400000);
            return (
              <Link
                key={job.id}
                to="/jobs/$jobId"
                params={{ jobId: job.id }}
                className="group flex items-center justify-between gap-3 rounded-xl border border-line bg-card px-4 py-3 transition-all hover:border-action/40 hover:bg-paper/60"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs font-black text-ink group-hover:text-action shrink-0">{job.number}</span>
                  <StagePill stage={job.stage} label={jobStageLabel(job.stage, ws?.company.jobStages)} />
                  <span className="truncate font-medium text-sm text-ink">{job.title}</span>
                  <span className="hidden sm:block truncate text-xs text-muted max-w-44">· {job.clientName}</span>
                </div>
                <div className="shrink-0 text-right flex items-center gap-2">
                  {job.deadline ? (
                    <span className={["inline-flex items-center gap-1 text-xs font-semibold tabular-nums", isUrgent ? "text-rose-600 dark:text-rose-400 font-bold" : "text-muted"].join(" ")}>
                      {isUrgent && <AlertTriangle className="size-3" />}
                      Due {job.deadline}
                    </span>
                  ) : (
                    <span className="text-xs text-muted">No deadline</span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((job) => {
            const cfg = STAGE_CFG[job.stage];
            const isUrgent = !!job.deadline && new Date(job.deadline) <= new Date(Date.now() + 2 * 86400000);
            return (
              <Link key={job.id} to="/jobs/$jobId" params={{ jobId: job.id }}
                className="group block rounded-2xl border border-line bg-card p-4 shadow-2xs transition-all hover:border-action/40 hover:shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display text-sm font-extrabold text-ink group-hover:text-action">{job.number}</span>
                      <StagePill stage={job.stage} label={jobStageLabel(job.stage, ws?.company.jobStages)} />
                    </div>
                    <p className="mt-1 truncate text-sm font-medium text-ink/80">{job.title}</p>
                    <p className="text-xs text-muted">{job.clientName}</p>
                  </div>
                  <div className="text-right shrink-0">
                    {job.deadline ? (
                      <p className={["inline-flex items-center gap-1 text-xs font-semibold tabular-nums", isUrgent ? "text-rose-600 dark:text-rose-400" : "text-muted"].join(" ")}>
                        {isUrgent && <AlertTriangle className="size-3" />}
                        Due {job.deadline}
                      </p>
                    ) : <p className="text-xs text-muted">No deadline</p>}
                    {job.lpoNumber && <p className="mt-0.5 text-[11px] text-muted">LPO: {job.lpoNumber}</p>}
                  </div>
                </div>
                {cfg && <p className="mt-1.5 text-[11px] text-muted/70">{cfg.desc}</p>}
              </Link>
            );
          })}
        </div>
      )}

      {/* ── Create Direct Job Modal ── */}
      <BottomSheet
        isOpen={showNewJobModal}
        onClose={() => setShowNewJobModal(false)}
        title="New Production Job"
      >
        <form onSubmit={handleCreateJob} className="grid gap-4 max-h-[75vh] overflow-y-auto pr-1">
          {/* Division / Brand visual toggle (matching Quotation) */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1.5">
              Division / Brand *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(["branding", "signage"] as const).map((div) => (
                <button
                  key={div}
                  type="button"
                  onClick={() => setDivision(div)}
                  className={[
                    "flex items-center gap-2.5 rounded-xl border p-2.5 text-left text-xs font-bold transition-all cursor-pointer",
                    division === div
                      ? "border-gold bg-gold/10 text-ink shadow-2xs"
                      : "border-line bg-card text-muted hover:text-ink",
                  ].join(" ")}
                >
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-card p-1">
                    <img
                      src={div === "signage" ? "/brand/signage-dark.png" : "/brand/branding-dark.png"}
                      alt={div}
                      className="theme-light-only max-h-full max-w-full object-contain"
                    />
                    <img
                      src={div === "signage" ? "/brand/signage-light.png" : "/brand/branding-light.png"}
                      alt={div}
                      className="theme-dark-only max-h-full max-w-full object-contain"
                    />
                  </div>
                  <span>{divisionDisplayName(div, ws?.company)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Client *">
              <Select value={clientId} onChange={(e) => setClientId(e.target.value)} required>
                <option value="">— Choose client —</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}{c.town ? ` (${c.town})` : ""}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Client LPO / Tender Ref">
              <TextInput
                value={lpoNumber}
                onChange={(e) => setLpoNumber(e.target.value)}
                placeholder="Optional LPO or Tender #"
              />
            </Field>
          </div>

          <Field label="Job Title / Production Scope *">
            <TextInput
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. 3D Illuminated LED Signboard — Westlands branch"
              required
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Deadline">
              <TextInput
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </Field>

            <Field label="Priority">
              <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </Select>
            </Field>

            <Field label="Assignee">
              <TextInput
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                placeholder="e.g. Workshop Team, James"
              />
            </Field>
          </div>

          <Field label="Production Instructions / Notes">
            <TextArea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Workshop notes, materials, specifications, client requirements…"
              rows={3}
            />
          </Field>

          {/* Tender / Custom Payment Date */}
          <div className="rounded-xl border border-line bg-background/50 p-3 grid gap-2">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isTender}
                className="accent-gold-deep h-4 w-4 rounded"
                onChange={(e) => setIsTender(e.target.checked)}
              />
              <span className="text-sm font-medium text-ink">Tender / Credit job</span>
              <span className="text-xs text-muted">(client pays after agreed date)</span>
            </label>
            {isTender && (
              <Field label="Agreed payment date">
                <TextInput
                  type="date"
                  value={paymentDueDate}
                  onChange={(e) => setPaymentDueDate(e.target.value)}
                />
              </Field>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-line/60 pt-3">
            <Button variant="ghost" type="button" onClick={() => setShowNewJobModal(false)}>
              Cancel
            </Button>
            <Button variant="gold" type="submit" disabled={creatingJob}>
              {creatingJob ? "Creating Job…" : "Create Production Job"}
            </Button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}

// ─── Job detail page ──────────────────────────────────────────────────────────

export function JobPage({ jobId }: { jobId: string }) {
  const { ws } = useWs();
  const permissions = ws?.effectivePermissions ?? ws?.role;
  const canWrite =
    hasPermission(permissions, "write") && hasPermission(permissions, "viewOperations");
  const isBoss = ws?.role === "boss";
  const canViewFinancials = hasPermission(ws?.effectivePermissions ?? ws?.role, "viewFinancials");
  const canManageFinance = hasPermission(ws?.effectivePermissions ?? ws?.role, "manageFinance");
  const canViewCosts = hasPermission(ws?.effectivePermissions ?? ws?.role, "viewCosts");
  const canEditCosts = hasPermission(ws?.effectivePermissions ?? ws?.role, "editCosts");
  const [data, setData] = useState<Awaited<ReturnType<typeof getJob>> | null>(null);
  const [error, setError] = useState("");
  const [cost, setCost] = useState("");
  const [costDesc, setCostDesc] = useState("");
  const [category, setCategory] = useState("Materials");
  const [readinessDraft, setReadinessDraft] = useState("");
  const [artworkRevisionDraft, setArtworkRevisionDraft] = useState("");
  const [artworkFileId, setArtworkFileId] = useState("");
  const [artworkUrl, setArtworkUrl] = useState("");
  const [artworkDecisionNotes, setArtworkDecisionNotes] = useState<Record<string, string>>({});
  const [qualityDraft, setQualityDraft] = useState("");
  const navigate = useNavigate();

  const load = () =>
    getJob({ data: jobId })
      .then(setData)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Job not found"));

  useEffect(() => {
    void load();
  }, [jobId]);

  if (!data) return <Wait error={error} text="Opening the job…" />;
  const job = data.job;
  const isCompleted = ["Completed", "Cancelled"].includes(job.stage);
  const isDeliverable = ["Ready", "Delivery / Installation"].includes(job.stage);
  const pipelineStages = (ws?.company.jobStages ?? DEFAULT_JOB_STAGE_CONFIG).map((stage) => stage.key);

  // Recommended next step based on current stage & existing documents
  const recommendedNext = canWrite && !isCompleted
    ? (data.jobCards?.length ?? 0) === 0
      ? {
          label: "Raise Workshop Job Card",
          hint: "Generate fabrication & client sign-off sheet for the workshop",
          onClick: () =>
            void run("Job card ready", () =>
              createJobCardFromJob({ data: jobId }).then((card) =>
                navigate({ to: "/job-cards/$jobCardId", params: { jobCardId: card.id } }),
              ),
            ),
        }
      : data.deliveries.length === 0 && isDeliverable
        ? {
            label: "Create Delivery Note",
            hint: "Prepare dispatch & handover sign-off sheet",
            onClick: () =>
              void run("Delivery note ready", () =>
                createDelivery({ data: jobId }).then((note) =>
                  navigate({ to: "/deliveries/$deliveryId", params: { deliveryId: note.id } }),
                ),
              ),
          }
        : canManageFinance && (data.invoices?.length ?? 0) === 0
          ? {
              label: "Issue Invoice",
              hint: "Bill client for this production job",
              onClick: () =>
                void run("Invoice draft created", () =>
                  createInvoice({ data: { jobId, kind: "full" } }).then((inv) =>
                    navigate({ to: "/invoices/$invoiceId", params: { invoiceId: inv.invoice.id } }),
                  ),
                ),
            }
          : null
    : null;

  return (
    <div className="grid gap-4 pb-4">
      {/* Sticky Navigation & Unified Generate Dropdown */}
      <StickyDetailBar
        backTo="/jobs"
        backLabel="Production Jobs"
        title={job.number}
        subtitle={`${job.clientName || "Client"} · ${job.title}`}
        badge={<StagePill stage={job.stage} label={jobStageLabel(job.stage, ws?.company.jobStages)} />}
      >
        {canWrite && <GenerateDropdown
          options={[
            ...(!isCompleted
              ? [
                  {
                    id: "jobcard",
                    icon: "🛠️",
                    label: "Workshop Job Card",
                    description: "Fabrication & client sign-off sheet",
                    onClick: () =>
                      void run("Job card ready", () =>
                        createJobCardFromJob({ data: jobId }).then((card) =>
                          navigate({ to: "/job-cards/$jobCardId", params: { jobCardId: card.id } }),
                        ),
                      ),
                  },
                  {
                    id: "delivery",
                    icon: "🚚",
                    label: "Delivery Note",
                    description: "Dispatch & handover sign-off",
                    onClick: () =>
                      void run("Delivery note ready", () =>
                        createDelivery({ data: jobId }).then((note) =>
                          navigate({ to: "/deliveries/$deliveryId", params: { deliveryId: note.id } }),
                        ),
                      ),
                  },
                ]
              : []),
            ...(canManageFinance ? [{
              id: "invoice",
              icon: "🧾",
              label: "Invoice",
              description: "Bill client from this job",
              onClick: () =>
                void run("Invoice draft created", () =>
                  createInvoice({ data: { jobId, kind: "full" } }).then((inv) =>
                    navigate({ to: "/invoices/$invoiceId", params: { invoiceId: inv.invoice.id } }),
                  ),
                ),
            }] : []),
          ]}
        />}
      </StickyDetailBar>

      {/* Job stages are selectable labels, not a mandatory sequence. */}
      <div className="rounded-2xl border border-line bg-card p-4 shadow-2xs space-y-3 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Job Stage</p>
            <p className="text-xs text-muted">{canWrite ? "Admin or boss can set the stage that matches this job; stages are not a fixed sequence." : "Current job stage"}</p>
          </div>
          <div className="flex items-center gap-1.5">
            {canWrite && job.stage !== "On Hold" && job.stage !== "Cancelled" && (
              <button
                type="button"
                disabled={!canWrite}
                onClick={() => void run("Job placed on hold", () => updateJob({ data: { ...job, stage: "On Hold" } }).then(setData))}
                className="rounded-lg border border-line bg-background px-2.5 py-1 text-xs font-semibold text-muted hover:text-ink transition-colors cursor-pointer"
              >
                Pause / On Hold
              </button>
            )}
            {canWrite && job.stage !== "Cancelled" && job.stage !== "Completed" && (
              <button
                type="button"
                disabled={!canWrite}
                onClick={() => void run("Job cancelled", () => updateJob({ data: { ...job, stage: "Cancelled" } }).then(setData))}
                className="rounded-lg border border-line bg-background px-2.5 py-1 text-xs font-semibold text-muted hover:text-rose-600 transition-colors cursor-pointer"
              >
                Cancel Job
              </button>
            )}
          </div>
        </div>

        {canWrite && job.stage === "On Hold" && (
          <p className="text-xs text-muted">To resume, select the stage that matches the work below.</p>
        )}
        <div className="flex flex-wrap gap-2">
          {pipelineStages.map((s) => {
            const active = s === job.stage;
            const label = jobStageLabel(s, ws?.company.jobStages);
            return (
              <div key={s}>
                {canWrite ? <button
                  type="button"
                  onClick={() => void run(`Stage set to ${label}`, () => updateJob({ data: { ...job, stage: s } }).then(setData))}
                  className={[
                    "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                    active ? "border-gold/50 bg-gold/10 text-ink" : "border-line bg-background text-muted hover:border-gold/50 hover:text-ink",
                  ].join(" ")}
                  title={`Set stage to ${label}`}
                >
                  {label}
                </button> : <div className={[
                  "rounded-full border px-3 py-1.5 text-xs font-semibold",
                  active ? "border-gold/50 bg-gold/10 text-ink" : "border-line bg-background text-muted",
                ].join(" ")}>
                  {label}
                </div>}
              </div>
            );
          })}
        </div>

        {recommendedNext && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold/40 bg-gold/5 px-3.5 py-2.5">
            <div>
              <p className="text-xs font-bold text-ink">Next Step: {recommendedNext.label}</p>
              <p className="text-[11px] text-muted">{recommendedNext.hint}</p>
            </div>
            <Button variant="gold" className="text-xs py-1.5 h-auto" onClick={recommendedNext.onClick}>
              {recommendedNext.label} →
            </Button>
          </div>
        )}

        {job.isTender && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1 rounded-lg bg-sky-500/10 border border-sky-500/30 px-2.5 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
              Tender / Credit job
            </span>
            {job.paymentDueDate && (
              <span className="text-xs text-muted">Payment due: <span className="font-semibold text-ink">{job.paymentDueDate}</span></span>
            )}
          </div>
        )}
      </div>

      {/* Job Details & Schedule (No redundant stage buttons) */}
      <Panel>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Deadline">
            <TextInput type="date" defaultValue={job.deadline} disabled={!canWrite} onBlur={(e) => void run("", () => updateJob({ data: { ...job, deadline: e.target.value } }).then(setData))} />
          </Field>
          <Field label="LPO / Order #">
            <TextInput defaultValue={job.lpoNumber} placeholder="Client LPO number" disabled={!canWrite} onBlur={(e) => void run("", () => updateJob({ data: { ...job, lpoNumber: e.target.value } }).then(setData))} />
          </Field>
          <Field label="Assigned to">
            <TextInput defaultValue={job.assignee} placeholder="e.g. James, Workshop team" disabled={!canWrite} onBlur={(e) => void run("", () => updateJob({ data: { ...job, assignee: e.target.value } }).then(setData))} />
          </Field>
        </div>

        <div className="mt-3 rounded-xl border border-line bg-background/50 p-3 grid gap-2 sm:grid-cols-2 sm:items-center">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              defaultChecked={job.isTender}
              disabled={!canWrite}
              className="accent-gold-deep h-4 w-4 rounded"
              onChange={(e) => void run("", () => updateJob({ data: { ...job, isTender: e.target.checked } }).then(setData))}
            />
            <span className="text-sm font-medium text-ink">Tender / Credit job</span>
            <span className="text-xs text-muted">(client pays after agreed date)</span>
          </label>
          {job.isTender && (
            <Field label="Agreed payment date">
              <TextInput
                type="date"
                defaultValue={job.paymentDueDate}
                disabled={!canWrite}
                onBlur={(e) => void run("Payment date saved", () => updateJob({ data: { ...job, paymentDueDate: e.target.value } }).then(setData))}
              />
            </Field>
          )}
        </div>

        <div className="mt-3">
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-muted">
            Job notes <span className="normal-case font-normal opacity-60">(internal)</span>
          </label>
          <TextArea defaultValue={job.notes} placeholder="Production instructions, materials needed, client requests…" disabled={!canWrite}
            onBlur={(e) => void run("", () => updateJob({ data: { ...job, notes: e.target.value } }).then(setData))} />
        </div>
        <div className="mt-3">
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-muted">
            Site / job measurements <span className="normal-case font-normal opacity-60">(optional; record only what applies)</span>
          </label>
          <TextArea
            defaultValue={job.measurements}
            placeholder="Include units and site/location for relevant measurements."
            disabled={!canWrite}
            onBlur={(event) => {
              if (event.target.value === job.measurements) return;
              void run("Job measurements saved", () =>
                updateJob({ data: { ...job, measurements: event.target.value } }).then(setData),
              );
            }}
          />
        </div>
        <div className="mt-4 flex items-center gap-3 border-t border-line pt-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-card p-1 shadow-2xs">
            <img src={job.division === "signage" ? "/brand/signage-dark.png" : "/brand/branding-dark.png"} alt={divisionDisplayName(job.division, ws?.company)} className="theme-light-only max-h-full max-w-full object-contain" />
            <img src={job.division === "signage" ? "/brand/signage-light.png" : "/brand/branding-light.png"} alt={divisionDisplayName(job.division, ws?.company)} className="theme-dark-only max-h-full max-w-full object-contain" />
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-gold-deep">{divisionDisplayName(job.division, ws?.company)}</span>
            <p className="text-xs text-muted">{job.clientName}{job.quoteNumber ? ` · Quote ${job.quoteNumber}` : " · Direct Job"}</p>
          </div>
        </div>
      </Panel>

      <Panel title={`Artwork Revisions (${data.artworkRevisions.length})`}>
        <p className="mb-3 text-xs text-muted">
          Keep each proof linked to this job and record the boss's internal decision. A new revision preserves earlier decisions; this record does not block job-stage changes.
        </p>
        {canWrite && (
          <div className="mb-4 grid gap-2 rounded-xl border border-line bg-background/50 p-3 sm:grid-cols-2">
            <Field label="Revision label">
              <TextInput
                value={artworkRevisionDraft}
                placeholder="e.g. Rev 1, Option B"
                onChange={(event) => setArtworkRevisionDraft(event.target.value)}
              />
            </Field>
            <Field label="Existing job attachment">
              <Select
                value={artworkFileId}
                onChange={(event) => {
                  setArtworkFileId(event.target.value);
                  if (event.target.value) setArtworkUrl("");
                }}
              >
                <option value="">Use an external link instead…</option>
                {data.artworkFiles.map((file) => (
                  <option key={file.id} value={file.id}>{file.label || file.filename}</option>
                ))}
              </Select>
            </Field>
            <Field label="Or artwork URL">
              <TextInput
                value={artworkUrl}
                placeholder="https://…"
                onChange={(event) => {
                  setArtworkUrl(event.target.value);
                  if (event.target.value) setArtworkFileId("");
                }}
              />
            </Field>
            <div className="flex items-end">
              <Button
                variant="gold"
                disabled={!artworkRevisionDraft.trim() || Boolean(artworkFileId) === Boolean(artworkUrl.trim())}
                onClick={() => void run("Artwork revision added", () =>
                  createJobArtworkRevision({
                    data: {
                      jobId,
                      revision: artworkRevisionDraft.trim(),
                      fileId: artworkFileId || undefined,
                      externalUrl: artworkUrl.trim() || undefined,
                    },
                  }).then((updated) => {
                    setData(updated);
                    setArtworkRevisionDraft("");
                    setArtworkFileId("");
                    setArtworkUrl("");
                  }),
                )}
              >
                Add revision
              </Button>
            </div>
            {data.artworkFiles.length === 0 && (
              <p className="text-[11px] text-muted sm:col-span-2">
                No job attachments are available yet. Upload the proof in the job attachments below, or reference an HTTP(S) link.
              </p>
            )}
          </div>
        )}
        {data.artworkRevisions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line py-5 text-center">
            <p className="text-sm font-medium text-muted">No artwork revision recorded</p>
            {job.artworkApproved && (
              <p className="mt-1 text-xs text-muted">
                A legacy approval is recorded, but it is not linked to a specific proof revision.
              </p>
            )}
          </div>
        ) : (
          <div className="grid gap-3">
            {data.artworkRevisions.map((revision) => (
              <div key={revision.id} className="rounded-xl border border-line bg-background/50 p-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {revision.revision}{revision.isCurrent ? " · Current" : " · Superseded"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {revision.fileName || revision.externalUrl || "Artwork reference"}
                      {revision.submittedByName ? ` · Added by ${revision.submittedByName}` : ""}
                      {revision.decidedByName ? ` · Decision by ${revision.decidedByName}` : ""}
                      {revision.decidedAt ? ` · ${revision.decidedAt.slice(0, 10)}` : ""}
                    </p>
                    {revision.decisionNote && (
                      <p className="mt-1 text-xs text-muted">{revision.decisionNote}</p>
                    )}
                  </div>
                  {revision.isCurrent && isBoss ? (
                    <Select
                      aria-label={`Internal artwork decision for ${revision.revision}`}
                      value={revision.decision}
                      onChange={(event) => {
                        const decision = parseJobArtworkDecision(event.target.value);
                        void run("Internal artwork decision saved", () =>
                          decideJobArtworkRevision({
                            data: {
                              jobId,
                              revisionId: revision.id,
                              decision,
                              decisionNote: artworkDecisionNotes[revision.id] ?? revision.decisionNote,
                            },
                          }).then(setData),
                        );
                      }}
                    >
                      <option value="pending">Decision pending</option>
                      <option value="approved">Approved internally</option>
                      <option value="changes_requested">Changes requested</option>
                      <option value="rejected">Not approved</option>
                    </Select>
                  ) : (
                    <span className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-muted">
                      {revision.decision.replaceAll("_", " ")}
                    </span>
                  )}
                </div>
                {revision.isCurrent && isBoss && (
                  <TextInput
                    className="mt-2"
                    value={artworkDecisionNotes[revision.id] ?? revision.decisionNote}
                    placeholder="Optional internal decision note"
                    aria-label={`Decision note for ${revision.revision}`}
                    onChange={(event) => setArtworkDecisionNotes((current) => ({
                      ...current,
                      [revision.id]: event.target.value,
                    }))}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel title={`Job Readiness (${data.readinessItems.length})`}>
        <p className="mb-3 text-xs text-muted">
          Track only the checks that apply to this job. The checklist records decisions and does not block stage updates.
        </p>
        {canWrite && (
          <div className="mb-4 flex flex-wrap gap-2">
            <Select
              aria-label="Choose a suggested readiness item"
              value=""
              onChange={(event) => setReadinessDraft(event.target.value)}
            >
              <option value="">Suggested item…</option>
              {JOB_READINESS_SUGGESTIONS.map((suggestion) => (
                <option key={suggestion} value={suggestion}>{suggestion}</option>
              ))}
            </Select>
            <TextInput
              value={readinessDraft}
              placeholder="Or enter a custom item"
              aria-label="Custom readiness item"
              onChange={(event) => setReadinessDraft(event.target.value)}
              className="min-w-52 flex-1"
            />
            <Button
              variant="gold"
              disabled={!readinessDraft.trim()}
              onClick={() => void run("Readiness item added", () =>
                createJobReadinessItem({ data: { jobId, label: readinessDraft.trim() } }).then((updated) => {
                  setData(updated);
                  setReadinessDraft("");
                }),
              )}
            >
              Add item
            </Button>
          </div>
        )}

        {data.readinessItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line py-5 text-center">
            <p className="text-sm font-medium text-muted">No readiness checks recorded</p>
            <p className="mt-0.5 text-xs text-muted/70">Add only the requirements that apply to this job.</p>
          </div>
        ) : (
          <div className="grid gap-3">
            {data.readinessItems.map((item) => (
              <div key={item.id} className="rounded-xl border border-line bg-background/50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink">{item.label}</p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {item.applicability === "undecided"
                        ? "Waiting for the boss to decide whether this applies"
                        : item.applicability === "required"
                          ? `Required · ${item.progress === "received" ? "Received" : item.progress === "missing" ? "Missing" : "Pending"}`
                          : "Not required for this job"}
                      {item.applicabilityUpdatedByName && item.applicability !== "undecided"
                        ? ` · Decision by ${item.applicabilityUpdatedByName}`
                        : ""}
                      {item.applicability === "required" && item.progressUpdatedByName
                        ? ` · Progress by ${item.progressUpdatedByName}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isBoss ? (
                      <Select
                        aria-label={`Requirement decision for ${item.label}`}
                        value={item.applicability}
                        onChange={(event) => void run("Requirement decision saved", () =>
                          updateJobReadinessItem({
                            data: {
                              jobId,
                              id: item.id,
                              applicability: parseJobReadinessApplicability(event.target.value),
                            },
                          }).then(setData),
                        )}
                      >
                        <option value="undecided">Boss decision pending</option>
                        <option value="required">Required</option>
                        <option value="not_required">Not required</option>
                      </Select>
                    ) : (
                      <span className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-muted">
                        {item.applicability === "undecided"
                          ? "Awaiting boss"
                          : item.applicability === "required"
                            ? "Required"
                            : "Not required"}
                      </span>
                    )}
                    {canWrite && item.applicability === "required" && (
                      <Select
                        aria-label={`Progress for ${item.label}`}
                        value={item.progress}
                        onChange={(event) => void run("Readiness progress saved", () =>
                          updateJobReadinessItem({
                            data: { jobId, id: item.id, progress: parseJobReadinessProgress(event.target.value) },
                          }).then(setData),
                        )}
                      >
                        <option value="pending">Pending</option>
                        <option value="missing">Missing</option>
                        <option value="received">Received</option>
                      </Select>
                    )}
                    {isBoss && (
                      <Button
                        variant="ghost"
                        className="px-2"
                        aria-label={`Archive ${item.label}`}
                        title="Archive readiness item"
                        onClick={() => void run("Readiness item archived", () =>
                          archiveJobReadinessItem({ data: { jobId, id: item.id } }).then(setData),
                        )}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                  </div>
                </div>
                {canWrite && (
                  <TextInput
                    className="mt-2"
                    defaultValue={item.notes}
                    placeholder="Optional note or where the evidence is stored"
                    aria-label={`Notes for ${item.label}`}
                    onBlur={(event) => {
                      if (event.target.value === item.notes) return;
                      void run("Readiness note saved", () =>
                        updateJobReadinessItem({
                          data: { jobId, id: item.id, notes: event.target.value },
                        }).then(setData),
                      );
                    }}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel title={`Quality Checks (${data.qualityChecks.length})`}>
        <p className="mb-3 text-xs text-muted">
          Record job-specific checkpoints, defects, rework, and approved exceptions. Attach supporting photos to the job attachments.
        </p>
        {canWrite && (
          <div className="mb-4 flex flex-wrap gap-2">
            <TextInput
              value={qualityDraft}
              placeholder="New check point, e.g. Final finish inspection"
              aria-label="Quality check point"
              onChange={(event) => setQualityDraft(event.target.value)}
              className="min-w-52 flex-1"
            />
            <Button
              variant="gold"
              disabled={!qualityDraft.trim()}
              onClick={() => void run("Quality check added", () =>
                createJobQualityCheck({
                  data: { jobId, checkPoint: qualityDraft.trim() },
                }).then((updated) => {
                  setData(updated);
                  setQualityDraft("");
                }),
              )}
            >
              Add check
            </Button>
          </div>
        )}
        {data.qualityChecks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line py-5 text-center">
            <p className="text-sm font-medium text-muted">No quality checks recorded</p>
            <p className="mt-0.5 text-xs text-muted/70">Add checkpoints only when they apply to this job.</p>
          </div>
        ) : (
          <div className="grid gap-3">
            {data.qualityChecks.map((check) => (
              <div key={check.id} className="rounded-xl border border-line bg-background/50 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink">{check.checkPoint}</p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {check.recordedByName ? `Recorded by ${check.recordedByName}` : "Quality record"}
                      {check.recordedAt ? ` · ${check.recordedAt.slice(0, 10)}` : ""}
                    </p>
                  </div>
                  {canWrite ? (
                    <Select
                      aria-label={`Outcome for ${check.checkPoint}`}
                      value={check.outcome}
                      onChange={(event) => void run("Quality outcome saved", () =>
                        updateJobQualityCheck({
                          data: {
                            jobId,
                            id: check.id,
                            outcome: parseJobQualityOutcome(event.target.value),
                          },
                        }).then(setData),
                      )}
                    >
                      <option value="pending">Pending</option>
                      <option value="pass">Pass</option>
                      <option value="fail">Fail / defect</option>
                      <option value="exception">Customer-approved exception</option>
                    </Select>
                  ) : (
                    <span className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-muted">
                      {check.outcome}
                    </span>
                  )}
                </div>
                {canWrite ? (
                  <TextInput
                    className="mt-2"
                    defaultValue={check.notes}
                    placeholder="Defect, rework, exception, or evidence note"
                    aria-label={`Notes for ${check.checkPoint}`}
                    onBlur={(event) => {
                      if (event.target.value === check.notes) return;
                      void run("Quality notes saved", () =>
                        updateJobQualityCheck({
                          data: { jobId, id: check.id, notes: event.target.value },
                        }).then(setData),
                      );
                    }}
                  />
                ) : check.notes ? (
                  <p className="mt-2 text-xs text-muted">{check.notes}</p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* ── 360° DOCUMENT LIFECYCLE ── */}

      {/* 1. Workshop Job Cards */}
      <Panel
        title={`Workshop Job Cards (${data.jobCards?.length ?? 0})`}
        action={
          canWrite && !isCompleted ? (
            <Button
              className="text-xs py-1 h-auto"
              variant="ghost"
              onClick={() =>
                void run("Job card ready", () =>
                  createJobCardFromJob({ data: jobId }).then((card) =>
                    navigate({ to: "/job-cards/$jobCardId", params: { jobCardId: card.id } }),
                  ),
                )
              }
            >
              + Raise Job Card
            </Button>
          ) : undefined
        }
      >
        {!data.jobCards || data.jobCards.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line py-5 text-center">
            <p className="text-sm font-medium text-muted">No job cards raised yet</p>
            <p className="text-xs text-muted/60 mt-0.5">
              Generate a workshop job card for technicians to complete and clients to sign off
            </p>
          </div>
        ) : (
          <div className="grid gap-2">
            {data.jobCards.map((jc) => (
              <Link
                key={jc.id}
                to="/job-cards/$jobCardId"
                params={{ jobCardId: jc.id }}
                className="flex items-center justify-between rounded-xl border border-line bg-background/50 px-4 py-3 text-sm hover:border-action/40 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Wrench className="size-4 text-muted shrink-0" />
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-ink">{jc.number}</p>
                      {jc.hasSignature && (
                        <span className="rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.2 text-[10px] font-bold text-emerald-600">
                          Signed
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted">
                      {jc.docDate} {jc.dateWorkReady ? `· Ready: ${jc.dateWorkReady}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Pill tone={statusTone(jc.status)}>{jc.status}</Pill>
                  <span className="text-muted">→</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Panel>

      {/* 2. Delivery Notes */}
      <Panel
        title={`Delivery Notes (${data.deliveries?.length ?? 0})`}
        action={
          canWrite && !isCompleted ? (
            <Button
              className="text-xs py-1 h-auto"
              variant="ghost"
              onClick={() =>
                void run("Delivery note ready", () =>
                  createDelivery({ data: jobId }).then((note) =>
                    navigate({ to: "/deliveries/$deliveryId", params: { deliveryId: note.id } }),
                  ),
                )
              }
            >
              + New Delivery Note
            </Button>
          ) : undefined
        }
      >
        {data.deliveries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line py-5 text-center">
            <p className="text-sm font-medium text-muted">No delivery notes yet</p>
            <p className="text-xs text-muted/60 mt-0.5">
              {isDeliverable
                ? "Raise a delivery note to dispatch finished items to the client"
                : "Delivery notes can be raised once production is ready"}
            </p>
          </div>
        ) : (
          <div className="grid gap-2">
            {data.deliveries.map((note) => (
              <Link
                key={note.id}
                to="/deliveries/$deliveryId"
                params={{ deliveryId: note.id }}
                className="flex items-center justify-between rounded-xl border border-line bg-background/50 px-4 py-3 text-sm hover:border-action/40 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Truck className="size-4 text-muted shrink-0" />
                  <div>
                    <p className="font-semibold text-ink">{note.number}</p>
                    <p className="text-xs text-muted">{note.docDate}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Pill tone={statusTone(note.status)}>{note.status}</Pill>
                  <span className="text-muted">→</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Panel>

      {/* 3. Invoices & Billing */}
      {canViewFinancials && <Panel
        title={`Invoices & Billing (${data.invoices?.length ?? 0})`}
        action={canManageFinance ? (
          <Button
            className="text-xs py-1 h-auto"
            variant="ghost"
            onClick={() =>
              void run("Invoice draft created", () =>
                createInvoice({ data: { jobId, kind: "full" } }).then((inv) =>
                  navigate({ to: "/invoices/$invoiceId", params: { invoiceId: inv.invoice.id } }),
                ),
              )
            }
          >
            + Issue Invoice
          </Button>
        ) : undefined}
      >
        {!data.invoices || data.invoices.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line py-5 text-center">
            <p className="text-sm font-medium text-muted">No invoice raised yet</p>
            <p className="text-xs text-muted/60 mt-0.5">
              Raise a deposit, proforma, or full invoice to bill the client for this job
            </p>
          </div>
        ) : (
          <div className="grid gap-2">
            {data.invoices.map((inv) => (
              <Link
                key={inv.id}
                to="/invoices/$invoiceId"
                params={{ invoiceId: inv.id }}
                className="flex items-center justify-between rounded-xl border border-line bg-background/50 px-4 py-3 text-sm hover:border-action/40 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Receipt className="size-4 text-muted shrink-0" />
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-ink">{inv.number || "Draft Invoice"}</p>
                      <span className="rounded-full border border-line bg-muted/10 px-2 py-0.2 text-[10px] font-bold uppercase tracking-wider text-muted">
                        {inv.kind}
                      </span>
                    </div>
                    <p className="text-xs text-muted">
                      {inv.docDate} {inv.dueDate ? `· Due: ${inv.dueDate}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="font-display font-bold text-ink tabular-nums">
                    <Money cents={inv.grandCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                  </span>
                  <Pill tone={statusTone(inv.status)}>{inv.status}</Pill>
                  <span className="text-muted">→</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Panel>}

      {/* 4. Job financials and internal costs */}
      {data.profit && canViewCosts ? (
        <Panel title="Job Financials &amp; Margin">
          <p className="mb-3 text-xs text-muted">
            Estimated cost comes from the approved quote/BOM. Actual cost comes from job-linked expenses and purchases. Shared or unlinked purchases are excluded.
          </p>
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-line bg-background/50 p-3 text-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Billed</p>
              <p className="font-display text-lg font-extrabold text-ink tabular-nums"><Money cents={data.profit.revenueCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></p>
            </div>
            <div className="rounded-xl border border-sky-400/30 bg-sky-500/5 p-3 text-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">Estimated Cost</p>
              <p className="font-display text-lg font-extrabold text-ink tabular-nums"><Money cents={data.profit.estimatedCostCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></p>
            </div>
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/5 p-3 text-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">Actual Cost</p>
              <p className="font-display text-lg font-extrabold text-ink tabular-nums"><Money cents={data.profit.actualCostCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></p>
            </div>
            <div className="rounded-xl border border-line bg-background/50 p-3 text-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Profit After Combined Cost</p>
              <p className="font-display text-lg font-extrabold text-ink tabular-nums"><Money cents={data.profit.profitCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></p>
            </div>
          </div>
        </Panel>
      ) : null}

      {canViewCosts ? (
        <Panel title="Costs &amp; Expenses">
          {data.expenses.length > 0 && (
            <div className="mb-4 divide-y divide-line/50 rounded-xl border border-line overflow-hidden">
              {data.expenses.map((item) => (
                <div key={item.id} className="flex items-center justify-between px-4 py-3 text-sm">
                  <div>
                    <p className="font-medium text-ink">{item.category}</p>
                    {item.description && <p className="text-xs text-muted">{item.description}</p>}
                    <p className="text-xs text-muted">{item.spentOn}</p>
                  </div>
                  <span className="font-semibold tabular-nums"><Money cents={item.amountCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></span>
                </div>
              ))}
            </div>
          )}
          {canEditCosts ? (
            <div className="rounded-xl border border-dashed border-line p-3 grid gap-2">
              <p className="text-xs font-semibold text-muted">Log an expense</p>
              <div className="flex flex-wrap gap-2">
                <TextInput className="min-w-32 flex-1" placeholder="Category (e.g. Materials, Labour)" value={category} onChange={(e) => setCategory(e.target.value)} />
                <TextInput className="min-w-32 flex-1" placeholder="Description (optional)" value={costDesc} onChange={(e) => setCostDesc(e.target.value)} />
                <TextInput className="max-w-36" placeholder={`Amount ${ws?.company.currencyCode ?? "KES"}`} value={cost} onChange={(e) => setCost(e.target.value)} inputMode="decimal" />
                <Button variant="ghost"
                  onClick={() => void run("Cost saved", () => addExpense({ data: { jobId, category, description: costDesc.trim() || undefined, amountCents: parseKes(cost) ?? 0, spentOn: todayNairobi() } }).then((next) => { setData(next); setCost(""); setCostDesc(""); }))}>
                  Add cost
                </Button>
              </div>
            </div>
          ) : <p className="text-xs text-muted">Only the Boss can add or change internal costs.</p>}
        </Panel>
      ) : null}

      <AttachmentsPanel entity="job" entityId={jobId} />
    </div>
  );
}

// ─── Deliveries list page ─────────────────────────────────────────────────────

export function DeliveriesPage() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listDeliveries>> | null>(null);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("open");
  const [viewMode, setViewMode] = useViewMode("deliveries", "linear");

  const load = () => {
    listDeliveries().then(setRows).catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load deliveries"));
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = rows?.filter((n) => {
    if (statusFilter === "open") return !["signed", "void"].includes(n.status);
    if (statusFilter === "transit") return n.status === "in_transit" || n.status === "dispatched";
    if (statusFilter === "signed") return n.status === "signed";
    return true;
  }) ?? [];

  return (
    <div className="grid gap-4">
      <PageTitle title="Delivery Notes" onRefresh={load}>
        <Button variant="gold" onClick={() => navigate({ to: "/deliveries/$deliveryId", params: { deliveryId: "new" } })}>
          <Plus className="size-4" /> New Delivery Note
        </Button>
      </PageTitle>

      <div className="flex gap-1.5 flex-wrap items-center">
        {[
          { key: "open", label: "📋 Open" },
          { key: "transit", label: "🚚 In Transit" },
          { key: "signed", label: "✅ Signed" },
          { key: "all", label: "All" },
        ].map((f) => (
          <button key={f.key} type="button" onClick={() => setStatusFilter(f.key)}
            className={["rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all", statusFilter === f.key ? "border-action/60 bg-action/10 text-action" : "border-line/60 bg-background/50 text-muted hover:border-action/30 hover:text-ink"].join(" ")}>
            {f.label}
          </button>
        ))}
        {rows && <span className="ml-1 self-center text-xs text-muted">{filtered.length} note{filtered.length !== 1 ? "s" : ""}</span>}
        <div className="ml-auto"><ViewToggle mode={viewMode} onChange={setViewMode} /></div>
      </div>
      {!rows ? (
        <Wait error={error} text="Loading delivery notes…" />
      ) : filtered.length === 0 ? (
        <Empty text={statusFilter === "open" ? "No open delivery notes. Create one with '+ New Delivery Note' above." : "No delivery notes match this filter."} />
      ) : viewMode === "linear" ? (
        <div className="grid gap-1.5">
          {filtered.map((note) => (
            <Link key={note.id} to="/deliveries/$deliveryId" params={{ deliveryId: note.id }}
              className="group flex items-center justify-between gap-3 rounded-xl border border-line bg-card px-4 py-3 transition-all hover:border-action/40 hover:bg-paper/60">
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-base shrink-0">🚚</span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-black text-ink group-hover:text-action">{note.number}</span>
                    <Pill tone={statusTone(note.status)}>{note.status}</Pill>
                  </div>
                  <p className="text-xs text-muted truncate">{note.clientName}</p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-xs text-muted">{note.docDate}</p>
                {note.status === "signed" && <p className="text-[11px] text-emerald-600 font-semibold">✅ Signed</p>}
                {note.driverName && <p className="text-[11px] text-action font-semibold truncate max-w-24">{note.driverName}</p>}
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {filtered.map((note) => (
            <Link key={note.id} to="/deliveries/$deliveryId" params={{ deliveryId: note.id }}
              className="group block rounded-2xl border border-line bg-card p-4 shadow-2xs transition-all hover:border-action/40 hover:shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🚚</span>
                    <span className="font-display text-sm font-extrabold text-ink group-hover:text-action">{note.number}</span>
                    <Pill tone={statusTone(note.status)}>{note.status}</Pill>
                  </div>
                  <p className="mt-0.5 text-sm text-ink/80">{note.clientName}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                    {note.jobNumber ? <span>Job: {note.jobNumber}</span> : null}
                    <span>·</span>
                    <span>{note.docDate}</span>
                    {note.driverName ? (
                      <>
                        <span>·</span>
                        <span className="font-semibold text-action">
                          🚚 {note.driverName} {note.vehicleReg ? `(${note.vehicleReg})` : ""}
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>
                <span className="text-muted text-sm">→</span>
              </div>
              {note.status === "signed" && (
                <p className="mt-1.5 text-[11px] text-emerald-600 font-semibold flex items-center gap-1.5">
                  <span>✅ Signed by</span>
                  <span className="font-bold underline text-ink">{note.signedName || "Receiver"}</span>
                  {note.signedAt && (
                    <span className="text-muted">· {new Date(note.signedAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                  )}
                </p>
              )}
              {note.status === "in_transit" && <p className="mt-1.5 text-[11px] text-action font-semibold">🚚 Out for delivery / in transit</p>}
              {note.status === "dispatched" && <p className="mt-1.5 text-[11px] text-amber-600 font-semibold">📦 Dispatched with driver</p>}
              {note.status === "draft" && <p className="mt-1.5 text-[11px] text-muted/70">Draft — not yet issued to client</p>}
            </Link>
          ))}
        </div>
      )}

    </div>
  );
}


// ─── Dispatch & Driver Assignment Modal ───────────────────────────────────────

function DispatchModal({
  isOpen,
  onClose,
  deliveryId,
  initialData,
  onSuccess,
}: {
  isOpen: boolean;
  onClose: () => void;
  deliveryId: string;
  initialData: { driverName?: string; driverPhone?: string; vehicleReg?: string; status?: string };
  onSuccess: (updated: Awaited<ReturnType<typeof getDelivery>>) => void;
}) {
  const [driverName, setDriverName] = useState(initialData.driverName || "");
  const [driverPhone, setDriverPhone] = useState(initialData.driverPhone || "");
  const [vehicleReg, setVehicleReg] = useState(initialData.vehicleReg || "");
  const [status, setStatus] = useState(initialData.status || "dispatched");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDriverName(initialData.driverName || "");
      setDriverPhone(initialData.driverPhone || "");
      setVehicleReg(initialData.vehicleReg || "");
      setStatus(initialData.status || "dispatched");
    }
  }, [isOpen, initialData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await run("Dispatch updated", async () => {
      const updated = await updateDeliveryDispatch({
        data: {
          id: deliveryId,
          driverName: driverName.trim(),
          driverPhone: driverPhone.trim(),
          vehicleReg: vehicleReg.trim().toUpperCase(),
          status,
        },
      });
      onSuccess(updated);
      onClose();
    });
    setSaving(false);
  };

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title="Driver Dispatch & Transit Tracking">
      <form onSubmit={handleSave} className="grid gap-4">
        <Field label="Driver / Courier Name *">
          <TextInput
            value={driverName}
            onChange={(e) => setDriverName(e.target.value)}
            placeholder="e.g. Peter Otieno / Bodaboda Rider Alex"
            required
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Driver Phone Number">
            <TextInput
              value={driverPhone}
              onChange={(e) => setDriverPhone(e.target.value)}
              placeholder="e.g. 0712 345 678"
            />
          </Field>

          <Field label="Vehicle / Motorbike Reg">
            <TextInput
              value={vehicleReg}
              onChange={(e) => setVehicleReg(e.target.value.toUpperCase())}
              placeholder="e.g. KDA 456Z or Rider #12"
            />
          </Field>
        </div>

        <Field label="Transit Status">
          <Select value={status} onChange={(e) => setStatus(parseDeliveryStatus(e.target.value))}>
            <option value="draft">Draft</option>
            <option value="dispatched">Dispatched (Assigned to driver)</option>
            <option value="in_transit">In Transit (Out for delivery)</option>
            <option value="delivered">Delivered (Awaiting signature)</option>
            <option value="installed">Installed at Site</option>
            <option value="completed">Completed / Closed</option>
            <option value="failed">Failed / Not Completed</option>
            <option value="return_visit">Return Visit Required</option>
          </Select>
        </Field>

        <div className="pt-2 flex justify-end gap-2">
          <Button variant="ghost" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="gold" type="submit" disabled={saving || !driverName.trim()}>
            {saving ? "Saving…" : "Save Dispatch Details"}
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}

type EditableDeliveryLine = {
  id: string;
  sourceLineId?: string;
  description: string;
  qty: string;
  sectionId?: string;
  sectionTitle?: string;
};

export function DeliveryPage({ deliveryId }: { deliveryId: string }) {
  const { ws, error } = useWs();
  const permissions = ws?.effectivePermissions ?? ws?.role;
  const canWriteOperations =
    hasPermission(permissions, "write") && hasPermission(permissions, "viewOperations");
  const navigate = useNavigate();
  const isNew = deliveryId === "new";
  const [note, setNote] = useState<Awaited<ReturnType<typeof getDelivery>> | null>(null);
  const [name, setName] = useState("");
  const [sig, setSig] = useState("");
  const [stampData, setStampData] = useState("");
  const [err, setErr] = useState("");
  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [printOptions, setPrintOptions] = useState<Required<DocumentPrintOptions>>({ ...DEFAULT_DOC_PRINT_OPTIONS });

  // New Delivery Note state
  const [clients, setClients] = useState<Awaited<ReturnType<typeof listClients>>>([]);
  const [savedQuotes, setSavedQuotes] = useState<Awaited<ReturnType<typeof listQuotes>>>([]);
  const [jobs, setJobs] = useState<Awaited<ReturnType<typeof listJobs>>>([]);
  const [selectedQuoteId, setSelectedQuoteId] = useState("");
  const [selectedJobId, setSelectedJobId] = useState("");
  const [selectedClientId, setSelectedClientId] = useState("");
  const [newDivision, setNewDivision] = useState<"branding" | "signage">("branding");
  const [recipientName, setRecipientName] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [lpoNumber, setLpoNumber] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [vehicleReg, setVehicleReg] = useState("");
  const [newLines, setNewLines] = useState<EditableDeliveryLine[]>([]);
  const [creating, setCreating] = useState(false);
  const [newPreparedBy, setNewPreparedBy] = useState(ws?.userName ?? "");
  const [newApprovedByName, setNewApprovedByName] = useState("");

  useEffect(() => {
    if (isNew && !newPreparedBy && ws?.userName) setNewPreparedBy(ws.userName);
  }, [isNew, newPreparedBy, ws?.userName]);

  useEffect(() => {
    if (isNew) {
      listClients({ data: "" }).then(setClients).catch(() => undefined);
      listQuotes().then(setSavedQuotes).catch(() => undefined);
      listJobs().then(setJobs).catch(() => undefined);
      return;
    }
    getDelivery({ data: deliveryId })
      .then((loaded) => {
        setNote(loaded);
        setPrintOptions((current) => ({
          ...current,
          preparedBy: loaded.preparedBy ?? "",
          approvedByName: loaded.approvedByName ?? "",
        }));
      })
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : "Not found"));
  }, [deliveryId, isNew]);

  const handleExtractFromQuote = async (quoteId: string) => {
    setSelectedQuoteId(quoteId);
    setSelectedJobId("");
    if (!quoteId) return;
    try {
      const res = await getQuote({ data: quoteId });
      const q = res.quote;
      setSelectedClientId(q.clientId);
      setNewDivision(q.division);
      if (q.clientRef) setLpoNumber(q.clientRef);
      const quoteLines = q.lines
        .filter((l) => {
          const summaryLine = q.totals.lines.find((t) => t.id === l.id);
          return summaryLine ? summaryLine.included : true;
        })
        .map((l) => ({
          id: crypto.randomUUID(),
          sourceLineId: l.id,
          description: l.spec ? `${l.description} (${l.spec})` : l.description,
          qty: String(l.qtyMilli / 1000),
          sectionId: l.sectionTitle ? `sec-${l.sectionTitle}` : undefined,
          sectionTitle: l.sectionTitle || undefined,
        }));
      if (quoteLines.length > 0) setNewLines(quoteLines);
      const cl = clients.find((c) => c.id === q.clientId);
      if (cl) {
        setRecipientName(cl.primaryContactName || cl.name);
        setDeliveryAddress(cl.physicalAddress || cl.town || "");
      }
    } catch {
      // Fallback
    }
  };

  const handleExtractFromJob = async (jobId: string) => {
    setSelectedJobId(jobId);
    setSelectedQuoteId("");
    if (!jobId) return;
    try {
      const res = await getJob({ data: jobId });
      const j = res.job;
      setSelectedClientId(j.clientId);
      setNewDivision(j.division);
      if (j.lpoNumber) setLpoNumber(j.lpoNumber);
      const cl = clients.find((c) => c.id === j.clientId);
      if (cl) {
        setRecipientName(cl.primaryContactName || cl.name);
        setDeliveryAddress(cl.physicalAddress || cl.town || "");
      }
      if (j.quoteId) {
        const remainingLines = res.remaining
          .filter((line) => line.qtyMilli > 0)
          .map((line) => ({
            id: crypto.randomUUID(),
            sourceLineId: line.sourceLineId,
            description: line.description,
            qty: String(line.qtyMilli / 1000),
            sectionId: line.sectionTitle ? `sec-${line.sectionTitle}` : undefined,
            sectionTitle: line.sectionTitle || undefined,
          }));
        setNewLines(remainingLines);
        return;
      }
      setNewLines([{ id: crypto.randomUUID(), description: j.title, qty: "1" }]);
    } catch {
      // Fallback
    }
  };

  const handleCreateDirect = async () => {
    if (!selectedClientId) {
      alert("Please choose a client.");
      return;
    }
    const validLines = newLines
      .filter((l) => l.description.trim())
      .map((l) => ({
        sourceLineId: l.sourceLineId,
        description: l.description.trim(),
        qtyMilli: Math.round((Number(l.qty) || 1) * 1000),
        sectionTitle: l.sectionTitle?.trim() || undefined,
      }));
    if (validLines.length === 0) {
      alert("Please add at least one item to deliver.");
      return;
    }
    setCreating(true);
    try {
      await run("Delivery note created", async () => {
        const deliveryData = {
          recipientName: recipientName.trim(),
          deliveryAddress: deliveryAddress.trim(),
          driverName: driverName.trim(),
          driverPhone: driverPhone.trim(),
          vehicleReg: vehicleReg.trim().toUpperCase(),
          preparedBy: newPreparedBy.trim(),
          approvedByName: newApprovedByName.trim(),
        };
        const created = selectedQuoteId
          ? await createDeliveryFromQuote({
              data: {
                quoteId: selectedQuoteId,
                lpoNumber: lpoNumber.trim(),
                ...deliveryData,
                lines: validLines.map((line) => ({
                  sourceLineId: line.sourceLineId ?? "",
                  qtyMilli: line.qtyMilli,
                })),
              },
            })
          : await createDirectDelivery({
              data: {
                clientId: selectedClientId,
                division: newDivision,
                jobId: selectedJobId || undefined,
                recipientName: recipientName.trim(),
                deliveryAddress: deliveryAddress.trim(),
                lpoNumber: lpoNumber.trim(),
                driverName: driverName.trim(),
                driverPhone: driverPhone.trim(),
                vehicleReg: vehicleReg.trim().toUpperCase(),
                lines: validLines,
              },
            });
        navigate({ to: "/deliveries/$deliveryId", params: { deliveryId: created.id } });
      });
    } finally {
      setCreating(false);
    }
  };

  if (!ws) return <Wait error={error || err} text="Loading workspace…" />;

  if (isNew) {
    const selectedClient = clients.find((c) => c.id === selectedClientId);
    const addGroup = () => {
      const sid = `sec-${crypto.randomUUID()}`;
      setNewLines((prev) => [...prev, { id: crypto.randomUUID(), description: "", qty: "1", sectionId: sid, sectionTitle: "" }]);
    };
    const addSolo = () => {
      setNewLines((prev) => [...prev, { id: crypto.randomUUID(), description: "", qty: "1" }]);
    };
    const updateLine = (id: string, patch: Partial<EditableDeliveryLine>) => {
      setNewLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    };
    const removeLine = (id: string) => {
      setNewLines((prev) => prev.filter((l) => l.id !== id));
    };

    type DNGroup = { sectionId: string | null; sectionTitle: string; items: EditableDeliveryLine[] };
    const groups: DNGroup[] = [];
    let curr: DNGroup | null = null;
    for (const line of newLines) {
      const isSection = Boolean(line.sectionId || line.sectionTitle?.trim());
      const key = isSection ? (line.sectionId || `sec-${line.sectionTitle!.trim()}`) : null;
      if (!curr || curr.sectionId !== key) {
        curr = { sectionId: key, sectionTitle: line.sectionTitle || "", items: [] };
        groups.push(curr);
      }
      curr.items.push(line);
    }

    return (
      <div className="grid gap-4 pb-16">
        {/* Layer 0: Sticky Navigation & Create Action */}
        <StickyDetailBar
          backTo="/deliveries"
          backLabel="Deliveries"
          title="New Delivery Note"
          subtitle={`${divisionDisplayName(newDivision, ws.company)}${selectedClient ? ` · ${selectedClient.name}` : ""}`}
        >
          <Button
            variant="gold"
            disabled={creating}
            onClick={() => void handleCreateDirect()}
            className="h-9 text-xs px-3.5 font-bold"
          >
            💾 {creating ? "Creating…" : "Create Delivery Note"}
          </Button>
        </StickyDetailBar>

        {/* Layer 1: Speed-up Pickers */}
        {(savedQuotes.length > 0 || jobs.length > 0) && (
          <div className="grid gap-3 sm:grid-cols-2">
            {savedQuotes.length > 0 && (
              <div className="rounded-2xl border border-action/30 bg-action/5 p-4 flex flex-col justify-between gap-2.5">
                <div>
                  <p className="text-xs font-bold text-action">📄 Speed up — import from a Quotation</p>
                  <p className="text-[11px] text-muted">
                    Auto-fills client, LPO ref, delivery site, and sectioned items
                  </p>
                </div>
                <Select
                  className="w-full text-xs"
                  value={selectedQuoteId}
                  onChange={(e) => void handleExtractFromQuote(e.target.value)}
                >
                  <option value="">Choose a quotation…</option>
                  {savedQuotes.filter((q) => !q.isTemplate).map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.number || "Draft"} · {q.clientName || "Client"} · {q.projectTitle || "Quotation"}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            {jobs.length > 0 && (
              <div className="rounded-2xl border border-action/30 bg-action/5 p-4 flex flex-col justify-between gap-2.5">
                <div>
                  <p className="text-xs font-bold text-action">📋 Speed up — import from a Production Job</p>
                  <p className="text-[11px] text-muted">
                    Pull client, LPO ref, site address &amp; deliverables from an active job
                  </p>
                </div>
                <Select
                  className="w-full text-xs"
                  value={selectedJobId}
                  onChange={(e) => void handleExtractFromJob(e.target.value)}
                >
                  <option value="">Choose a production job…</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.number} · {j.clientName || "Client"} · {j.title}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>
        )}

        {/* Layer 2: Delivery Header & Dispatch Details */}
        <Panel>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Division / Brand">
              <div className="flex items-center gap-2.5">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card p-1.5 shadow-2xs">
                  <img
                    src={newDivision === "signage" ? "/brand/signage-dark.png" : "/brand/branding-dark.png"}
                    alt={divisionDisplayName(newDivision, ws?.company)}
                    className="theme-light-only max-h-full max-w-full object-contain"
                  />
                  <img
                    src={newDivision === "signage" ? "/brand/signage-light.png" : "/brand/branding-light.png"}
                    alt={divisionDisplayName(newDivision, ws?.company)}
                    className="theme-dark-only max-h-full max-w-full object-contain"
                  />
                </div>
                <Select
                  className="flex-1"
                  value={newDivision}
                  onChange={(e) => setNewDivision(e.target.value as "branding" | "signage")}
                >
                  <option value="branding">{divisionDisplayName("branding", ws.company)} (Apparel, Promo, Print)</option>
                  <option value="signage">{divisionDisplayName("signage", ws.company)} (3D, LED, Boards, Outdoor)</option>
                </Select>
              </div>
            </Field>

            <Field label="Client *">
              <Select
                value={selectedClientId}
                onChange={(e) => {
                  const cid = e.target.value;
                  setSelectedClientId(cid);
                  const cl = clients.find((c) => c.id === cid);
                  if (cl) {
                    if (!recipientName) setRecipientName(cl.primaryContactName || cl.name);
                    if (!deliveryAddress) setDeliveryAddress(cl.physicalAddress || cl.town || "");
                  }
                }}
              >
                <option value="">— Choose client —</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.primaryPhone ? `(${c.primaryPhone})` : ""}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Recipient / Attention Person">
              <TextInput
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="e.g. Faith Mwangi (Site Supervisor)"
              />
            </Field>

            <Field label="Delivery Site / Physical Address">
              <TextInput
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="e.g. Westlands Office, 4th Floor"
              />
            </Field>

            <Field label="LPO No. (Client's Purchase Order Ref)">
              <TextInput
                value={lpoNumber}
                onChange={(e) => setLpoNumber(e.target.value)}
                placeholder="e.g. LPO-8924 / RFQ ref"
              />
            </Field>

            <div className="sm:col-span-2 rounded-xl border border-line/70 bg-background/40 p-3.5 space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                🚚 Dispatch &amp; Driver Details (Optional)
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Driver / Rider Name">
                  <TextInput
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    placeholder="e.g. Samuel Karanji"
                  />
                </Field>
                <Field label="Driver Phone">
                  <TextInput
                    value={driverPhone}
                    onChange={(e) => setDriverPhone(e.target.value)}
                    placeholder="e.g. 0722 000 000"
                  />
                </Field>
                <Field label="Vehicle / Plate #">
                  <TextInput
                    value={vehicleReg}
                    onChange={(e) => setVehicleReg(e.target.value)}
                    placeholder="e.g. KDA 123A"
                  />
                </Field>
              </div>
            </div>
            <DocumentSignoffFields
              preparedBy={newPreparedBy}
              approvedByName={newApprovedByName}
              onChange={(field, value) =>
                field === "preparedBy" ? setNewPreparedBy(value) : setNewApprovedByName(value)
              }
            />
          </div>
        </Panel>

        {/* Layer 3: Items to Deliver (Full-width Section Groups & Solo Items) */}
        <Panel title={`Items to Deliver (${newLines.length})`}>
          {newLines.length === 0 ? (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl border-2 border-action/40 bg-action/[0.04] p-4 shadow-xs">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-xl bg-action text-black text-base font-black shrink-0 shadow-2xs">
                  ⚡
                </span>
                <div>
                  <p className="text-sm font-extrabold text-ink">
                    {newDivision === "signage" ? "Add Deliverable Package or Solo Item:" : "Add Merchandise / Uniform Kit or Solo Item:"}
                  </p>
                  <p className="text-xs text-muted">
                    {newDivision === "signage"
                      ? "Choose Deliverable Package to group signage pieces, or Solo Item for single deliveries."
                      : "Choose Package Group to bundle uniform sets or event kits, or Solo Item for standalone items."}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={addGroup}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl bg-action text-black font-black px-3.5 py-2 text-xs hover:bg-action/90 shadow-2xs transition-all cursor-pointer"
                >
                  <span>📑</span>
                  <span>{newDivision === "signage" ? "+ Deliverable Package" : "+ Package Group (Kit)"}</span>
                </button>
                <button
                  type="button"
                  onClick={addSolo}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl border border-line bg-card text-ink font-bold px-3.5 py-2 text-xs hover:border-action/50 transition-all cursor-pointer shadow-2xs"
                >
                  <span>📦</span>
                  <span>+ Solo / Standalone Item</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-3">
              {groups.map((group, groupIdx) => {
                const renderItemRow = (line: EditableDeliveryLine, placeholder: string) => (
                  <div key={line.id} className="rounded-xl border border-line bg-card p-3.5 shadow-2xs">
                    <div className="grid gap-3 sm:grid-cols-12 items-end">
                      <div className="sm:col-span-9">
                        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                          Item Description &amp; Spec
                        </label>
                        <TextInput
                          value={line.description}
                          onChange={(e) => updateLine(line.id, { description: e.target.value })}
                          placeholder={placeholder}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                          Qty
                        </label>
                        <TextInput
                          type="number"
                          min="1"
                          value={line.qty}
                          onChange={(e) => updateLine(line.id, { qty: e.target.value })}
                          placeholder="1"
                        />
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeLine(line.id)}
                          className="text-muted hover:text-danger p-2 rounded-lg hover:bg-danger/10 cursor-pointer"
                          title="Remove item"
                        >
                          <X className="size-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );

                if (!group.sectionId) {
                  return (
                    <div key={`dn-solo-${groupIdx}`} className="grid gap-2">
                      {group.items.map((line) => renderItemRow(line, "Item description, size, colour…"))}
                    </div>
                  );
                }

                return (
                  <div
                    key={`dn-group-${group.sectionId}`}
                    className="rounded-2xl border-2 border-action/40 bg-action/[0.04] p-4 space-y-3 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-action/20">
                      <div className="flex items-center gap-2">
                        <span className="flex size-6 items-center justify-center rounded-lg bg-action text-black font-black text-xs shrink-0 shadow-2xs">
                          §
                        </span>
                        <span className="text-xs font-black uppercase tracking-wider text-action">
                          {newDivision === "signage" ? "Deliverable Package" : "Kit Group"} {groupIdx + 1}
                        </span>
                        <span className="rounded-full bg-action/15 px-2 py-0.5 text-[10px] font-bold text-action">
                          {group.items.length} {group.items.length === 1 ? "item" : "items"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setNewLines((prev) =>
                              prev.map((l) => ((l.sectionId || (l.sectionTitle?.trim() ? `sec-${l.sectionTitle.trim()}` : null)) === group.sectionId ? { ...l, sectionId: undefined, sectionTitle: undefined } : l)),
                            )
                          }
                          className="text-xs text-muted hover:text-ink px-2 py-0.5 rounded-lg border border-line bg-card transition-colors cursor-pointer"
                        >
                          Ungroup
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setNewLines((prev) => prev.filter((l) => (l.sectionId || (l.sectionTitle?.trim() ? `sec-${l.sectionTitle.trim()}` : null)) !== group.sectionId))
                          }
                          className="text-xs text-red-600 hover:text-red-700 hover:bg-red-500/10 px-2 py-0.5 rounded-lg border border-red-500/30 bg-card transition-colors cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">
                        Package / Section Name
                      </label>
                      <TextInput
                        value={group.sectionTitle}
                        placeholder={
                          newDivision === "signage"
                            ? "e.g. Fascia Signage, Pylon Sign, 3D Letter Box"
                            : "e.g. Staff Uniform Kit, Event Welcome Pack"
                        }
                        onChange={(e) => {
                          const nextTitle = e.target.value;
                          setNewLines((prev) =>
                            prev.map((r) => ((r.sectionId || (r.sectionTitle?.trim() ? `sec-${r.sectionTitle.trim()}` : null)) === group.sectionId ? { ...r, sectionId: group.sectionId!, sectionTitle: nextTitle } : r)),
                          );
                        }}
                        className="w-full text-sm font-bold bg-background/90"
                      />
                    </div>

                    <div className="grid gap-2 pl-0 sm:pl-2">
                      {group.items.map((line) => renderItemRow(line, "Component description…"))}
                      <div className="pt-1.5 flex items-center justify-center border-t border-action/20">
                        <button
                          type="button"
                          onClick={() =>
                            setNewLines((prev) => [
                              ...prev,
                              { id: crypto.randomUUID(), description: "", qty: "1", sectionId: group.sectionId!, sectionTitle: group.sectionTitle },
                            ])
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold text-muted hover:text-action hover:bg-action/10 transition-all cursor-pointer"
                        >
                          <span>+ Add item to this package</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={addGroup}
                  className="w-full sm:flex-1 flex items-center justify-center gap-2 rounded-xl border border-dashed border-action/60 bg-action/5 hover:bg-action/15 py-2.5 px-4 text-xs font-extrabold text-action transition-all cursor-pointer shadow-2xs"
                >
                  <span>📑</span>
                  <span>+ Add Deliverable Section Group</span>
                </button>
                <button
                  type="button"
                  onClick={addSolo}
                  className="w-full sm:flex-1 flex items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-card hover:border-action/40 hover:text-ink py-2.5 px-4 text-xs font-bold text-muted transition-all cursor-pointer shadow-2xs"
                >
                  <span>📦</span>
                  <span>+ Add Solo / Standalone Item</span>
                </button>
              </div>
            </div>
          )}
        </Panel>
      </div>
    );
  }

  if (!note) return <Wait error={error || err} text="Opening the delivery note…" />;

  const isSigned = note.status === "signed";
  const driverPhoneClean = (note.driverPhone || "").replace(/[^0-9]/g, "");
  const waDriverPhone = driverPhoneClean.startsWith("0") ? `254${driverPhoneClean.slice(1)}` : driverPhoneClean;

  return (
    <div className="grid gap-4">
      {/* First Header: Document Identity & Lifecycle */}
      <StickyDetailBar
        backTo="/deliveries"
        backLabel="Deliveries"
        title={note.number || "Delivery Note"}
        subtitle={note.clientName}
        badge={<Pill tone={statusTone(note.status)}>{note.status}</Pill>}
      >
        {note.sourceQuoteId ? (
          <Link
            to="/quotes/$quoteId"
            params={{ quoteId: note.sourceQuoteId }}
            className="inline-flex items-center gap-1 rounded-xl border border-line bg-card px-3 py-1.5 text-xs font-bold text-ink hover:border-action hover:text-action transition-all shadow-2xs"
          >
            Quote {note.sourceQuoteNumber || "source"}
          </Link>
        ) : null}
        {canWriteOperations && note.status === "draft" && (
          <Button variant="ghost" onClick={() => setShowDeleteModal(true)}>
            <Trash2 className="size-3.5" /> Delete Draft
          </Button>
        )}
        {note.status === "draft" && (
          <Button onClick={() => void run("Issued", () => saveDelivery({ data: { ...note, issue: true } }).then(setNote))}>
            Issue
          </Button>
        )}
        <Button variant="ghost" onClick={() => setShowDispatchModal(true)}>
          🚚 {note.driverName ? "Update Driver" : "Assign Driver"}
        </Button>
        {note.status === "dispatched" && (
          <Button
            variant="primary"
            onClick={() =>
              void run("In Transit", () =>
                updateDeliveryDispatch({ data: { id: note.id, status: "in_transit" } }).then(setNote)
              )
            }
          >
            Mark In Transit
          </Button>
        )}
        {note.status === "in_transit" && (
          <Button
            variant="primary"
            onClick={() =>
              void run("Delivered", () =>
                updateDeliveryDispatch({ data: { id: note.id, status: "delivered" } }).then(setNote)
              )
            }
          >
            ✓ Mark Delivered
          </Button>
        )}
        {["delivered", "signed"].includes(note.status) && (
          <>
            <Button
              variant="primary"
              onClick={() =>
                void run("Installation recorded", () =>
                  updateDeliveryDispatch({ data: { id: note.id, status: "installed" } }).then(setNote)
                )
              }
            >
              ✓ Mark Installed
            </Button>
            <Button
              variant="ghost"
              onClick={() =>
                void run("Return visit recorded", () =>
                  updateDeliveryDispatch({ data: { id: note.id, status: "return_visit" } }).then(setNote)
                )
              }
            >
              ↩ Return Visit
            </Button>
          </>
        )}
        {["installed", "delivered", "signed"].includes(note.status) && (
          <Button
            variant="ghost"
            onClick={() =>
              void run("Completion recorded", () =>
                updateDeliveryDispatch({ data: { id: note.id, status: "completed" } }).then(setNote)
              )
            }
          >
            Close / Completed
          </Button>
        )}
      </StickyDetailBar>

      {/* Second Header: Document Output & Workflow Toolbar */}
      <div className="no-print sticky top-[52px] z-20 -mx-4 flex flex-wrap items-center justify-between gap-2 border-b border-line/60 bg-card/95 px-4 py-2 backdrop-blur-md shadow-xs sm:-mx-6 sm:px-6">
        <span className="text-xs font-semibold text-muted">🚚 Delivery Note</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <PrintOptionsDropdown
            options={printOptions}
            onChange={setPrintOptions}
            fields={["showAuthorityStamp", "showCustomerStamp", "showPreparedBy", "showApprovedBy"]}
          />
          <SaveDropdown
            onSavePdf={() => triggerSavePdf()}
            onSaveWord={() =>
              void downloadDocumentDocx({
                docTitle: "Delivery Note",
                docNumber: note.number || "Draft",
                company: ws.company,
                clientName: note.clientName,
                meta: [
                  ["Date", note.docDate],
                  ["Status", note.status],
                  ["Recipient", note.recipientName || "—"],
                  ["Address", note.deliveryAddress || "—"],
                  ...(printOptions.showPreparedBy ? [["Prepared by", printOptions.preparedBy || "—"] as [string, string]] : []),
                  ...(printOptions.showApprovedBy ? [["Approved by", printOptions.approvedByName || "—"] as [string, string]] : []),
                ],
                columns: ["No.", "Description", "Delivered Qty", "Ordered Qty"],
                rows: note.lines.map((l, idx) => [
                  String(idx + 1),
                  l.description,
                  String(l.qtyMilli / 1000),
                  String(l.orderedMilli / 1000),
                ]),
              })
            }
          />
          <GenerateDropdown
            options={
              note.clientId
                ? [
                    {
                      id: "invoice",
                      icon: "🧾",
                      label: "Invoice",
                      description: "Bill client for this delivery",
                      onClick: () =>
                        void run("Creating Invoice", async () => {
                          const res = await createInvoice({
                            data: {
                              jobId: note.jobId || undefined,
                              clientId: note.clientId,
                              division: note.division,
                            },
                          });
                          navigate({ to: "/invoices/$invoiceId", params: { invoiceId: res.invoice.id } });
                        }),
                    },
                  ]
                : []
            }
          />
          <CopyLinkButton kind="delivery" docId={note.id} title={`Delivery ${note.number}`} />
          <SendDialog
            kind="delivery"
            entity="delivery"
            docId={note.id}
            title={`Delivery ${note.number}`}
            clientId={note.clientId}
          />
        </div>
      </div>

      {/* Driver Dispatch Status Banner */}
      {note.driverName ? (
        <div className="no-print rounded-2xl border border-line bg-card p-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-2xl">🚚</span>
              <div>
                <p className="font-display font-extrabold text-ink text-sm sm:text-base">
                  Dispatched Driver: {note.driverName}
                  {note.vehicleReg ? <span className="ml-1 text-muted font-mono font-medium">({note.vehicleReg})</span> : null}
                </p>
                <div className="flex items-center gap-2 mt-0.5 text-xs text-muted">
                  <span>Status: <strong className="text-action capitalize">{note.status}</strong></span>
                  {note.dispatchedAt ? <span>· Dispatched: {note.dispatchedAt.slice(0, 16).replace("T", " ")}</span> : null}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {note.driverPhone ? (
                <>
                  <a
                    href={`tel:${note.driverPhone}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-background/50 px-3 py-1.5 text-xs font-bold text-ink hover:border-action/40 transition-all"
                  >
                    📞 Call {note.driverPhone}
                  </a>
                  <a
                    href={`https://wa.me/${waDriverPhone}?text=${encodeURIComponent(`Hello ${note.driverName}, regarding Touchline Delivery Note ${note.number} for ${note.clientName || ""}:`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400 transition-all"
                  >
                    💬 WhatsApp Driver
                  </a>
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* Signed Handover Proof Banner */}
      {isSigned ? (
        <div className="no-print rounded-2xl border-2 border-emerald-500/40 bg-emerald-50/80 dark:bg-emerald-950/30 p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-3xl">✅</span>
              <div>
                <p className="font-display font-black text-emerald-800 dark:text-emerald-300 text-sm sm:text-base">
                  Officially Signed &amp; Acknowledged Delivery Handover
                </p>
                <p className="text-xs text-muted mt-0.5">
                  Received by: <strong className="text-ink">{note.signedName}</strong>
                  {note.receiverTitle ? <span> ({note.receiverTitle})</span> : null}
                  {note.signedAt ? <span> · {new Date(note.signedAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })}</span> : null}
                </p>
                {note.goodsCondition ? (
                  <p className="text-xs text-ink/80 mt-1 bg-background/50 px-2 py-1 rounded border border-line">
                    <span className="font-semibold text-muted">Condition Notes:</span> {note.goodsCondition}
                  </p>
                ) : null}
              </div>
            </div>
            {/* Signed-state banner without duplicate Save PDF button */}
          </div>
        </div>
      ) : null}

      <DocumentSignoffFields
        preparedBy={printOptions.preparedBy}
        approvedByName={printOptions.approvedByName}
        onChange={(field, value) =>
          setPrintOptions((current) => ({ ...current, [field]: value }))
        }
        onSave={(field, value) =>
          void run("Document sign-off saved", () =>
            saveDelivery({
              data: field === "preparedBy"
                ? { id: note.id, preparedBy: value }
                : { id: note.id, approvedByName: value },
            }).then(setNote)
          )
        }
        disabled={!canWriteOperations || note.status === "signed"}
      />

      <DeliveryPaper company={ws.company} note={note} printOptions={printOptions} />

      {!isSigned ? (
        <Panel title="In-Office Customer Sign-off">
          <p className="text-xs text-muted mb-3">
            Have the customer sign on screen to officially acknowledge receipt of goods.
          </p>
          <Field label="Received by (Full Name &amp; Title) *">
            <TextInput
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. John Doe (Procurement / Reception)"
            />
          </Field>
          <div className="mt-3">
            <label className="block text-xs font-semibold text-muted mb-1">
              Digital Signature *
            </label>
            <SignatureCanvas value={sig} onChange={setSig} />
          </div>
          <div className="mt-3">
            <StampUploadField
              value={stampData}
              onChange={setStampData}
              label="Recipient Company Stamp (optional)"
              hint="Upload the company rubber stamp, seal, or logo from device files or take a photo. It autofits cleanly onto the delivery note."
            />
          </div>
          <div className="mt-4">
            <Button
              variant="gold"
              disabled={!name.trim() || !sig}
              onClick={() =>
                void run("Signed", () =>
                  signDelivery({ data: { id: note.id, signedName: name, signatureData: sig, stampData: stampData || undefined } }).then(setNote)
                )
              }
            >
              ✓ Confirm Signature &amp; Acknowledge Delivery
            </Button>
          </div>
        </Panel>
      ) : null}

      <AttachmentsPanel entity="delivery" entityId={note.id} />

      <ConfirmDeleteDialog
        isOpen={showDeleteModal}
        title={`Delete Draft Delivery Note ${note.number}?`}
        message="This unissued delivery note will be permanently removed. It cannot be recovered."
        confirmWord={note.number || "DELETE"}
        warningDetails={[
          "Only unsigned, undispatched drafts without attachments or share links can be deleted.",
          "Any reserved quotation quantities will be released.",
        ]}
        loading={deleteLoading}
        onConfirm={async () => {
          setDeleteLoading(true);
          try {
            await run("Draft delivery note deleted", async () => {
              await deleteDraftDelivery({ data: note.id });
              navigate({ to: "/deliveries" });
            });
          } finally {
            setDeleteLoading(false);
          }
        }}
        onCancel={() => setShowDeleteModal(false)}
      />

      <DispatchModal
        isOpen={showDispatchModal}
        onClose={() => setShowDispatchModal(false)}
        deliveryId={note.id}
        initialData={{
          driverName: note.driverName,
          driverPhone: note.driverPhone,
          vehicleReg: note.vehicleReg,
          status: note.status,
        }}
        onSuccess={setNote}
      />
    </div>
  );
}

// ─── Job Cards (Workshop & Field Sign-off) ──────────────────────────────────

export function JobCardsPage() {
  const navigate = useNavigate();
  const { ws } = useWs();
  const permissions = ws?.effectivePermissions ?? ws?.role;
  const canWriteOperations =
    hasPermission(permissions, "write") && hasPermission(permissions, "viewOperations");
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listJobCards>> | null>(null);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [divisionFilter, setDivisionFilter] = useState<"all" | "branding" | "signage">("all");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useViewMode("job-cards", "grid");

  const load = () => {
    listJobCards()
      .then(setRows)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load job cards"));
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = (rows || []).filter((jc) => {
    if (statusFilter === "active" && (jc.status === "signed" || jc.status === "cancelled")) return false;
    if (statusFilter === "ready" && jc.status !== "ready") return false;
    if (statusFilter === "signed" && jc.status !== "signed") return false;
    if (divisionFilter !== "all" && jc.division !== divisionFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const match =
        (jc.number || "").toLowerCase().includes(q) ||
        (jc.clientTitle || "").toLowerCase().includes(q) ||
        (jc.clientName || "").toLowerCase().includes(q) ||
        (jc.jobNumber || "").toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  return (
    <div className="grid gap-4">
      <PageTitle title="Job Cards" onRefresh={load}>
        {canWriteOperations && <Button variant="gold" onClick={() => navigate({ to: "/job-cards/$jobCardId", params: { jobCardId: "new" } })}>
          <Plus className="size-4" /> New Job Card
        </Button>}
      </PageTitle>

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-line bg-card p-1">
            {[
              { key: "all", label: "All" },
              { key: "active", label: "In Progress" },
              { key: "ready", label: "Work Ready" },
              { key: "signed", label: "Signed" },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setStatusFilter(f.key)}
                className={[
                  "rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                  statusFilter === f.key ? "bg-action text-on-action" : "text-muted hover:text-ink",
                ].join(" ")}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="inline-flex rounded-xl border border-line bg-card p-1">
            {[
              { key: "all", label: "All Divisions" },
              { key: "branding", label: divisionDisplayName("branding", ws?.company) },
              { key: "signage", label: divisionDisplayName("signage", ws?.company) },
            ].map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => setDivisionFilter(d.key as "all" | "branding" | "signage")}
                className={[
                  "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                  divisionFilter === d.key ? "bg-action text-on-action" : "text-muted hover:text-ink",
                ].join(" ")}
              >
                {d.label}
              </button>
            ))}
          </div>
          {rows && (
            <span className="text-xs text-muted tabular-nums">
              {filtered.length} card{filtered.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="size-3.5 absolute left-3 top-2.5 text-muted pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search card #, client, job #…"
              className="w-full rounded-xl border border-line bg-card pl-8 pr-7 py-1.5 text-xs text-ink placeholder:text-muted/70 focus:border-gold focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-2 text-muted hover:text-ink cursor-pointer"
                aria-label="Clear search"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
          <ViewToggle mode={viewMode} onChange={setViewMode} />
        </div>
      </div>

      {!rows ? (
        <Wait error={error} text="Loading job cards…" />
      ) : filtered.length === 0 ? (
        <Empty
          text={
            statusFilter === "all"
              ? "No job cards created yet. Tap '+ New Job Card' above to start one."
              : "No job cards match this filter."
          }
        />
      ) : viewMode === "linear" ? (
        <div className="grid gap-1.5">
          {filtered.map((jc) => (
            <Link
              key={jc.id}
              to="/job-cards/$jobCardId"
              params={{ jobCardId: jc.id }}
              className="group flex items-center justify-between gap-3 rounded-xl border border-line bg-card px-4 py-3 transition-all hover:border-action/40 hover:bg-paper/60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-base shrink-0">🛠</span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-black text-action">{jc.number}</span>
                    <Pill tone={statusTone(jc.status)}>{jc.status}</Pill>
                  </div>
                  <p className="text-sm font-medium text-ink truncate">{jc.clientTitle}</p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                {jc.pricingMode === "with_prices"
                  ? <span className="font-mono text-xs font-bold text-ink"><Money cents={jc.grandCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></span>
                  : <span className="text-[10px] font-bold text-sky-700 dark:text-sky-300">Technical</span>}
                {jc.dateWorkReady && <p className="text-[11px] text-muted mt-0.5">{jc.dateWorkReady}</p>}
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((jc) => (
            <Link
              key={jc.id}
              to="/job-cards/$jobCardId"
              params={{ jobCardId: jc.id }}
              className="group block rounded-2xl border border-line bg-card p-4 shadow-2xs transition-all hover:border-action/40 hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-base">🛠</span>
                    <span className="font-mono text-sm font-black text-ink group-hover:text-action">
                      {jc.number}
                    </span>
                    <Pill tone={statusTone(jc.status)}>{jc.status}</Pill>
                  </div>
                  <h3 className="mt-1 font-semibold text-sm text-ink truncate">{jc.clientTitle}</h3>
                  <p className="text-xs text-muted">
                    Date: <span className="text-ink font-mono">{jc.docDate}</span>
                    {jc.jobNumber ? <span> · Job: {jc.jobNumber}</span> : null}
                  </p>
                </div>
                <div className="text-right">
                  {jc.pricingMode === "with_prices" ? (
                    <span className="font-mono text-xs font-bold text-action block">
                      <Money cents={jc.grandCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                    </span>
                  ) : (
                    <span className="rounded bg-sky-50 dark:bg-sky-950/40 text-[10px] font-bold text-sky-700 dark:text-sky-300 px-1.5 py-0.5">
                      Technical
                    </span>
                  )}
                </div>
              </div>

              {jc.dateWorkReady && (
                <div className="mt-2.5 flex items-center gap-1.5 text-xs text-muted bg-background/50 rounded-lg px-2.5 py-1 border border-line/60">
                  <Clock className="size-3 text-gold-deep" />
                  <span>Work Ready: <strong className="text-ink">{jc.dateWorkReady}</strong></span>
                </div>
              )}

              {jc.status === "signed" ? (
                <p className="mt-2 text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                  <span>✅ Approved by</span>
                  <span className="font-bold underline text-ink">{jc.clientName}</span>
                </p>
              ) : (
                <p className="mt-2 text-[11px] text-muted flex items-center gap-1">
                  <span>Rep:</span>
                  <span className="text-ink font-medium">{jc.companyRep || "Touchline Production"}</span>
                </p>
              )}
            </Link>
          ))}
        </div>
      )}

    </div>
  );
}

type EditableJobCardLine = {
  id: string;
  description: string;
  qty: string;
  unitPrice: string;
  sectionId?: string;
  sectionTitle?: string;
  siteName?: string;
  apparelBreakdown?: { size: string; color: string; qtyMilli: number }[];
  breakdownItems?: { id: string; name: string; qty: number; unit: string; unitPriceCents: number }[];
  showBom?: boolean;
};

const JC_BOM_CHIPS = [
  "Perspex",
  "Printing",
  "Cutting / CNC",
  "LED Lights",
  "F2 Adhesive",
  "Insulation",
  "Celluka",
  "Wire & Cabling",
  "Steel / RHS",
  "Vinyl",
  "Labour & Install",
];

function extractJobCardLinesFromQuote(q: Quotation): EditableJobCardLine[] {
  return q.lines.map((l) => {
    let desc = l.description;
    if (l.pricingType === "sqm" && l.widthMm && l.heightMm) {
      desc += ` [${l.widthMm}×${l.heightMm} mm]`;
    } else if (l.pricingType === "linear" && l.lengthMm) {
      desc += ` [${l.lengthMm} mm]`;
    }
    if (l.spec) desc += ` (${l.spec})`;
    return {
      id: crypto.randomUUID(),
      description: desc,
      qty: String(Math.max(1, Math.round(l.qtyMilli / 1000))),
      unitPrice: String((l.unitPriceCents || 0) / 100),
      sectionId: l.sectionTitle ? `sec-${l.sectionTitle}` : undefined,
      sectionTitle: l.sectionTitle || undefined,
      siteName: l.siteName || undefined,
      apparelBreakdown: l.apparel?.length ? l.apparel.map((variant) => ({ ...variant })) : undefined,
      breakdownItems: l.breakdownItems ? l.breakdownItems.map((b) => ({ ...b })) : undefined,
      showBom: Boolean(l.breakdownItems && l.breakdownItems.length > 0),
    };
  });
}

function JobCardLinesEditor({
  lines,
  setLines,
  division,
  pricingMode,
  currencyCode = "KES",
  currencySymbol = "",
}: {
  lines: EditableJobCardLine[];
  setLines: React.Dispatch<React.SetStateAction<EditableJobCardLine[]>>;
  division: "branding" | "signage";
  pricingMode: "with_prices" | "technical_no_prices";
  currencyCode?: string;
  currencySymbol?: string;
}) {
  const isTechnical = pricingMode === "technical_no_prices";

  const addGroup = () => {
    const sid = `sec-${crypto.randomUUID()}`;
    setLines((prev) => [
      ...prev,
      { id: crypto.randomUUID(), description: "", qty: "1", unitPrice: "0", sectionId: sid, sectionTitle: "" },
    ]);
  };

  const addSolo = () => {
    setLines((prev) => [...prev, { id: crypto.randomUUID(), description: "", qty: "1", unitPrice: "0" }]);
  };

  const addToGroup = (sectionId: string, sectionTitle: string) => {
    setLines((prev) => [
      ...prev,
      { id: crypto.randomUUID(), description: "", qty: "1", unitPrice: "0", sectionId, sectionTitle },
    ]);
  };

  const ungroup = (sectionId: string) => {
    setLines((prev) =>
      prev.map((l) =>
        (l.sectionId || (l.sectionTitle?.trim() ? `sec-${l.sectionTitle.trim()}` : null)) === sectionId
          ? { ...l, sectionId: undefined, sectionTitle: undefined }
          : l,
      ),
    );
  };

  const removeGroup = (sectionId: string) => {
    setLines((prev) =>
      prev.filter((l) => (l.sectionId || (l.sectionTitle?.trim() ? `sec-${l.sectionTitle.trim()}` : null)) !== sectionId),
    );
  };

  const removeLine = (id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
  };

  const updateLine = (id: string, patch: Partial<EditableJobCardLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const renderLineCard = (line: EditableJobCardLine, placeholder: string) => {
    const qtyNum = Math.max(1, Number(line.qty) || 1);
    const rateNum = Number(line.unitPrice) || 0;
    const lineTotalCents = Math.round(qtyNum * rateNum * 100);
    return (
      <div key={line.id} className="rounded-xl border border-line bg-card p-3.5 sm:p-4 shadow-2xs grid gap-3">
        <div className="grid gap-3 sm:grid-cols-12 items-end">
          <div className={isTechnical ? "sm:col-span-9" : "sm:col-span-6"}>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
              Description / Workshop Spec
            </label>
            <TextInput
              value={line.description}
              onChange={(e) => updateLine(line.id, { description: e.target.value })}
              placeholder={placeholder}
            />
            {line.apparelBreakdown && line.apparelBreakdown.length > 0 && (
              <p className="mt-1 text-[11px] text-muted">
                Apparel allocation: {line.apparelBreakdown.map((variant) =>
                  `${[variant.size, variant.color].filter(Boolean).join(" ")} × ${Math.round(variant.qtyMilli / 1000)}`,
                ).join(", ")}
              </p>
            )}
            <TextInput
              className="mt-1"
              value={line.siteName || ""}
              onChange={(event) => updateLine(line.id, { siteName: event.target.value || undefined })}
              placeholder="Optional site / branch"
              aria-label={`Site or branch for ${line.description || "job-card item"}`}
            />
          </div>
          <div className={isTechnical ? "sm:col-span-2" : "sm:col-span-2"}>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
              Qty
            </label>
            <TextInput
              type="number"
              min="1"
              value={line.qty}
              onChange={(e) => updateLine(line.id, { qty: e.target.value })}
              placeholder="1"
            />
          </div>
          {!isTechnical && (
            <>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Rate ({currencyCode})
                </label>
                <TextInput
                  type="number"
                  min="0"
                  value={line.unitPrice}
                  onChange={(e) => updateLine(line.id, { unitPrice: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div className="sm:col-span-2 flex items-center justify-between sm:flex-col sm:items-end sm:justify-end">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Line total</p>
                <p className={["font-display text-base font-black tabular-nums", lineTotalCents > 0 ? "text-ink" : "text-muted/40"].join(" ")}>
                  {lineTotalCents > 0 ? <Money cents={lineTotalCents} currencyCode={currencyCode} currencySymbol={currencySymbol} /> : <span>—</span>}
                </p>
              </div>
            </>
          )}
          {isTechnical && (
            <div className="sm:col-span-1 flex justify-end">
              <button
                type="button"
                onClick={() => removeLine(line.id)}
                className="text-muted hover:text-danger p-2 rounded-lg hover:bg-danger/10 cursor-pointer"
                title="Remove item"
              >
                <X className="size-4" />
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line/40">
          <button
            type="button"
            onClick={() => updateLine(line.id, { showBom: !line.showBom })}
            className={[
              "text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5",
              (line.breakdownItems && line.breakdownItems.length > 0) || line.showBom
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold"
                : "border-line/70 bg-background/50 text-muted hover:border-emerald-400/40 hover:text-emerald-600",
            ].join(" ")}
          >
            <span>🧩</span>
            <span>
              {line.breakdownItems?.length
                ? `Material Costing (${line.breakdownItems.length})`
                : line.showBom
                  ? "Hide Material Costing"
                  : "+ Add Material Costing"}
            </span>
          </button>
          {!isTechnical && (
            <button
              type="button"
              onClick={() => removeLine(line.id)}
              className="text-xs font-semibold text-muted hover:text-danger px-2 py-1 rounded-lg hover:bg-danger/10 cursor-pointer inline-flex items-center gap-1"
              title="Remove item"
            >
              <X className="size-3.5" />
              <span>Remove</span>
            </button>
          )}
        </div>

      {(line.showBom || (line.breakdownItems && line.breakdownItems.length > 0)) && (
        <div className="rounded-xl border border-action/25 bg-background/60 p-3.5 grid gap-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">🧩 Material Costing &amp; Steps</p>
          <div className="flex flex-wrap gap-1.5">
            {JC_BOM_CHIPS.map((chipName) => (
              <button
                key={chipName}
                type="button"
                onClick={() => {
                  const newItem = { id: crypto.randomUUID(), name: chipName, qty: 1, unit: "pcs", unitPriceCents: 0 };
                  updateLine(line.id, { breakdownItems: [...(line.breakdownItems || []), newItem] });
                }}
                className="rounded-full border border-line bg-background/80 px-2.5 py-0.5 text-[11px] font-semibold text-muted hover:bg-action/10 hover:text-action hover:border-action/30 cursor-pointer transition-colors"
              >
                + {chipName}
              </button>
            ))}
          </div>
          {(line.breakdownItems || []).map((item, bIdx) => (
            <div key={item.id} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={item.name}
                onChange={(e) => {
                  const next = [...(line.breakdownItems || [])];
                  next[bIdx] = { ...next[bIdx]!, name: e.target.value };
                  updateLine(line.id, { breakdownItems: next });
                }}
                placeholder="Material / step name"
                className="flex-1 min-w-[160px] rounded-lg border border-line bg-background px-2.5 py-1.5 text-xs text-ink placeholder:text-muted/50 focus:outline-none focus:ring-1 focus:ring-action/40"
              />
              <input
                type="number"
                value={item.qty}
                onChange={(e) => {
                  const next = [...(line.breakdownItems || [])];
                  next[bIdx] = { ...next[bIdx]!, qty: Number(e.target.value) || 0 };
                  updateLine(line.id, { breakdownItems: next });
                }}
                placeholder="Qty"
                className="w-16 rounded-lg border border-line bg-background px-2 py-1.5 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-action/40"
              />
              <input
                type="number"
                value={item.unitPriceCents / 100}
                onChange={(e) => {
                  const next = [...(line.breakdownItems || [])];
                  next[bIdx] = { ...next[bIdx]!, unitPriceCents: Math.round((Number(e.target.value) || 0) * 100) };
                  updateLine(line.id, { breakdownItems: next });
                }}
                placeholder="Unit cost"
                className="w-24 rounded-lg border border-line bg-background px-2 py-1.5 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-action/40"
              />
              <button
                type="button"
                onClick={() => {
                  const next = (line.breakdownItems || []).filter((_, i) => i !== bIdx);
                  updateLine(line.id, { breakdownItems: next });
                }}
                className="text-muted hover:text-danger text-xs p-1 cursor-pointer"
                title="Remove material"
              >
                ✕
              </button>
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                const newItem = { id: crypto.randomUUID(), name: "", qty: 1, unit: "pcs", unitPriceCents: 0 };
                updateLine(line.id, { breakdownItems: [...(line.breakdownItems || []), newItem] });
              }}
              className="rounded-lg border border-line bg-background/80 px-2.5 py-1 text-xs font-semibold text-action hover:bg-action/10 hover:border-action/30 cursor-pointer"
            >
              + Add Material / Step
            </button>
            {line.breakdownItems && line.breakdownItems.length > 0 && !isTechnical && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted">
                  Costing Subtotal:{" "}
                  <strong className="text-ink">
                    {formatCurrency(line.breakdownItems.reduce((acc, i) => acc + i.qty * i.unitPriceCents, 0), currencyCode, currencySymbol)}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const sumCents = (line.breakdownItems || []).reduce((acc, i) => acc + i.qty * i.unitPriceCents, 0);
                    updateLine(line.id, { unitPrice: String(sumCents / 100) });
                  }}
                  className="text-xs font-bold text-action border border-action/30 bg-action/5 rounded-lg px-2.5 py-1 hover:bg-action/15 transition-colors cursor-pointer"
                >
                  ✨ Set Unit Price from Costing
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
    );
  };

  if (lines.length === 0) {
    return (
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl border-2 border-action/40 bg-action/[0.04] p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl bg-action text-black text-base font-black shrink-0 shadow-2xs">
            ⚡
          </span>
          <div>
            <p className="text-sm font-extrabold text-ink">
              {division === "signage" ? "Add Deliverable Package or Solo Item:" : "Add Package Group (Kit/Uniform) or Solo Item:"}
            </p>
            <p className="text-xs text-muted">
              {division === "signage"
                ? "Choose Deliverable Package to bundle signage components, or Solo Item for individual fabrication."
                : "Choose Package Group to bundle uniform sets or event kits, or Solo Item for individual work."}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={addGroup}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl bg-action text-black font-black px-3.5 py-2 text-xs hover:bg-action/90 shadow-2xs transition-all cursor-pointer"
          >
            <span>📑</span>
            <span>{division === "signage" ? "+ Deliverable Package" : "+ Package Group (Kit)"}</span>
          </button>
          <button
            type="button"
            onClick={addSolo}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl border border-line bg-card text-ink font-bold px-3.5 py-2 text-xs hover:border-action/50 transition-all cursor-pointer shadow-2xs"
          >
            <span>📦</span>
            <span>+ Solo / Standalone Item</span>
          </button>
        </div>
      </div>
    );
  }

  type JCGroup = {
    sectionId: string | null;
    sectionTitle: string;
    items: EditableJobCardLine[];
  };
  const groups: JCGroup[] = [];
  let curr: JCGroup | null = null;
  for (const line of lines) {
    const isSection = Boolean(line.sectionId || line.sectionTitle?.trim());
    const key = isSection ? (line.sectionId || `sec-${line.sectionTitle!.trim()}`) : null;
    if (!curr || curr.sectionId !== key) {
      curr = { sectionId: key, sectionTitle: line.sectionTitle || "", items: [] };
      groups.push(curr);
    }
    curr.items.push(line);
  }

  const grandTotalCents = lines.reduce(
    (sum, l) => sum + Math.max(1, Number(l.qty) || 1) * Math.round((Number(l.unitPrice) || 0) * 100),
    0,
  );

  return (
    <div className="grid gap-3">
      {groups.map((group, groupIdx) => {
        if (!group.sectionId) {
          return (
            <div key={`jc-standalone-${groupIdx}`} className="grid gap-2">
              {group.items.map((line) => renderLineCard(line, "Item description / workshop spec…"))}
            </div>
          );
        }

        return (
          <div
            key={`jc-group-${group.sectionId}`}
            className="rounded-2xl border-2 border-action/40 bg-action/[0.04] p-4 space-y-3 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-action/20">
              <div className="flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-lg bg-action text-black font-black text-xs shrink-0 shadow-2xs">
                  §
                </span>
                <span className="text-xs font-black uppercase tracking-wider text-action">
                  {division === "signage" ? "Deliverable Package" : "Kit Group"} {groupIdx + 1}
                </span>
                <span className="rounded-full bg-action/15 px-2 py-0.5 text-[10px] font-bold text-action">
                  {group.items.length} {group.items.length === 1 ? "component" : "components"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => ungroup(group.sectionId!)}
                  className="text-xs text-muted hover:text-ink px-2 py-0.5 rounded-lg border border-line bg-card transition-colors cursor-pointer"
                  title="Ungroup into solo items"
                >
                  Ungroup
                </button>
                <button
                  type="button"
                  onClick={() => removeGroup(group.sectionId!)}
                  className="text-xs text-red-600 hover:text-red-700 hover:bg-red-500/10 px-2 py-0.5 rounded-lg border border-red-500/30 bg-card transition-colors cursor-pointer"
                  title="Remove package"
                >
                  Remove
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">
                Package / Section Name
              </label>
              <TextInput
                value={group.sectionTitle}
                onChange={(e) => {
                  const newTitle = e.target.value;
                  setLines((prev) =>
                    prev.map((r) =>
                      (r.sectionId || (r.sectionTitle?.trim() ? `sec-${r.sectionTitle.trim()}` : null)) === group.sectionId
                        ? { ...r, sectionId: group.sectionId!, sectionTitle: newTitle }
                        : r,
                    ),
                  );
                }}
                placeholder={
                  division === "signage"
                    ? "e.g. Fascia Signage, Pylon Sign, 3D Letter Box"
                    : "e.g. Staff Uniform Kit, Event Welcome Pack"
                }
                className="w-full text-sm font-bold bg-background/90"
              />
            </div>

            <div className="grid gap-2 pl-0 sm:pl-2">
              {group.items.map((line) => renderLineCard(line, "Component description…"))}
              <div className="pt-1.5 flex items-center justify-center border-t border-action/20">
                <button
                  type="button"
                  onClick={() => addToGroup(group.sectionId!, group.sectionTitle)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold text-muted hover:text-action hover:bg-action/10 transition-all cursor-pointer"
                >
                  <span>+ Add item to this package</span>
                </button>
              </div>
            </div>
          </div>
        );
      })}

      {/* Bottom continuation bar */}
      <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={addGroup}
          className="w-full sm:flex-1 flex items-center justify-center gap-2 rounded-xl border border-dashed border-action/60 bg-action/5 hover:bg-action/15 py-2.5 px-4 text-xs font-extrabold text-action transition-all cursor-pointer shadow-2xs"
        >
          <span>📑</span>
          <span>+ Add Deliverable Section Group</span>
        </button>
        <button
          type="button"
          onClick={addSolo}
          className="w-full sm:flex-1 flex items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-card hover:border-action/40 hover:text-ink py-2.5 px-4 text-xs font-bold text-muted transition-all cursor-pointer shadow-2xs"
        >
          <span>📦</span>
          <span>+ Add Solo / Standalone Item</span>
        </button>
      </div>

      {!isTechnical && (
        <div className="flex items-center justify-end gap-3 pt-2 border-t border-line/60 text-sm">
          <span className="text-muted font-medium">Job Card Total:</span>
          <span className="font-display font-extrabold text-ink tabular-nums">
            {formatCurrency(grandTotalCents, currencyCode, currencySymbol)}
          </span>
        </div>
      )}
    </div>
  );
}

export function JobCardPage({ jobCardId }: { jobCardId: string }) {
  const navigate = useNavigate();
  const { ws, error } = useWs();
  const permissions = ws?.effectivePermissions ?? ws?.role;
  const canWriteOperations =
    hasPermission(permissions, "write") && hasPermission(permissions, "viewOperations");
  const isNew = jobCardId === "new";
  const [card, setCard] = useState<Awaited<ReturnType<typeof getJobCard>> | null>(null);
  const [err, setErr] = useState("");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [signerName, setSignerName] = useState("");
  const [signerTitle, setSignerTitle] = useState("");
  const [signerComments, setSignerComments] = useState("");
  const [signatureData, setSignatureData] = useState("");
  const [stampData, setStampData] = useState("");
  const [printOptions, setPrintOptions] = useState<Required<DocumentPrintOptions>>({ ...DEFAULT_DOC_PRINT_OPTIONS });
  const [breakdownDisplayMode, setBreakdownDisplayMode] = useState<"summary" | "detailed">("detailed");

  // New Job Card setup state
  const [clients, setClients] = useState<Awaited<ReturnType<typeof listClients>>>([]);
  const [jobs, setJobs] = useState<Awaited<ReturnType<typeof listJobs>>>([]);
  const [quotes, setQuotes] = useState<Awaited<ReturnType<typeof listQuotes>>>([]);
  const [newClientId, setNewClientId] = useState("");
  const [newJobId, setNewJobId] = useState("");
  const [newQuoteId, setNewQuoteId] = useState("");
  const [newDivision, setNewDivision] = useState<"branding" | "signage">("branding");
  const [newPricingMode, setNewPricingMode] = useState<"with_prices" | "technical_no_prices">("with_prices");
  const [newPreparedBy, setNewPreparedBy] = useState(ws?.userName ?? "");
  const [newApprovedByName, setNewApprovedByName] = useState("");
  const [creating, setCreating] = useState(false);

  // Edit / New Mode shared state
  const [editing, setEditing] = useState(false);
  const [draftDateWorkReady, setDraftDateWorkReady] = useState("");
  const [draftCompanyRep, setDraftCompanyRep] = useState("");
  const [draftRepairsWorks, setDraftRepairsWorks] = useState("");
  const [draftSiteMeasurements, setDraftSiteMeasurements] = useState("");
  const [draftLines, setDraftLines] = useState<EditableJobCardLine[]>([]);

  useEffect(() => {
    if (isNew && !newPreparedBy && ws?.userName) setNewPreparedBy(ws.userName);
  }, [isNew, newPreparedBy, ws?.userName]);

  useEffect(() => {
    if (isNew) {
      if (!canWriteOperations) return;
      listClients({ data: "" }).then(setClients).catch(() => undefined);
      listJobs().then(setJobs).catch(() => undefined);
      listQuotes().then(setQuotes).catch(() => undefined);
      return;
    }
    getJobCard({ data: jobCardId })
      .then((loaded) => {
        setCard(loaded);
        setPrintOptions((current) => ({
          ...current,
          preparedBy: loaded.preparedBy ?? "",
          approvedByName: loaded.approvedByName ?? "",
        }));
      })
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : "Not found"));
  }, [jobCardId, isNew, canWriteOperations]);

  const handleExtractFromJob = async (jId: string) => {
    setNewJobId(jId);
    setNewQuoteId("");
    if (!jId) {
      setDraftSiteMeasurements("");
      return;
    }
    try {
      const res = await getJob({ data: jId });
      const j = res.job;
      setNewClientId(j.clientId);
      setNewDivision(j.division);
      setDraftSiteMeasurements(j.measurements || "");
      if (j.deadline) setDraftDateWorkReady(j.deadline);
      if (j.assignee) setDraftCompanyRep(j.assignee);
      if (j.quoteId) {
        const qRes = await getQuote({ data: j.quoteId });
        const q = qRes.quote;
        if (q.projectTitle) setDraftRepairsWorks(q.projectTitle);
        const qLines = extractJobCardLinesFromQuote(q);
        if (qLines.length > 0) setDraftLines(qLines);
      } else {
        setDraftLines([{ id: crypto.randomUUID(), description: j.title, qty: "1", unitPrice: "0" }]);
        setDraftRepairsWorks(j.title);
      }
    } catch (e) {
      console.error("Failed to extract from job:", e);
    }
  };

  const handleExtractFromQuote = async (qId: string) => {
    setNewQuoteId(qId);
    setNewJobId("");
    setDraftSiteMeasurements("");
    if (!qId) return;
    try {
      const res = await getQuote({ data: qId });
      const q = res.quote;
      setNewClientId(q.clientId);
      setNewDivision(q.division);
      if (q.projectTitle) setDraftRepairsWorks(q.projectTitle);
      const qLines = extractJobCardLinesFromQuote(q);
      if (qLines.length > 0) setDraftLines(qLines);
    } catch (e) {
      console.error("Failed to extract from quote:", e);
    }
  };

  const handleCreateNew = async () => {
    if (!newClientId) {
      alert("Please select a client.");
      return;
    }
    const validLines = draftLines
      .filter((l) => l.description.trim())
      .map((l) => ({
        description: l.description.trim(),
        qty: Math.max(1, Number(l.qty) || 1),
        unitPriceCents: Math.round((Number(l.unitPrice) || 0) * 100),
        sectionTitle: l.sectionTitle?.trim() || undefined,
        siteName: l.siteName,
        apparelBreakdown: l.apparelBreakdown?.length ? l.apparelBreakdown : undefined,
        breakdownItems: l.breakdownItems && l.breakdownItems.length > 0 ? l.breakdownItems : undefined,
      }));
    if (validLines.length === 0) {
      alert("Please add at least one line item description.");
      return;
    }
    setCreating(true);
    try {
      await run("Job card created", async () => {
        const created = await createDirectJobCard({
          data: {
            clientId: newClientId,
            division: newDivision,
            jobId: newJobId || undefined,
            quoteId: newQuoteId || undefined,
            dateWorkReady: draftDateWorkReady.trim(),
            repairsWorks: draftRepairsWorks.trim(),
            siteMeasurements: draftSiteMeasurements.trim(),
            companyRep: draftCompanyRep.trim(),
            preparedBy: newPreparedBy.trim(),
            approvedByName: newApprovedByName.trim(),
            pricingMode: newPricingMode,
            lines: validLines,
          },
        });
        navigate({ to: "/job-cards/$jobCardId", params: { jobCardId: created.id } });
      });
    } finally {
      setCreating(false);
    }
  };

  if (!ws) return <Wait error={error || err} text="Loading workspace…" />;

  if (isNew) {
    if (!canWriteOperations) {
      return <Wait error="Job card creation is not available for this role." text="Access restricted" />;
    }
    const selectedClient = clients.find((c) => c.id === newClientId);
    return (
      <div className="grid gap-4 pb-16">
        <StickyDetailBar
          backTo="/job-cards"
          backLabel="Job Cards"
          title="New Job Card"
          subtitle={`${divisionDisplayName(newDivision, ws.company)}${selectedClient ? ` · ${selectedClient.name}` : ""}`}
        >
          <Button
            variant="gold"
            onClick={() => void handleCreateNew()}
            disabled={creating}
            className="h-9 text-xs px-3.5 font-bold"
          >
            💾 {creating ? "Creating…" : "Create Job Card"}
          </Button>
        </StickyDetailBar>

        {/* Speed-up Pickers (Matching Quotation Layer 1) */}
        {(jobs.length > 0 || quotes.length > 0) && (
          <div className="grid gap-3 sm:grid-cols-2">
            {jobs.length > 0 && (
              <div className="rounded-2xl border border-action/30 bg-action/5 p-4 flex flex-col justify-between gap-2.5">
                <div>
                  <p className="text-xs font-bold text-action">📋 Speed up — import from a Production Job</p>
                  <p className="text-[11px] text-muted">
                    Pull client, deadline, production lead &amp; items from an active job
                  </p>
                </div>
                <Select
                  className="w-full text-xs"
                  value={newJobId}
                  onChange={(e) => void handleExtractFromJob(e.target.value)}
                >
                  <option value="">Choose a production job…</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.number} · {j.clientName || "Client"} · {j.title}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            {quotes.length > 0 && (
              <div className="rounded-2xl border border-action/30 bg-action/5 p-4 flex flex-col justify-between gap-2.5">
                <div>
                  <p className="text-xs font-bold text-action">📄 Speed up — import from a Quotation</p>
                  <p className="text-[11px] text-muted">
                    Import client, section packages, dimensions &amp; BOM costing from a quote
                  </p>
                </div>
                <Select
                  className="w-full text-xs"
                  value={newQuoteId}
                  onChange={(e) => void handleExtractFromQuote(e.target.value)}
                >
                  <option value="">Choose a quotation…</option>
                  {quotes.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.number || "Draft"} · {q.clientName || "Client"} · {q.projectTitle || "Quotation"}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>
        )}

        {/* Header Details Panel (Job Card specific fields) */}
        <Panel>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Division / Brand">
              <div className="flex items-center gap-2.5">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card p-1.5 shadow-2xs">
                  <img
                    src={newDivision === "signage" ? "/brand/signage-dark.png" : "/brand/branding-dark.png"}
                    alt={divisionDisplayName(newDivision, ws?.company)}
                    className="theme-light-only max-h-full max-w-full object-contain"
                  />
                  <img
                    src={newDivision === "signage" ? "/brand/signage-light.png" : "/brand/branding-light.png"}
                    alt={divisionDisplayName(newDivision, ws?.company)}
                    className="theme-dark-only max-h-full max-w-full object-contain"
                  />
                </div>
                <Select
                  className="flex-1"
                  value={newDivision}
                  onChange={(e) => setNewDivision(e.target.value as "branding" | "signage")}
                >
                  <option value="branding">{divisionDisplayName("branding", ws.company)} (Apparel, Promo, Print)</option>
                  <option value="signage">{divisionDisplayName("signage", ws.company)} (3D, LED, Boards, Outdoor)</option>
                </Select>
              </div>
            </Field>

            <Field label="Client *">
              <Select value={newClientId} onChange={(e) => setNewClientId(e.target.value)}>
                <option value="">— Choose client —</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.primaryPhone ? `(${c.primaryPhone})` : ""}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Pricing Mode (Hybrid Choice)">
              <Select
                value={newPricingMode}
                onChange={(e) => setNewPricingMode(e.target.value as "with_prices" | "technical_no_prices")}
              >
                <option value="with_prices">Commercial (@ Rates &amp; {ws?.company.currencyCode ?? "KES"} totals)</option>
                <option value="technical_no_prices">Workshop Technical (Quantities Only — Hide Prices)</option>
              </Select>
            </Field>

            <Field label="Date Work Ready (Committed Date)">
              <TextInput
                type="date"
                value={draftDateWorkReady}
                onChange={(e) => setDraftDateWorkReady(e.target.value)}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Site / job measurements (optional)">
                <TextArea
                  value={draftSiteMeasurements}
                  onChange={(e) => setDraftSiteMeasurements(e.target.value)}
                  rows={2}
                  placeholder="Record only measurements relevant to this job, with units and site/location."
                />
              </Field>
            </div>

            <Field label="Company Representative (Production Lead)">
              <TextInput
                value={draftCompanyRep}
                onChange={(e) => setDraftCompanyRep(e.target.value)}
                placeholder="e.g. Silas Irungu / Workshop Lead"
              />
            </Field>

            <div className="sm:col-span-2">
              <Field label="Repairs works / Special Instructions (from Booklet)">
                <TextArea
                  value={draftRepairsWorks}
                  onChange={(e) => setDraftRepairsWorks(e.target.value)}
                  rows={2}
                  placeholder="e.g. Replace fascia lighting modules, reinforce mounting brackets, ensure vinyl lamination…"
                />
              </Field>
            </div>
            <DocumentSignoffFields
              preparedBy={newPreparedBy}
              approvedByName={newApprovedByName}
              onChange={(field, value) =>
                field === "preparedBy" ? setNewPreparedBy(value) : setNewApprovedByName(value)
              }
            />
          </div>
        </Panel>

        {/* Work Details & Items Panel (Quotation-benchmark Grouping & BOM) */}
        <Panel title="Work Details &amp; Items">
          <JobCardLinesEditor
            lines={draftLines}
            setLines={setDraftLines}
            division={newDivision}
            pricingMode={newPricingMode}
            currencyCode={ws?.company.currencyCode}
            currencySymbol={ws?.company.currencySymbol}
          />
        </Panel>
      </div>
    );
  }

  if (!card) return <Wait error={error || err} text="Opening the job card…" />;

  const isSigned = card.status === "signed";
  const isTechnical = card.pricingMode === "technical_no_prices";

  const startEditing = () => {
    setDraftDateWorkReady(card.dateWorkReady || "");
    setDraftCompanyRep(card.companyRep || "");
    setDraftRepairsWorks(card.repairsWorks || "");
    setDraftSiteMeasurements(card.siteMeasurements || "");
    let activeSection: string | undefined;
    const editableLines: typeof draftLines = [];
    for (const l of card.lines) {
      if (l.qty === 0 && l.unitPriceCents === 0 && l.description.startsWith("──")) {
        activeSection = l.description.replace(/^──\s*/, "").replace(/\s*──$/, "").trim();
        continue;
      }
      editableLines.push({
        id: l.id,
        description: l.description,
        qty: String(l.qty),
        unitPrice: String((l.unitPriceCents || 0) / 100),
        sectionTitle: l.sectionTitle || activeSection,
        siteName: l.siteName,
        apparelBreakdown: l.apparelBreakdown ? l.apparelBreakdown.map((variant) => ({ ...variant })) : undefined,
        breakdownItems: l.breakdownItems ? l.breakdownItems.map((b) => ({ ...b })) : undefined,
        showBom: Boolean(l.breakdownItems && l.breakdownItems.length > 0),
      });
    }
    setDraftLines(editableLines.length > 0 ? editableLines : [{ id: crypto.randomUUID(), description: "", qty: "1", unitPrice: "0" }]);
    setEditing(true);
  };

  const handleSaveEdit = async () => {
    const validLines = draftLines
      .filter((l) => l.description.trim())
      .map((l) => {
        const qty = Math.max(1, Number(l.qty) || 1);
        const unitPriceCents = Math.round((Number(l.unitPrice) || 0) * 100);
        return {
          id: l.id,
          description: l.description.trim(),
          qty,
          unitPriceCents,
          totalCents: qty * unitPriceCents,
          sectionTitle: l.sectionTitle?.trim() || undefined,
          siteName: l.siteName,
          apparelBreakdown: l.apparelBreakdown?.length ? l.apparelBreakdown : undefined,
          breakdownItems: l.breakdownItems && l.breakdownItems.length > 0 ? l.breakdownItems : undefined,
        };
      });
    if (validLines.length === 0) {
      alert("Please keep at least one line item.");
      return;
    }
    await run("Job Card saved", async () => {
      const updated = await saveJobCard({
        data: {
          id: card.id,
          dateWorkReady: draftDateWorkReady.trim(),
          companyRep: draftCompanyRep.trim(),
          repairsWorks: draftRepairsWorks.trim(),
          siteMeasurements: draftSiteMeasurements.trim(),
          lines: validLines,
        },
      });
      setCard(updated);
      setEditing(false);
    });
  };

  const handleTogglePricingMode = async () => {
    const nextMode = isTechnical ? "with_prices" : "technical_no_prices";
    await run("Mode updated", async () => {
      const updated = await saveJobCard({
        data: {
          id: card.id,
          pricingMode: nextMode,
        },
      });
      setCard(updated);
    });
  };

  const handleOfficeSign = async () => {
    if (!signerName.trim()) {
      alert("Please enter the client representative name.");
      return;
    }
    if (!signatureData) {
      alert("Please have the client draw their signature inside the box.");
      return;
    }

    await run("Job card signed", async () => {
      const updated = await signJobCard({
        data: {
          id: card.id,
          clientName: signerName.trim(),
          signatureData,
          designation: signerTitle.trim() || undefined,
          comments: signerComments.trim() || undefined,
          stampData: stampData || undefined,
        },
      });
      setCard(updated);
    });
  };

  return (
    <div className="grid gap-4">
      {/* Sticky Navigation & Quick Actions */}
      <StickyDetailBar
        backTo="/job-cards"
        backLabel="Job Cards"
        title={card.number || "Job Card"}
        subtitle={card.clientTitle}
        badge={<Pill tone={statusTone(card.status)}>{card.status}</Pill>}
      >
        {card.quoteId ? (
          <Link
            to="/quotes/$quoteId"
            params={{ quoteId: card.quoteId }}
            className="flex items-center gap-1 rounded-xl border border-line bg-card px-3 py-1.5 text-xs font-bold text-ink hover:border-action hover:text-action transition-all shadow-2xs"
          >
            <span>Quote {card.quoteNumber || ""}</span>
          </Link>
        ) : null}
        {canWriteOperations && card.status === "draft" && !editing && (
          <Button variant="ghost" onClick={() => setShowDeleteModal(true)}>
            <Trash2 className="size-3.5" /> Delete Draft
          </Button>
        )}
        {!isSigned && canWriteOperations && (
          editing ? (
            <>
              <Button variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button variant="gold" onClick={() => void handleSaveEdit()}>
                Save Changes
              </Button>
            </>
          ) : (
            <Button variant="ghost" onClick={startEditing}>
              <Pencil className="size-3.5" /> Edit
            </Button>
          )
        )}
        {!editing && card.status === "draft" && canWriteOperations && (
          <Button
            variant="gold"
            onClick={() =>
              void run("Status updated", async () => {
                const updated = await saveJobCard({ data: { id: card.id, status: "ready" } });
                setCard(updated);
              })
            }
          >
            Mark Work Ready
          </Button>
        )}
      </StickyDetailBar>

      {/* Second Header: Document Output & Workflow Toolbar */}
      <div className="no-print sticky top-[52px] z-20 -mx-4 flex flex-wrap items-center justify-between gap-2 border-b border-line/60 bg-card/95 px-4 py-2 backdrop-blur-md shadow-xs sm:-mx-6 sm:px-6">
        <div className="flex items-center gap-2 text-xs text-muted">
          <span className="font-semibold text-ink">📄 Live Preview</span>
          <span className="rounded-full border border-line bg-background px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted">
            {isTechnical ? "🔧 Technical" : "💰 Commercial"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <PrintOptionsDropdown
            options={printOptions}
            onChange={(next) => {
              setPrintOptions(next);
              void saveJobCard({
                data: {
                  id: card.id,
                  showUnitPrice: next.showUnitPrice,
                  showLineTotal: next.showLineTotal,
                },
              }).then(setCard);
            }}
            fields={["showAuthorityStamp", "showCustomerStamp", "showPreparedBy", "showApprovedBy", "showUnitPrice", "showLineTotal"]}
            breakdownMode={breakdownDisplayMode}
            onBreakdownChange={setBreakdownDisplayMode}
            pricingMode={isTechnical ? "technical_no_prices" : "with_prices"}
            onPricingModeChange={() => void handleTogglePricingMode()}
          />
          <SaveDropdown
            onSavePdf={() => triggerSavePdf()}
            onSaveWord={() =>
              void downloadDocumentDocx({
                docTitle: "Job Card",
                docNumber: card.number || "Draft",
                company: ws.company,
                clientName: card.clientTitle,
                meta: [
                  ["Date", card.docDate || "—"],
                  ["Division", card.division],
                  ["Status", card.status],
                  ["Work Ready", card.dateWorkReady || "—"],
                  ...(printOptions.showPreparedBy ? [["Prepared by", printOptions.preparedBy || "—"] as [string, string]] : []),
                  ...(printOptions.showApprovedBy ? [["Approved by", printOptions.approvedByName || "—"] as [string, string]] : []),
                ],
                columns: isTechnical ? ["No.", "Description", "Qty"] : ["No.", "Description", "Qty", "Total"],
                rows: card.lines
                  .filter((l) => !(l.qty === 0 && l.unitPriceCents === 0 && l.description.startsWith("──")))
                  .map((l, idx) =>
                    isTechnical
                      ? [String(idx + 1), l.description, String(l.qty)]
                      : [
                          String(idx + 1),
                          l.description,
                          String(l.qty),
                          formatCurrency(l.totalCents, ws.company.currencyCode, ws.company.currencySymbol),
                        ]
                  ),
                notes: card.repairsWorks,
              })
            }
          />
          <GenerateDropdown
            options={[
              ...(!card.quoteId
                ? [
                    {
                      id: "quote",
                      icon: "📄",
                      label: "Quotation",
                      description: "Convert this Job Card into a quote",
                      onClick: () =>
                        void run("Quotation created from Job Card", async () => {
                          const res = await createQuoteFromJobCard({ data: card.id });
                          navigate({ to: "/quotes/$quoteId", params: { quoteId: res.quote.id } });
                        }),
                    },
                  ]
                : []),
              ...(card.clientId
                ? [
                    {
                      id: "invoice",
                      icon: "🧾",
                      label: "Invoice",
                      description: "Bill client for this job",
                      onClick: () =>
                        void run("Creating Invoice", async () => {
                          const res = await createInvoice({
                            data: {
                              quoteId: card.quoteId || undefined,
                              jobId: card.jobId || undefined,
                              clientId: card.clientId,
                              division: card.division,
                            },
                          });
                          navigate({ to: "/invoices/$invoiceId", params: { invoiceId: res.invoice.id } });
                        }),
                    },
                  ]
                : []),
            ]}
          />
          <CopyLinkButton kind="jobcard" docId={card.id} title={`Job Card ${card.number}`} />
          <SendDialog
            kind="jobcard"
            entity="job_card"
            docId={card.id}
            title={`Job Card ${card.number}`}
            clientId={card.clientId}
          />
        </div>
      </div>

      {card.status === "ready" && (
        <div className="no-print flex flex-wrap items-center justify-end gap-2">
          <Button
            variant="primary"
            onClick={() =>
              void run("Job Card completed", async () => {
                const updated = await saveJobCard({ data: { id: card.id, status: "completed" } });
                setCard(updated);
              })
            }
          >
            ✓ Mark Completed
          </Button>
        </div>
      )}
      {card.jobNumber && (
        <div className="no-print flex items-center justify-end">
          <Link
            to="/jobs/$jobId"
            params={{ jobId: card.jobId }}
            className="text-xs font-semibold text-action hover:underline"
          >
            ← View Job {card.jobNumber}
          </Link>
        </div>
      )}

      {isSigned && (
        <div className="no-print rounded-2xl border-2 border-emerald-500/40 bg-emerald-50/80 dark:bg-emerald-950/20 p-4 sm:p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-3xl">✅</span>
              <div>
                <p className="font-display font-black text-emerald-800 dark:text-emerald-300 text-sm sm:text-base">
                  Officially Signed &amp; Approved Job Card
                </p>
                <p className="text-xs text-muted mt-0.5">
                  Approved by: <strong className="text-ink">{card.clientName}</strong>
                  {card.clientDesignation ? <span> ({card.clientDesignation})</span> : null}
                  {card.clientSignedAt ? (
                    <span> · {new Date(card.clientSignedAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })}</span>
                  ) : null}
                </p>
                {card.clientComments ? (
                  <p className="text-xs text-ink/80 mt-1 bg-background/50 px-2 py-1 rounded border border-line">
                    <span className="font-semibold text-muted">Comments:</span> {card.clientComments}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      )}

      <DocumentSignoffFields
        preparedBy={printOptions.preparedBy}
        approvedByName={printOptions.approvedByName}
        onChange={(field, value) =>
          setPrintOptions((current) => ({ ...current, [field]: value }))
        }
        onSave={(field, value) =>
          void run("Document sign-off saved", () =>
            saveJobCard({
              data: field === "preparedBy"
                ? { id: card.id, preparedBy: value }
                : { id: card.id, approvedByName: value },
            }).then(setCard)
          )
        }
        disabled={!canWriteOperations || isSigned}
      />

      {/* Edit Mode vs Printable Sheet */}
      {editing ? (
        <div className="grid gap-4">
          <Panel title="Edit Job Card Details">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Date Work Ready / Target">
                <TextInput
                  value={draftDateWorkReady}
                  onChange={(e) => setDraftDateWorkReady(e.target.value)}
                  placeholder="e.g. 2026-12-01"
                />
              </Field>
              <Field label="Touchline Representative">
                <TextInput
                  value={draftCompanyRep}
                  onChange={(e) => setDraftCompanyRep(e.target.value)}
                  placeholder="e.g. James"
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Repairs / Workshop Instructions">
                  <TextArea
                    value={draftRepairsWorks}
                    onChange={(e) => setDraftRepairsWorks(e.target.value)}
                    rows={2}
                    placeholder="Workshop notes, installation instructions, site access…"
                  />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="Site / job measurements">
                  <TextArea
                    value={draftSiteMeasurements}
                    onChange={(e) => setDraftSiteMeasurements(e.target.value)}
                    rows={2}
                    placeholder="Measurements relevant to this job, with units and site/location."
                  />
                </Field>
              </div>
            </div>
          </Panel>

          <Panel title="Work Details, Section Packages &amp; Material Costing">
            <JobCardLinesEditor
              lines={draftLines}
              setLines={setDraftLines}
              division={card.division}
              pricingMode={isTechnical ? "technical_no_prices" : "with_prices"}
              currencyCode={ws?.company.currencyCode}
              currencySymbol={ws?.company.currencySymbol}
            />
          </Panel>
        </div>
      ) : (
        <JobCardPaper
          company={ws.company}
          jobCard={card}
          printOptions={printOptions}
          breakdownDisplayMode={breakdownDisplayMode}
        />
      )}

      {/* In-Office Customer Sign-Off Panel */}
      {!isSigned && (
        <Panel title="In-Office or On-Site Client Sign-Off">
          <p className="text-xs text-muted mb-3">
            Have the client inspect work details above, enter comments, and sign on screen to officially accept the job.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Client Contact Name *">
              <TextInput
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="e.g. John Kamau"
              />
            </Field>
            <Field label="Designation / Title">
              <TextInput
                value={signerTitle}
                onChange={(e) => setSignerTitle(e.target.value)}
                placeholder="e.g. Operations Manager"
              />
            </Field>
          </div>

          <Field label="Client Comments / Site Notes (optional)">
            <TextInput
              value={signerComments}
              onChange={(e) => setSignerComments(e.target.value)}
              placeholder="e.g. Work inspected and approved on site"
            />
          </Field>

          <div className="mt-3">
            <label className="block text-xs font-semibold text-muted mb-1">
              Client Signature — sign with finger or stylus *
            </label>
            <SignatureCanvas value={signatureData} onChange={setSignatureData} />
          </div>

          <div className="mt-3">
            <StampUploadField
              value={stampData}
              onChange={setStampData}
              label="Client Company Stamp / Seal (optional)"
              hint="Upload the client company rubber stamp, seal, or logo from device files or snap a live photo. It autofits cleanly into the job card certificate."
            />
          </div>

          <div className="mt-4 flex justify-end">
            <Button
              variant="gold"
              onClick={() => void handleOfficeSign()}
              disabled={!signerName.trim() || !signatureData}
            >
              Record Client Sign-Off
            </Button>
          </div>
        </Panel>
      )}

      <AttachmentsPanel entity="job_card" entityId={card.id} />

      <ConfirmDeleteDialog
        isOpen={showDeleteModal}
        title={`Delete Draft Job Card ${card.number}?`}
        message="This unsigned draft job card will be permanently removed. It cannot be recovered."
        confirmWord={card.number || "DELETE"}
        warningDetails={[
          "Only unsigned drafts without attachments or share links can be deleted.",
          "The linked job and quotation, if any, will remain unchanged.",
        ]}
        loading={deleteLoading}
        onConfirm={async () => {
          setDeleteLoading(true);
          try {
            await run("Draft job card deleted", async () => {
              await deleteDraftJobCard({ data: card.id });
              navigate({ to: "/job-cards" });
            });
          } finally {
            setDeleteLoading(false);
          }
        }}
        onCancel={() => setShowDeleteModal(false)}
      />
    </div>
  );
}

// ─── Invoices list page ────────────────────────────────────────────────────────

const INVOICE_STATUS_CFG: Record<string, { label: string; tone: "ok" | "warn" | "danger" | "muted"; color: string }> = {
  draft:   { label: "Draft",   tone: "muted",  color: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-300/40" },
  issued:  { label: "Issued",  tone: "warn",   color: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-300/40" },
  paid:    { label: "Paid",    tone: "ok",     color: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-300/40" },
  partial: { label: "Partial", tone: "warn",   color: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-300/40" },
  overdue: { label: "Overdue", tone: "danger", color: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-300/40" },
  void:    { label: "Void",    tone: "muted",  color: "bg-zinc-500/15 text-zinc-400 border-zinc-300/40" },
};

// ─── Create Invoice Modal ───────────────────────────────────────────────────────

export function InvoicesPage() {
  const { ws } = useWs();
  const canManageFinance = hasPermission(ws?.effectivePermissions ?? ws?.role, "manageFinance");
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listInvoices>> | null>(null);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("unpaid");
  const [viewMode, setViewMode] = useViewMode("invoices", "linear");
  const navigate = useNavigate();

  useEffect(() => {
    listInvoices()
      .then(setRows)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load invoices"));
  }, []);

  const filtered = rows?.filter((inv) => {
    if (statusFilter === "unpaid") return ["issued", "partial", "overdue"].includes(inv.status);
    if (statusFilter === "paid") return inv.status === "paid";
    if (statusFilter === "draft") return inv.status === "draft";
    return true;
  }) ?? [];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Invoices</h1>
          <p className="text-sm text-muted">
            Track receivables, issue tax invoices, and record incoming payments
          </p>
        </div>
        <div className="flex items-center gap-3">
          {canManageFinance && <Button
            variant="gold"
            onClick={() => navigate({ to: "/invoices/$invoiceId", params: { invoiceId: "new" } })}
            className="flex items-center gap-1.5 shadow-xs font-bold text-xs"
          >
            <Plus className="size-4" />
            <span>New Invoice</span>
          </Button>}
        </div>
      </div>

      <div className="flex gap-1.5 flex-wrap items-center">
        {[
          { key: "unpaid", label: "⏳ Unpaid / Due" },
          { key: "all", label: "All" },
          { key: "paid", label: "✅ Paid" },
          { key: "draft", label: "Drafts" },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setStatusFilter(f.key)}
            className={[
              "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all",
              statusFilter === f.key
                ? "border-action/60 bg-action/10 text-action"
                : "border-line/60 bg-background/50 text-muted hover:border-action/30 hover:text-ink",
            ].join(" ")}
          >
            {f.label}
          </button>
        ))}
        {rows && (
          <span className="ml-1 text-xs text-muted">
            {filtered.length} invoice{filtered.length !== 1 ? "s" : ""}
          </span>
        )}
        <div className="ml-auto"><ViewToggle mode={viewMode} onChange={setViewMode} /></div>
      </div>

      {!rows ? (
        <Wait error={error} text="Loading invoices…" />
      ) : filtered.length === 0 ? (
        <Empty text={statusFilter === "unpaid" ? "No unpaid invoices right now!" : "No invoices match this filter."} />
      ) : viewMode === "linear" ? (
        <div className="grid gap-1.5">
          {filtered.map((invoice) => {
            const cfg = INVOICE_STATUS_CFG[invoice.status] ?? INVOICE_STATUS_CFG["draft"]!;
            const isOverdue = invoice.status === "overdue" || (invoice.dueDate && invoice.balanceCents > 0 && new Date(invoice.dueDate) < new Date());
            return (
              <Link
                key={invoice.id}
                to="/invoices/$invoiceId"
                params={{ invoiceId: invoice.id }}
                className="group flex items-center justify-between gap-3 rounded-xl border border-line bg-card px-4 py-3 transition-all hover:border-action/40 hover:bg-paper/60"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-black text-ink group-hover:text-action">{invoice.number || "Draft"}</span>
                      <span className={["rounded-full border px-2 py-0.5 text-[10px] font-semibold", cfg.color].join(" ")}>{cfg.label}</span>
                    </div>
                    <p className="text-xs text-muted truncate">{invoice.clientName}</p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <span className="font-mono text-xs font-bold text-ink"><Money cents={invoice.grandCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></span>
                  {invoice.balanceCents > 0 && <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400">Bal: <Money cents={invoice.balanceCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></p>}
                  {isOverdue && <p className="text-[11px] font-bold text-danger">⚠️ Overdue</p>}
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {filtered.map((invoice) => {
            const cfg = INVOICE_STATUS_CFG[invoice.status] ?? INVOICE_STATUS_CFG["draft"]!;
            const isOverdue = invoice.status === "overdue" || (invoice.dueDate && invoice.balanceCents > 0 && new Date(invoice.dueDate) < new Date());

            return (
              <Link
                key={invoice.id}
                to="/invoices/$invoiceId"
                params={{ invoiceId: invoice.id }}
                className="group block rounded-2xl border border-line bg-card p-4 shadow-2xs transition-all hover:border-action/40 hover:shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display text-sm font-extrabold text-ink group-hover:text-action">
                        {invoice.number || "Draft Invoice"}
                      </span>
                      <span className={["rounded-full border px-2.5 py-0.5 text-xs font-semibold", cfg.color].join(" ")}>
                        {cfg.label}
                      </span>
                      <span className="rounded-md bg-muted/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted">
                        {invoice.kind}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm font-medium text-ink/80">{invoice.clientName}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-muted">
                      <span>Date: {invoice.docDate || "—"}</span>
                      {invoice.dueDate && (
                        <span className={isOverdue ? "font-semibold text-danger" : ""}>
                          {isOverdue ? "⚠️ Due: " : "Due: "}
                          {invoice.dueDate}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">Total</p>
                    <p className="font-display text-base font-extrabold text-ink">
                      <Money cents={invoice.grandCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                    </p>
                    {invoice.balanceCents > 0 ? (
                      <p className="mt-0.5 text-xs font-bold text-amber-700 dark:text-amber-400">
                        Bal: <Money cents={invoice.balanceCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                      </p>
                    ) : invoice.status === "paid" ? (
                      <span className="text-[11px] font-semibold text-emerald-600">Fully Settled ✓</span>
                    ) : null}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Invoice detail page ───────────────────────────────────────────────────────

type EditableInvoiceLine = {
  id: string;
  description: string;
  spec: string;
  qty: string;
  unit: string;
  unitPrice: string;
  sectionId?: string;
  sectionTitle?: string;
};

export function InvoicePage({ invoiceId }: { invoiceId: string }) {
  const { ws, error } = useWs();
  const permissions = ws?.effectivePermissions ?? ws?.role;
  const canManageFinance = hasPermission(permissions, "manageFinance");
  const isNew = invoiceId === "new";
  const [data, setData] = useState<Awaited<ReturnType<typeof getInvoice>> | null>(null);
  const [err, setErr] = useState("");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [amount, setAmount] = useState("");
  const [paidOn, setPaidOn] = useState(todayNairobi());
  const [method, setMethod] = useState("mpesa");
  const [reference, setReference] = useState("");
  const [credit, setCredit] = useState("");
  const [reason, setReason] = useState("");
  const [showCreditForm, setShowCreditForm] = useState(false);
  const [draftDocDate, setDraftDocDate] = useState("");
  const [draftDueDate, setDraftDueDate] = useState("");
  const [draftLpo, setDraftLpo] = useState("");
  const [draftTerms, setDraftTerms] = useState("");
  const [printOptions, setPrintOptions] = useState<Required<DocumentPrintOptions>>({ ...DEFAULT_DOC_PRINT_OPTIONS });
  const navigate = useNavigate();

  // New Invoice (/invoices/new) state
  const [clients, setClients] = useState<Awaited<ReturnType<typeof listClients>>>([]);
  const [quotes, setQuotes] = useState<Awaited<ReturnType<typeof listQuotes>>>([]);
  const [jobs, setJobs] = useState<Awaited<ReturnType<typeof listJobs>>>([]);
  const [selectedQuoteId, setSelectedQuoteId] = useState("");
  const [selectedJobId, setSelectedJobId] = useState("");
  const [newClientId, setNewClientId] = useState("");
  const [newDivision, setNewDivision] = useState<"branding" | "signage">("branding");
  const [newVatMode, setNewVatMode] = useState<"exclusive" | "inclusive" | "exempt">("exempt");
  const [newKind, setNewKind] = useState<"full" | "deposit" | "balance" | "proforma">("full");
  const [newPercent, setNewPercent] = useState<number>(0);
  const [newProjectTitle, setNewProjectTitle] = useState("");
  const [newLpo, setNewLpo] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
  const [newTerms, setNewTerms] = useState("");
  const [newPreparedBy, setNewPreparedBy] = useState(ws?.userName ?? "");
  const [newApprovedByName, setNewApprovedByName] = useState("");
  const [newLines, setNewLines] = useState<EditableInvoiceLine[]>([]);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (isNew && !newPreparedBy && ws?.userName) setNewPreparedBy(ws.userName);
  }, [isNew, newPreparedBy, ws?.userName]);

  useEffect(() => {
    if (isNew) {
      if (!canManageFinance) return;
      listClients({ data: "" }).then(setClients).catch(() => undefined);
      listQuotes().then(setQuotes).catch(() => undefined);
      listJobs().then(setJobs).catch(() => undefined);
      return;
    }
    getInvoice({ data: invoiceId })
      .then((invData) => {
        setData(invData);
        setPrintOptions((current) => ({
          ...current,
          preparedBy: invData.invoice.preparedBy ?? "",
          approvedByName: invData.invoice.approvedByName ?? "",
          showUnitPrice: invData.invoice.showUnitPrice ?? true,
          showLineTotal: invData.invoice.showLineTotal ?? true,
        }));
        setDraftDocDate(invData.invoice.docDate || todayNairobi());
        setDraftDueDate(invData.invoice.dueDate || todayNairobi());
        setDraftLpo(invData.invoice.lpoNumber || "");
        setDraftTerms(invData.invoice.terms || "");
      })
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : "Not found"));
  }, [invoiceId, isNew, canManageFinance]);

  const handleImportQuote = async (qId: string) => {
    setSelectedQuoteId(qId);
    setSelectedJobId("");
    if (!qId) return;
    try {
      const res = await getQuote({ data: qId });
      const q = res.quote;
      setNewClientId(q.clientId);
      setNewDivision(q.division);
      setNewVatMode(q.vatMode);
      if (q.projectTitle) setNewProjectTitle(q.projectTitle);
      if (q.clientRef) setNewLpo(q.clientRef);
      if (q.terms) setNewTerms(q.terms);
      const qLines: EditableInvoiceLine[] = q.lines
        .filter((l) => {
          const sl = q.totals.lines.find((t) => t.id === l.id);
          return sl ? sl.included : true;
        })
        .map((l) => ({
          id: crypto.randomUUID(),
          description: l.description,
          spec: l.spec || "",
          qty: String(Math.max(1, l.qtyMilli / 1000)),
          unit: l.unit || "pcs",
          unitPrice: String((l.unitPriceCents || 0) / 100),
          sectionId: l.sectionTitle ? `sec-${l.sectionTitle}` : undefined,
          sectionTitle: l.sectionTitle || undefined,
        }));
      if (qLines.length > 0) setNewLines(qLines);
    } catch {
      // Fallback
    }
  };

  const handleImportJob = async (jId: string) => {
    setSelectedJobId(jId);
    setSelectedQuoteId("");
    if (!jId) return;
    try {
      const res = await getJob({ data: jId });
      const j = res.job;
      setNewClientId(j.clientId);
      setNewDivision(j.division);
      setNewProjectTitle(j.title);
      if (j.lpoNumber) setNewLpo(j.lpoNumber);
      if (j.quoteId) {
        const qRes = await getQuote({ data: j.quoteId });
        const q = qRes.quote;
        setNewVatMode(q.vatMode);
        if (q.terms) setNewTerms(q.terms);
        const qLines: EditableInvoiceLine[] = q.lines
          .filter((l) => {
            const sl = q.totals.lines.find((t) => t.id === l.id);
            return sl ? sl.included : true;
          })
          .map((l) => ({
            id: crypto.randomUUID(),
            description: l.description,
            spec: l.spec || "",
            qty: String(Math.max(1, l.qtyMilli / 1000)),
            unit: l.unit || "pcs",
            unitPrice: String((l.unitPriceCents || 0) / 100),
            sectionId: l.sectionTitle ? `sec-${l.sectionTitle}` : undefined,
            sectionTitle: l.sectionTitle || undefined,
          }));
        if (qLines.length > 0) {
          setNewLines(qLines);
          return;
        }
      }
      setNewLines([{ id: crypto.randomUUID(), description: j.title, spec: "", qty: "1", unit: "job", unitPrice: "0" }]);
    } catch {
      // Fallback
    }
  };

  const handleCreateNewInvoice = async () => {
    if (!newDueDate) {
      alert("Enter the invoice due date agreed for this job.");
      return;
    }
    if ((selectedQuoteId || selectedJobId) && newKind !== "full") {
      if (newKind === "deposit" && (!Number.isInteger(newPercent) || newPercent < 1 || newPercent > 100)) {
        alert("Enter the deposit percentage agreed for this job (1–100%).");
        return;
      }
      setCreating(true);
      try {
        await run("Invoice created", async () => {
          const res = await createInvoice({
            data: {
              quoteId: selectedQuoteId || undefined,
              jobId: selectedJobId || undefined,
              kind: newKind,
              percent: newKind === "deposit" ? newPercent : undefined,
              dueDate: newDueDate,
              lpoNumber: newLpo.trim() || undefined,
              terms: newTerms.trim() || undefined,
            },
          });
          navigate({ to: "/invoices/$invoiceId", params: { invoiceId: res.invoice.id } });
        });
      } finally {
        setCreating(false);
      }
      return;
    }

    if (!newClientId) {
      alert("Please select a client.");
      return;
    }
    const validLines = newLines
      .filter((l) => l.description.trim())
      .map((l) => ({
        description: l.description.trim(),
        spec: l.spec.trim() || undefined,
        qtyMilli: Math.max(1, Math.round((Number(l.qty) || 1) * 1000)),
        unitPriceCents: Math.max(0, Math.round((Number(l.unitPrice) || 0) * 100)),
        unit: l.unit.trim() || "pcs",
        sectionTitle: l.sectionTitle?.trim() || undefined,
      }));
    if (validLines.length === 0) {
      alert("Please add at least one line item.");
      return;
    }
    setCreating(true);
    try {
      await run("Invoice created", async () => {
        const res = await createInvoice({
          data: {
            clientId: newClientId,
            division: newDivision,
            kind: newKind === "proforma" ? "proforma" : "full",
            vatMode: newVatMode,
            projectTitle: newProjectTitle.trim() || undefined,
            lpoNumber: newLpo.trim() || undefined,
            dueDate: newDueDate,
            terms: newTerms.trim() || undefined,
            preparedBy: newPreparedBy.trim(),
            approvedByName: newApprovedByName.trim(),
            lines: validLines,
          },
        });
        navigate({ to: "/invoices/$invoiceId", params: { invoiceId: res.invoice.id } });
      });
    } finally {
      setCreating(false);
    }
  };

  if (!ws) return <Wait error={error || err} text="Loading workspace…" />;

  if (isNew) {
    if (!canManageFinance) {
      return <Wait error="Finance management is not available for this role." text="Access restricted" />;
    }
    const selectedClient = clients.find((c) => c.id === newClientId);
    const addGroup = () => {
      const sid = `sec-${crypto.randomUUID()}`;
      setNewLines((prev) => [
        ...prev,
        { id: crypto.randomUUID(), description: "", spec: "", qty: "1", unit: "pcs", unitPrice: "0", sectionId: sid, sectionTitle: "" },
      ]);
    };
    const addSolo = () => {
      setNewLines((prev) => [
        ...prev,
        { id: crypto.randomUUID(), description: "", spec: "", qty: "1", unit: "pcs", unitPrice: "0" },
      ]);
    };
    const updateLine = (id: string, patch: Partial<EditableInvoiceLine>) => {
      setNewLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    };
    const removeLine = (id: string) => {
      setNewLines((prev) => prev.filter((l) => l.id !== id));
    };

    type INVGroup = { sectionId: string | null; sectionTitle: string; items: EditableInvoiceLine[] };
    const groups: INVGroup[] = [];
    let curr: INVGroup | null = null;
    for (const line of newLines) {
      const isSection = Boolean(line.sectionId || line.sectionTitle?.trim());
      const key = isSection ? (line.sectionId || `sec-${line.sectionTitle!.trim()}`) : null;
      if (!curr || curr.sectionId !== key) {
        curr = { sectionId: key, sectionTitle: line.sectionTitle || "", items: [] };
        groups.push(curr);
      }
      curr.items.push(line);
    }

    const rawSubtotalCents = newLines.reduce(
      (sum, l) => sum + Math.max(1, Number(l.qty) || 1) * Math.round((Number(l.unitPrice) || 0) * 100),
      0,
    );
    const vatRate = (ws.company.vatRateBps || 1600) / 10000;
    const subtotalCents =
      newVatMode === "inclusive" ? Math.round(rawSubtotalCents / (1 + vatRate)) : rawSubtotalCents;
    const vatCents =
      newVatMode === "exempt"
        ? 0
        : newVatMode === "inclusive"
          ? rawSubtotalCents - subtotalCents
          : Math.round(subtotalCents * vatRate);
    const grandTotalCents = subtotalCents + vatCents;

    return (
      <div className="grid gap-4 pb-16">
        {/* Layer 0: Sticky Top Header */}
        <StickyDetailBar
          backTo="/invoices"
          backLabel="Invoices"
          title="New Invoice"
          subtitle={`${divisionDisplayName(newDivision, ws.company)}${selectedClient ? ` · ${selectedClient.name}` : ""}`}
        >
          <Button
            variant="gold"
            disabled={creating}
            onClick={() => void handleCreateNewInvoice()}
            className="h-9 text-xs px-3.5 font-bold"
          >
            💾 {creating ? "Creating…" : "Create Invoice"}
          </Button>
        </StickyDetailBar>

        {/* Layer 1: Speed-up Pickers */}
        {(quotes.length > 0 || jobs.length > 0) && (
          <div className="grid gap-3 sm:grid-cols-2">
            {quotes.length > 0 && (
              <div className="rounded-2xl border border-action/30 bg-action/5 p-4 flex flex-col justify-between gap-2.5">
                <div>
                  <p className="text-xs font-bold text-action">📄 Speed up — import from a Quotation</p>
                  <p className="text-[11px] text-muted">
                    Auto-fills client, VAT mode, LPO ref &amp; sectioned line items
                  </p>
                </div>
                <Select
                  className="w-full text-xs"
                  value={selectedQuoteId}
                  onChange={(e) => void handleImportQuote(e.target.value)}
                >
                  <option value="">Choose a quotation…</option>
                  {quotes.filter((q) => !q.isTemplate).map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.number || "Draft"} · {q.clientName || "Client"} · {q.projectTitle || "Quotation"}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            {jobs.length > 0 && (
              <div className="rounded-2xl border border-action/30 bg-action/5 p-4 flex flex-col justify-between gap-2.5">
                <div>
                  <p className="text-xs font-bold text-action">📋 Speed up — import from a Production Job</p>
                  <p className="text-[11px] text-muted">
                    Pull client, LPO ref &amp; billable items from an active job
                  </p>
                </div>
                <Select
                  className="w-full text-xs"
                  value={selectedJobId}
                  onChange={(e) => void handleImportJob(e.target.value)}
                >
                  <option value="">Choose a production job…</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.number} · {j.clientName || "Client"} · {j.title}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>
        )}

        {/* Layer 2: Invoice Header Details */}
        <Panel>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Division / Brand">
              <div className="flex items-center gap-2.5">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card p-1.5 shadow-2xs">
                  <img
                    src={newDivision === "signage" ? "/brand/signage-dark.png" : "/brand/branding-dark.png"}
                    alt={divisionDisplayName(newDivision, ws?.company)}
                    className="theme-light-only max-h-full max-w-full object-contain"
                  />
                  <img
                    src={newDivision === "signage" ? "/brand/signage-light.png" : "/brand/branding-light.png"}
                    alt={divisionDisplayName(newDivision, ws?.company)}
                    className="theme-dark-only max-h-full max-w-full object-contain"
                  />
                </div>
                <Select
                  className="flex-1"
                  value={newDivision}
                  onChange={(e) => setNewDivision(e.target.value as "branding" | "signage")}
                >
                  <option value="branding">{divisionDisplayName("branding", ws.company)} (Apparel, Promo, Print)</option>
                  <option value="signage">{divisionDisplayName("signage", ws.company)} (3D, LED, Boards, Outdoor)</option>
                </Select>
              </div>
            </Field>

            <Field label="Client *">
              <Select
                value={newClientId}
                onChange={(e) => {
                  const cid = e.target.value;
                  setNewClientId(cid);
                  const cl = clients.find((c) => c.id === cid);
                  if (cl) {
                    setNewDueDate(addDays(todayNairobi(), cl.paymentTermsDays || 30));
                  }
                }}
              >
                <option value="">— Choose client —</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.primaryPhone ? `(${c.primaryPhone})` : ""}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Invoice Style / Tax Mode">
              <Select
                value={newVatMode}
                onChange={(e) => setNewVatMode(e.target.value as "exclusive" | "inclusive" | "exempt")}
              >
                <option value="exempt">📄 Plain Invoice (No VAT — Standard Invoice)</option>
                <option value="exclusive">🧾 Tax Invoice (16% VAT Exclusive)</option>
                <option value="inclusive">🧾 Tax Invoice (16% VAT Inclusive)</option>
              </Select>
            </Field>

            <Field label="Invoice Type">
              <Select
                value={newKind}
                onChange={(e) => {
                  const k = e.target.value as typeof newKind;
                  setNewKind(k);
                  if (k === "deposit") setNewPercent(0);
                }}
              >
                <option value="full">Full Invoice (100%)</option>
                <option value="proforma">Proforma Invoice</option>
                {(selectedQuoteId || selectedJobId) && (
                  <>
                    <option value="deposit">Deposit Invoice (agreed %)</option>
                    <option value="balance">Final Balance Invoice</option>
                  </>
                )}
              </Select>
            </Field>
            {newKind === "deposit" && (
              <Field label="Agreed Deposit Percentage *">
                <TextInput
                  type="number"
                  min={1}
                  max={100}
                  step={1}
                  required
                  value={newPercent || ""}
                  onChange={(e) => setNewPercent(Number(e.target.value) || 0)}
                  placeholder="Enter the percentage agreed for this job"
                />
              </Field>
            )}

            <Field label="Project / Job Title">
              <TextInput
                value={newProjectTitle}
                onChange={(e) => setNewProjectTitle(e.target.value)}
                placeholder="e.g. Branded Hoodies / Branch Signage"
              />
            </Field>

            <Field label="Client Reference / LPO #">
              <TextInput
                value={newLpo}
                onChange={(e) => setNewLpo(e.target.value)}
                placeholder="e.g. LPO-8842 / WHRD HUB"
              />
            </Field>

            <Field label="Agreed Due Date *">
              <TextInput
                type="date"
                required
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
              />
            </Field>

            <Field label="Quick Due Date">
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {[
                  { label: "Cash on Delivery", days: 0 },
                  { label: "Net 15", days: 15 },
                  { label: "Net 30", days: 30 },
                  { label: "Net 60", days: 60 },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setNewDueDate(addDays(todayNairobi(), p.days))}
                    className="rounded-lg border border-line bg-background/60 px-2.5 py-1.5 text-xs font-semibold text-muted hover:border-action/50 hover:text-ink transition-colors cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </Field>

            <div className="sm:col-span-2">
              <Field label="Payment Terms (optional — defaults to company terms if blank)">
                <TextInput
                  value={newTerms}
                  onChange={(e) => setNewTerms(e.target.value)}
                  placeholder="e.g. Payment due upon delivery via M-Pesa Paybill or Bank Transfer"
                />
              </Field>
            </div>
            <DocumentSignoffFields
              preparedBy={newPreparedBy}
              approvedByName={newApprovedByName}
              onChange={(field, value) =>
                field === "preparedBy" ? setNewPreparedBy(value) : setNewApprovedByName(value)
              }
            />
          </div>
        </Panel>

        {/* Layer 3: Line Items (Section Groups & Solo Items) */}
        <Panel title={`Invoice Line Items (${newLines.length})`}>
          {newLines.length === 0 ? (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl border-2 border-action/40 bg-action/[0.04] p-4 shadow-xs">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-xl bg-action text-black text-base font-black shrink-0 shadow-2xs">
                  ⚡
                </span>
                <div>
                  <p className="text-sm font-extrabold text-ink">Add Items or Deliverable Package:</p>
                  <p className="text-xs text-muted">
                    Choose Deliverable Section Group to bundle components, or Solo Item for individual products.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={addGroup}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl bg-action text-black font-black px-3.5 py-2 text-xs hover:bg-action/90 shadow-2xs transition-all cursor-pointer"
                >
                  <span>📑</span>
                  <span>+ Deliverable Section Group</span>
                </button>
                <button
                  type="button"
                  onClick={addSolo}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl border border-line bg-card text-ink font-bold px-3.5 py-2 text-xs hover:border-action/50 transition-all cursor-pointer shadow-2xs"
                >
                  <span>📦</span>
                  <span>+ Solo / Standalone Item</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-3">
              {groups.map((group, groupIdx) => {
                const renderItemRow = (line: EditableInvoiceLine, placeholder: string) => {
                  const qtyNum = Math.max(1, Number(line.qty) || 1);
                  const rateNum = Number(line.unitPrice) || 0;
                  const lineTotalCents = Math.round(qtyNum * rateNum * 100);
                  return (
                    <div key={line.id} className="rounded-xl border border-line bg-card p-3.5 sm:p-4 shadow-2xs grid gap-3">
                      <div className="grid gap-3 sm:grid-cols-12 items-end">
                        <div className="sm:col-span-5">
                          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                            Description
                          </label>
                          <TextInput
                            value={line.description}
                            onChange={(e) => updateLine(line.id, { description: e.target.value })}
                            placeholder={placeholder}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                            Qty
                          </label>
                          <TextInput
                            type="number"
                            min="1"
                            value={line.qty}
                            onChange={(e) => updateLine(line.id, { qty: e.target.value })}
                            placeholder="1"
                          />
                        </div>
                        <div className="sm:col-span-1">
                          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                            Unit
                          </label>
                          <TextInput
                            value={line.unit}
                            onChange={(e) => updateLine(line.id, { unit: e.target.value })}
                            placeholder="pcs"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                            Unit Cost ({ws?.company.currencyCode ?? "KES"})
                          </label>
                          <TextInput
                            type="number"
                            min="0"
                            value={line.unitPrice}
                            onChange={(e) => updateLine(line.id, { unitPrice: e.target.value })}
                            placeholder="0.00"
                          />
                        </div>
                        <div className="sm:col-span-2 flex items-center justify-between sm:flex-col sm:items-end sm:justify-end">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Total</p>
                          <div className="flex items-center gap-2">
                            <p className={["font-display text-base font-black tabular-nums", lineTotalCents > 0 ? "text-ink" : "text-muted/40"].join(" ")}>
                              {lineTotalCents > 0 ? <Money cents={lineTotalCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /> : <span>—</span>}
                            </p>
                            <button
                              type="button"
                              onClick={() => removeLine(line.id)}
                              className="text-muted hover:text-danger p-1 cursor-pointer"
                              title="Remove item"
                            >
                              <X className="size-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                          Spec / Variant (optional)
                        </label>
                        <TextInput
                          value={line.spec}
                          onChange={(e) => updateLine(line.id, { spec: e.target.value })}
                          placeholder="e.g. Black / L & XL / Front chest embroidery"
                        />
                      </div>
                    </div>
                  );
                };

                if (!group.sectionId) {
                  return (
                    <div key={`inv-solo-${groupIdx}`} className="grid gap-2">
                      {group.items.map((line) => renderItemRow(line, "e.g. Branded Hoodies"))}
                    </div>
                  );
                }

                return (
                  <div
                    key={`inv-group-${group.sectionId}`}
                    className="rounded-2xl border-2 border-action/40 bg-action/[0.04] p-4 space-y-3 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-action/20">
                      <div className="flex items-center gap-2">
                        <span className="flex size-6 items-center justify-center rounded-lg bg-action text-black font-black text-xs shrink-0 shadow-2xs">
                          §
                        </span>
                        <span className="text-xs font-black uppercase tracking-wider text-action">
                          Section Group {groupIdx + 1}
                        </span>
                        <span className="rounded-full bg-action/15 px-2 py-0.5 text-[10px] font-bold text-action">
                          {group.items.length} {group.items.length === 1 ? "item" : "items"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setNewLines((prev) =>
                              prev.map((l) =>
                                (l.sectionId || (l.sectionTitle?.trim() ? `sec-${l.sectionTitle.trim()}` : null)) === group.sectionId
                                  ? { ...l, sectionId: undefined, sectionTitle: undefined }
                                  : l,
                              ),
                            )
                          }
                          className="text-xs text-muted hover:text-ink px-2 py-0.5 rounded-lg border border-line bg-card transition-colors cursor-pointer"
                        >
                          Ungroup
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setNewLines((prev) =>
                              prev.filter(
                                (l) => (l.sectionId || (l.sectionTitle?.trim() ? `sec-${l.sectionTitle.trim()}` : null)) !== group.sectionId,
                              ),
                            )
                          }
                          className="text-xs text-red-600 hover:text-red-700 hover:bg-red-500/10 px-2 py-0.5 rounded-lg border border-red-500/30 bg-card transition-colors cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">
                        Package / Section Name
                      </label>
                      <TextInput
                        value={group.sectionTitle}
                        placeholder="e.g. Staff Uniform Kit or Main Branch Signage"
                        onChange={(e) => {
                          const nextTitle = e.target.value;
                          setNewLines((prev) =>
                            prev.map((r) =>
                              (r.sectionId || (r.sectionTitle?.trim() ? `sec-${r.sectionTitle.trim()}` : null)) === group.sectionId
                                ? { ...r, sectionId: group.sectionId!, sectionTitle: nextTitle }
                                : r,
                            ),
                          );
                        }}
                        className="w-full text-sm font-bold bg-background/90"
                      />
                    </div>

                    <div className="grid gap-2 pl-0 sm:pl-2">
                      {group.items.map((line) => renderItemRow(line, "Component description…"))}
                      <div className="pt-1.5 flex items-center justify-center border-t border-action/20">
                        <button
                          type="button"
                          onClick={() =>
                            setNewLines((prev) => [
                              ...prev,
                              { id: crypto.randomUUID(), description: "", spec: "", qty: "1", unit: "pcs", unitPrice: "0", sectionId: group.sectionId!, sectionTitle: group.sectionTitle },
                            ])
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold text-muted hover:text-action hover:bg-action/10 transition-all cursor-pointer"
                        >
                          <span>+ Add item to this package</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={addGroup}
                  className="w-full sm:flex-1 flex items-center justify-center gap-2 rounded-xl border border-dashed border-action/60 bg-action/5 hover:bg-action/15 py-2.5 px-4 text-xs font-extrabold text-action transition-all cursor-pointer shadow-2xs"
                >
                  <span>📑</span>
                  <span>+ Add Deliverable Section Group</span>
                </button>
                <button
                  type="button"
                  onClick={addSolo}
                  className="w-full sm:flex-1 flex items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-card hover:border-action/40 hover:text-ink py-2.5 px-4 text-xs font-bold text-muted transition-all cursor-pointer shadow-2xs"
                >
                  <span>📦</span>
                  <span>+ Add Solo / Standalone Item</span>
                </button>
              </div>

              {/* Totals Footer */}
              <div className="mt-2 flex flex-col items-end gap-1 border-t border-line/60 pt-3 text-sm">
                <div className="flex items-center gap-6">
                  <span className="text-muted">Subtotal:</span>
                  <span className="font-mono font-bold text-ink"><Money cents={subtotalCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></span>
                </div>
                {newVatMode !== "exempt" && (
                  <div className="flex items-center gap-6">
                    <span className="text-muted">VAT ({(vatRate * 100).toFixed(0)}%):</span>
                    <span className="font-mono font-bold text-ink"><Money cents={vatCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></span>
                  </div>
                )}
                <div className="flex items-center gap-6 text-base">
                  <span className="font-bold text-ink">Grand Total:</span>
                  <span className="font-display font-extrabold text-ink"><Money cents={grandTotalCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></span>
                </div>
              </div>
            </div>
          )}
        </Panel>
      </div>
    );
  }

  if (!data) return <Wait error={error || err} text="Opening the invoice…" />;
  const invoice = data.invoice;
  const isSettled = invoice.balanceCents != null && invoice.balanceCents <= 0 && invoice.status !== "draft";
  const hasBalance = (invoice.balanceCents ?? 0) > 0;

  return (
    <div className="grid gap-4 pb-4">
      {/* First Header: Document Identity & Lifecycle */}
      <StickyDetailBar
        backTo="/invoices"
        backLabel="Invoices"
        title={invoice.number || "Draft Invoice"}
        subtitle={invoice.clientName}
        badge={
          <div className="flex items-center gap-1.5">
            <span className="rounded-full border border-line bg-muted/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted">
              {invoice.kind}
            </span>
            <Pill tone={statusTone(invoice.status)}>{invoice.status}</Pill>
          </div>
        }
      >
        {invoice.status === "draft" && canManageFinance && (
          <Button variant="ghost" onClick={() => setShowDeleteModal(true)}>
            <Trash2 className="size-3.5" /> Delete Draft
          </Button>
        )}
        {invoice.status === "draft" && canManageFinance ? (
          <Button onClick={() => void run("Invoice issued", () => issueInvoice({ data: invoice.id }).then(setData))}>
            🚀 Issue Official Invoice
          </Button>
        ) : null}
      </StickyDetailBar>

      {/* Second Header: Document Output & Workflow Toolbar */}
      <div className="no-print sticky top-[52px] z-20 -mx-4 flex flex-wrap items-center justify-between gap-2 border-b border-line/60 bg-card/95 px-4 py-2 backdrop-blur-md shadow-xs sm:-mx-6 sm:px-6">
        <div className="flex items-center gap-2 text-xs text-muted">
          <span className="font-semibold text-ink">
            🧾 {invoice.status === "draft" ? "Draft Invoice" : invoice.vatMode === "exempt" ? "Invoice" : invoice.kind === "proforma" ? "Proforma Invoice" : "Tax Invoice"}
          </span>
          <span className="rounded-full border border-line bg-background px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted">
            {invoice.breakdownDisplayMode === "detailed" ? "📑 Detailed" : "📦 Summary"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <PrintOptionsDropdown
            options={printOptions}
            onChange={(next) => {
              setPrintOptions(next);
              void saveInvoice({
                data: {
                  id: invoice.id,
                  showUnitPrice: next.showUnitPrice,
                  showLineTotal: next.showLineTotal,
                },
              }).then(setData);
            }}
            fields={["showItemSpecs", "showTerms", "showBankDetails", "showAuthorityStamp", "showPreparedBy", "showApprovedBy", "showUnitPrice", "showLineTotal"]}
            breakdownMode={canManageFinance ? (invoice.breakdownDisplayMode ?? "summary") : undefined}
            onBreakdownChange={
              canManageFinance
                ? (mode) => {
                    setData((prev) =>
                      prev ? { ...prev, invoice: { ...prev.invoice, breakdownDisplayMode: mode } } : prev
                    );
                    void saveInvoice({ data: { id: invoice.id, breakdownDisplayMode: mode } }).then(setData);
                  }
                : undefined
            }
          />
          <SaveDropdown
            onSavePdf={() => triggerSavePdf()}
            onSaveWord={() =>
              void downloadDocumentDocx({
                docTitle: "Tax Invoice",
                docNumber: invoice.number || "Draft",
                company: ws.company,
                clientName: invoice.clientName,
                meta: [
                  ["Invoice Date", invoice.docDate || "—"],
                  ["Due Date", invoice.dueDate || "—"],
                  ["Kind", invoice.kind],
                  ["Status", invoice.status],
                  ...(printOptions.showPreparedBy ? [["Prepared by", printOptions.preparedBy || "—"] as [string, string]] : []),
                  ...(printOptions.showApprovedBy ? [["Approved by", printOptions.approvedByName || "—"] as [string, string]] : []),
                ],
                columns: ["No.", "Description", "Qty", "Unit", "Unit Price", "Total"],
                rows: invoice.lines.map((l, idx) => [
                  String(idx + 1),
                  l.description,
                  String(l.qtyMilli / 1000),
                  l.unit,
                  formatCurrency(l.unitPriceCents, ws.company.currencyCode, ws.company.currencySymbol),
                  formatCurrency(Math.round((l.qtyMilli / 1000) * l.unitPriceCents), ws.company.currencyCode, ws.company.currencySymbol),
                ]),
                totals: [
                  ["Grand Total", formatCurrency(invoice.totals.grandCents, ws.company.currencyCode, ws.company.currencySymbol)],
                  ["Balance Due", formatCurrency(invoice.balanceCents ?? 0, ws.company.currencyCode, ws.company.currencySymbol)],
                ],
                notes: invoice.terms,
              })
            }
          />
          <GenerateDropdown
            options={
              hasBalance && canManageFinance
                ? [
                    {
                      id: "receipt",
                      icon: "💳",
                      label: "Record Payment / Receipt",
                      description: "Post M-Pesa, bank or cash payment",
                      onClick: () => {
                        const el = document.getElementById("invoice-record-payment");
                        el?.scrollIntoView({ behavior: "smooth", block: "center" });
                      },
                    },
                  ]
                : []
            }
          />
          {canManageFinance && (
            <>
              <CopyLinkButton kind="invoice" docId={invoice.id} title={`Invoice ${invoice.number}`} />
              <SendDialog
                kind="invoice"
                entity="invoice"
                docId={invoice.id}
                title={`Invoice ${invoice.number}`}
                clientId={invoice.clientId}
              />
            </>
          )}
        </div>
      </div>

      {/* Draft Settings & Custom Payment Date (Tenders & Corporate Credit) */}
      {invoice.status === "draft" && canManageFinance && (
        <Panel title="Draft Invoice Terms & Payment Due Date">
          <p className="text-xs text-muted mb-3">
            Customize agreed payment date and tender terms before issuing the official invoice
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Invoice Date">
              <TextInput
                type="date"
                value={draftDocDate}
                onChange={(e) => setDraftDocDate(e.target.value)}
              />
            </Field>

            <Field label="Agreed Due Date (Custom Payment Date) *">
              <TextInput
                type="date"
                value={draftDueDate}
                onChange={(e) => setDraftDueDate(e.target.value)}
              />
            </Field>

            <Field label="Client LPO / Tender Reference">
              <TextInput
                value={draftLpo}
                onChange={(e) => setDraftLpo(e.target.value)}
                placeholder="e.g. LPO-8821 or Tender #104"
              />
            </Field>
          </div>

          {/* Quick Due Date Presets for Tenders */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted">Quick terms preset:</span>
            <button
              type="button"
              onClick={() => {
                setDraftDueDate(draftDocDate || todayNairobi());
                setDraftTerms("Payment terms: 100% upon delivery and handover.");
              }}
              className="rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-muted hover:border-action/50 hover:text-ink transition-all"
            >
              💵 Cash on Delivery
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftDueDate(addDays(draftDocDate || todayNairobi(), 15));
                setDraftTerms("Payment terms: Net 15 days from delivery.");
              }}
              className="rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-muted hover:border-action/50 hover:text-ink transition-all"
            >
              📅 Net 15 Days
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftDueDate(addDays(draftDocDate || todayNairobi(), 30));
                setDraftTerms("Tender terms: Pre-financed supply. Full payment due strictly within 30 days of delivery.");
              }}
              className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 transition-all"
            >
              🏛️ Net 30 Days (Tender Credit)
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftDueDate(addDays(draftDocDate || todayNairobi(), 60));
                setDraftTerms("Tender terms: Pre-financed supply. Full payment due strictly within 60 days of delivery.");
              }}
              className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 transition-all"
            >
              🏛️ Net 60 Days (Tender Credit)
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftDueDate(addDays(draftDocDate || todayNairobi(), 90));
                setDraftTerms("Tender terms: Pre-financed supply. Full payment due strictly within 90 days of delivery.");
              }}
              className="rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-muted hover:border-action/50 hover:text-ink transition-all"
            >
              🏛️ Net 90 Days (Government Tender)
            </button>
          </div>

          <div className="mt-3">
            <Field label="Invoice Terms & Conditions (printed on invoice)">
              <TextInput
                value={draftTerms}
                onChange={(e) => setDraftTerms(e.target.value)}
                placeholder="Payment terms printed on the invoice..."
              />
            </Field>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-line/60 pt-2.5">
            <p className="text-xs text-muted">
              {draftDueDate ? `Due date: ${draftDueDate}` : "No due date set"}
            </p>
            <Button
              variant="gold"
              onClick={() =>
                void run("Invoice terms saved", () =>
                  saveInvoice({
                    data: {
                      id: invoice.id,
                      docDate: draftDocDate,
                      dueDate: draftDueDate,
                      lpoNumber: draftLpo,
                      terms: draftTerms,
                    },
                  }).then(setData),
                )
              }
            >
              💾 Save Invoice Terms
            </Button>
          </div>
        </Panel>
      )}

      {/* Printable Invoice Paper component */}
      <DocumentSignoffFields
        preparedBy={printOptions.preparedBy}
        approvedByName={printOptions.approvedByName}
        onChange={(field, value) =>
          setPrintOptions((current) => ({ ...current, [field]: value }))
        }
        onSave={(field, value) =>
          void run("Document sign-off saved", () =>
            saveInvoice({
              data: field === "preparedBy"
                ? { id: invoice.id, preparedBy: value }
                : { id: invoice.id, approvedByName: value },
            }).then(setData)
          )
        }
        disabled={!canManageFinance || invoice.status !== "draft"}
      />
      <InvoicePaper company={ws.company} invoice={invoice} words={data.words} receipts={data.receipts} printOptions={printOptions} />

      {/* Official Receipts section if any */}
      {data.receipts && data.receipts.length > 0 && (
        <Panel
          title="Official Receipts Issued"
          action={
            <span className="text-xs font-bold text-emerald-600 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-300/30">
              {data.receipts.length} {data.receipts.length === 1 ? "Receipt" : "Receipts"}
            </span>
          }
        >
          <div className="divide-y divide-line/50 rounded-xl border border-line overflow-hidden bg-background/20">
            {data.receipts.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <Link
                      to="/payments/$receiptId"
                      params={{ receiptId: r.id }}
                      className="font-mono font-bold text-action hover:underline flex items-center gap-1 text-base"
                    >
                      🧾 {r.number}
                    </Link>
                    <Pill tone={statusTone(r.status)}>{r.status}</Pill>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-muted">
                    <span>Paid: <strong className="text-ink">{r.paidOn}</strong></span>
                    <span>·</span>
                    <span className="capitalize font-semibold">{r.method}</span>
                    {r.reference ? <span>· Ref: <span className="font-mono">{r.reference}</span></span> : null}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="font-display font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums text-base">
                      {formatCurrency(r.amountCents, ws?.company.currencyCode, ws?.company.currencySymbol)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <CopyLinkButton kind="receipt" docId={r.id} title={`Receipt ${r.number}`} />
                    <Link
                      to="/payments/$receiptId"
                      params={{ receiptId: r.id }}
                      className="rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs font-bold text-ink hover:border-action/40 transition-colors"
                    >
                      View Receipt →
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* Credit notes list if any */}
      {data.credits && data.credits.length > 0 && (
        <Panel title="Credit Notes Applied">
          <div className="divide-y divide-line/50 rounded-xl border border-line overflow-hidden">
            {data.credits.map((cn) => (
              <div key={cn.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div>
                  <span className="font-bold text-ink">{cn.number}</span>
                  <p className="text-xs text-muted">{cn.reason}</p>
                </div>
                <div className="text-right">
                  <span className="font-semibold text-danger tabular-nums">
                    − <Money cents={cn.amountCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                  </span>
                  <p className="text-[10px] text-muted capitalize">{cn.status}</p>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* Record Payment Section */}
      {invoice.status !== "draft" && invoice.status !== "void" && canManageFinance ? (
        <div id="invoice-record-payment">
        <Panel
          title="Record Payment & Issue Receipt"
          action={
            isSettled ? (
              <span className="text-xs font-bold text-emerald-600 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-300/30">
                ✓ Fully Settled
              </span>
            ) : undefined
          }
        >
          {hasBalance ? (
            <div className="grid gap-4">
              <div className="rounded-xl border border-amber-400/30 bg-amber-50/50 p-4 dark:bg-amber-900/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    Outstanding Balance Due
                  </span>
                  <p className="font-display text-2xl font-black text-ink">
                    <Money cents={invoice.balanceCents ?? 0} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                  </p>
                  <p className="text-xs text-muted">{data.balanceWords}</p>
                </div>
                <Button
                  variant="ghost"
                  type="button"
                  className="text-xs self-start sm:self-center"
                  onClick={() => setAmount(formatKes(invoice.balanceCents ?? 0))}
                >
                  ⚡ Set Full Balance
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Field label={`Amount Received (${ws?.company.currencyCode ?? "KES"}) *`}>
                  <TextInput
                    value={amount}
                    inputMode="decimal"
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                  />
                </Field>

                <Field label="Payment Date *">
                  <TextInput
                    type="date"
                    value={paidOn}
                    onChange={(e) => setPaidOn(e.target.value)}
                  />
                </Field>

                <Field label="Payment Method">
                  <Select value={method} onChange={(e) => setMethod(e.target.value)}>
                    <option value="mpesa">📱 M-Pesa</option>
                    <option value="bank">🏛️ Bank Transfer / EFT</option>
                    <option value="cheque">📝 Cheque</option>
                    <option value="cash">💵 Cash</option>
                  </Select>
                </Field>

                <Field label="Reference / Code">
                  <div className="flex gap-1.5">
                    <TextInput
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      placeholder={method === "mpesa" ? "e.g. QKH71..." : "Ref / Cheque #"}
                      className="flex-1"
                    />
                    {method === "mpesa" && reference.trim() ? (
                      <Button
                        variant="ghost"
                        className="text-xs px-2.5 h-auto shrink-0"
                        title="Validate code format"
                        onClick={() =>
                          void run("Validated", () =>
                            checkMpesa({ data: reference }).then((hit) => {
                              if (!hit.ok) throw new Error(hit.note);
                            }),
                          )
                        }
                      >
                        Check
                      </Button>
                    ) : null}
                  </div>
                </Field>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-line/60">
                <Button
                  onClick={() =>
                    void run("Receipt issued", () =>
                      recordPayment({
                        data: {
                          invoiceId: invoice.id,
                          amountCents: parseKes(amount) ?? 0,
                          method,
                          reference,
                          paidOn,
                        },
                      }).then((res) => navigate({ to: "/payments/$receiptId", params: { receiptId: res.receiptId } })),
                    )
                  }
                >
                  💳 Record Payment &amp; Generate Receipt
                </Button>

                <button
                  type="button"
                  onClick={() => setShowCreditForm((v) => !v)}
                  className="text-xs font-semibold text-muted hover:text-action transition-colors"
                >
                  {showCreditForm ? "− Cancel credit note" : "+ Issue credit note"}
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 text-center">
              <p className="text-sm font-semibold text-emerald-600">
                No balance remaining on this invoice. All payments have been received and receipts issued.
              </p>
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => setShowCreditForm((v) => !v)}
                  className="text-xs font-semibold text-muted hover:text-action underline"
                >
                  {showCreditForm ? "Hide credit note form" : "Need to issue a credit note or refund?"}
                </button>
              </div>
            </div>
          )}

          {/* Credit note foldout */}
          {showCreditForm && (
            <div className="mt-4 rounded-xl border border-line bg-background/50 p-4 grid gap-3">
              <p className="text-xs font-bold text-ink uppercase tracking-wider">Issue Credit Note</p>
              <div className="grid gap-3 sm:grid-cols-[12rem_1fr_auto] items-end">
                <Field label={`Credit Amount (${ws?.company.currencyCode ?? "KES"})`}>
                  <TextInput
                    value={credit}
                    inputMode="decimal"
                    onChange={(e) => setCredit(e.target.value)}
                    placeholder="0.00"
                  />
                </Field>
                <Field label="Reason / Justification">
                  <TextInput
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Agreed discount, returned banner, damaged sign"
                  />
                </Field>
                <Button
                  variant="ghost"
                  onClick={() =>
                    void run("Credit note raised", () =>
                      createCreditNote({
                        data: {
                          invoiceId: invoice.id,
                          amountCents: parseKes(credit) ?? 0,
                          reason,
                        },
                      }).then((res) => {
                        setData(res);
                        setCredit("");
                        setReason("");
                        setShowCreditForm(false);
                      }),
                    )
                  }
                >
                  Apply Credit Note
                </Button>
              </div>
            </div>
          )}
        </Panel>
        </div>
      ) : null}
      <ConfirmDeleteDialog
        isOpen={showDeleteModal}
        title={`Delete Draft Invoice ${invoice.number || "Draft"}?`}
        message="This unissued draft invoice will be permanently removed. It cannot be recovered."
        confirmWord={invoice.number || "DELETE"}
        warningDetails={[
          "Only drafts without payments, receipts, credit notes, attachments, or share links can be deleted.",
          "Issued invoices must be corrected with a credit note, not erased.",
        ]}
        loading={deleteLoading}
        onConfirm={async () => {
          setDeleteLoading(true);
          try {
            await run("Draft invoice deleted", async () => {
              await deleteDraftInvoice({ data: invoice.id });
              navigate({ to: "/invoices" });
            });
          } finally {
            setDeleteLoading(false);
          }
        }}
        onCancel={() => setShowDeleteModal(false)}
      />
    </div>
  );
}

// ─── Direct Record Payment & Receipt Modal ──────────────────────────────────────

// ─── Payments / Receipts list page ─────────────────────────────────────────────

export function PaymentsPage() {
  const { ws } = useWs();
  const canManageFinance = hasPermission(ws?.effectivePermissions ?? ws?.role, "manageFinance");
  const navigate = useNavigate();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listPayments>> | null>(null);
  const [error, setError] = useState("");
  const [methodFilter, setMethodFilter] = useState("all");

  const load = () => {
    listPayments()
      .then(setRows)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load payments"));
  };

  useEffect(() => {
    load();
  }, []);

  const totalCollected = useMemo(() => {
    return rows?.reduce((acc, p) => acc + (p.status !== "void" ? p.amountCents : 0), 0) ?? 0;
  }, [rows]);

  const filtered = rows?.filter((p) => {
    if (methodFilter === "all") return true;
    return p.method?.toLowerCase() === methodFilter;
  }) ?? [];

  return (
    <div className="grid gap-4">
      <PageTitle title="Payments & Receipts" onRefresh={load}>
        {canManageFinance && <Button variant="gold" onClick={() => navigate({ to: "/payments/$receiptId", params: { receiptId: "new" } })}>
          <Plus className="size-4" /> Record Payment
        </Button>}
      </PageTitle>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="text-sm text-muted">
          Incoming funds recorded against invoices or on-account deposits with official receipts
        </p>
        {totalCollected > 0 && (
          <div className="rounded-2xl border border-emerald-400/30 bg-emerald-50/50 px-4 py-2.5 text-right dark:bg-emerald-900/10">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Total Collected</span>
            <p className="font-display text-lg font-black text-ink">
              <Money cents={totalCollected} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
            </p>
          </div>
        )}
      </div>

      <div className="flex gap-1.5 flex-wrap items-center">
        {[
          { key: "all", label: "All Methods" },
          { key: "mpesa", label: "📱 M-Pesa" },
          { key: "bank", label: "🏛️ Bank" },
          { key: "cheque", label: "📝 Cheque" },
          { key: "cash", label: "💵 Cash" },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setMethodFilter(f.key)}
            className={[
              "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all",
              methodFilter === f.key
                ? "border-action/60 bg-action/10 text-action"
                : "border-line/60 bg-background/50 text-muted hover:border-action/30 hover:text-ink",
            ].join(" ")}
          >
            {f.label}
          </button>
        ))}
        {rows && (
          <span className="ml-2 text-xs text-muted">
            {filtered.length} payment{filtered.length !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      {!rows ? (
        <Wait error={error} text="Loading payments…" />
      ) : filtered.length === 0 ? (
        <Empty text="No payments recorded yet. Click '+ Record Payment' above." />
      ) : (
        <div className="grid gap-3">
          {filtered.map((row) => {
            const isVoid = (row.receiptStatus || row.status) === "void";
            return (
              <div
                key={row.id}
                className={[
                  "rounded-2xl border bg-card p-4 shadow-2xs transition-all",
                  isVoid ? "border-dashed border-line/60 opacity-60" : "border-line",
                ].join(" ")}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {row.receiptId ? (
                        <Link
                          to="/payments/$receiptId"
                          params={{ receiptId: row.receiptId }}
                          className="font-display text-sm font-extrabold text-action hover:underline"
                        >
                          🧾 {row.receiptNumber}
                        </Link>
                      ) : (
                        <span className="font-display text-sm font-bold text-muted">No receipt</span>
                      )}
                      <Pill tone={statusTone(row.receiptStatus || row.status)}>
                        {row.receiptStatus || row.status}
                      </Pill>
                    </div>

                    <p className="mt-1 text-sm font-semibold text-ink">{row.clientName}</p>

                    <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-muted">
                      {row.invoiceId ? (
                        <Link
                          to="/invoices/$invoiceId"
                          params={{ invoiceId: row.invoiceId }}
                          className="hover:underline font-medium text-ink/70"
                        >
                          Invoice: {row.invoiceNumber}
                        </Link>
                      ) : (
                        <span className="rounded bg-background/80 px-1.5 py-0.5 text-[11px] font-medium text-muted">
                          On-Account Deposit
                        </span>
                      )}
                      <span>·</span>
                      <span className="capitalize font-medium">
                        {row.method} {row.reference ? `(${row.reference})` : ""}
                      </span>
                      <span>·</span>
                      <span>{row.paidOn}</span>
                    </div>
                  </div>

                  <div className="text-right shrink-0 flex flex-col items-end">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Amount</p>
                    <p className="font-display text-base font-extrabold text-emerald-700 dark:text-emerald-400">
                      <Money cents={row.amountCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      {row.receiptId && (
                        <CopyLinkButton
                          kind="receipt"
                          docId={row.receiptId}
                          title={`Receipt ${row.receiptNumber}`}
                        />
                      )}
                      {row.receiptId && (
                        <Link
                          to="/payments/$receiptId"
                          params={{ receiptId: row.receiptId }}
                          className="rounded-lg border border-line bg-background/50 px-2.5 py-1 text-xs font-semibold text-muted hover:text-action hover:border-action/40 transition-all"
                        >
                          View →
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Single Receipt detail page ────────────────────────────────────────────────

export function ReceiptPage({ receiptId }: { receiptId: string }) {
  const { ws, error } = useWs();
  const canManageFinance = hasPermission(ws?.effectivePermissions ?? ws?.role, "manageFinance");
  const navigate = useNavigate();
  const isNew = receiptId === "new";
  const [receipt, setReceipt] = useState<Awaited<ReturnType<typeof getReceipt>> | null>(null);
  const [err, setErr] = useState("");
  const [printOptions, setPrintOptions] = useState<Required<DocumentPrintOptions>>({ ...DEFAULT_DOC_PRINT_OPTIONS });

  // New Payment (/payments/new) state
  const [clients, setClients] = useState<Awaited<ReturnType<typeof listClients>>>([]);
  const [clientId, setClientId] = useState("");
  const [unpaidInvoices, setUnpaidInvoices] = useState<Awaited<ReturnType<typeof listClientUnpaidInvoices>>>([]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [amountShillings, setAmountShillings] = useState("");
  const [method, setMethod] = useState<"mpesa" | "bank" | "cheque" | "cash">("mpesa");
  const [reference, setReference] = useState("");
  const [paidOn, setPaidOn] = useState(todayNairobi());
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isNew) {
      if (!canManageFinance) return;
      listClients({ data: "" }).then(setClients).catch(() => undefined);
      return;
    }
    getReceipt({ data: receiptId })
      .then(setReceipt)
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : "Not found"));
  }, [receiptId, isNew, canManageFinance]);

  const handleClientChange = async (newClientId: string) => {
    setClientId(newClientId);
    setSelectedInvoiceId("");
    if (!newClientId) {
      setUnpaidInvoices([]);
      setAmountShillings("");
      return;
    }
    setLoadingInvoices(true);
    try {
      const invs = await listClientUnpaidInvoices({ data: newClientId });
      setUnpaidInvoices(invs);
      if (invs.length > 0) {
        setSelectedInvoiceId(invs[0].id);
        setAmountShillings(String(invs[0].balanceCents / 100));
      } else {
        setSelectedInvoiceId("");
        setAmountShillings("");
      }
    } catch {
      setUnpaidInvoices([]);
    } finally {
      setLoadingInvoices(false);
    }
  };

  const handleInvoiceSelect = (invId: string) => {
    setSelectedInvoiceId(invId);
    const chosen = unpaidInvoices.find((i) => i.id === invId);
    if (chosen) {
      setAmountShillings(String(chosen.balanceCents / 100));
    }
  };

  const handleRecordNewPayment = async () => {
    if (!clientId) {
      alert("Please select a client.");
      return;
    }
    const cents = parseKes(amountShillings) ?? 0;
    if (cents <= 0) {
      alert("Please enter a valid payment amount.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await recordDirectPayment({
        data: {
          clientId,
          invoiceId: selectedInvoiceId || undefined,
          amountCents: cents,
          method,
          reference: reference.trim().toUpperCase(),
          paidOn,
        },
      });
      navigate({ to: "/payments/$receiptId", params: { receiptId: res.receiptId } });
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to record payment.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!ws) return <Wait error={error || err} text="Loading workspace…" />;

  if (isNew) {
    if (!canManageFinance) {
      return <Wait error="Finance management is not available for this role." text="Access restricted" />;
    }
    const selectedClient = clients.find((c) => c.id === clientId);
    const chosenInvoice = unpaidInvoices.find((i) => i.id === selectedInvoiceId);
    const enteredCents = parseKes(amountShillings) ?? 0;
    const remainingAfterCents = chosenInvoice ? Math.max(0, chosenInvoice.balanceCents - enteredCents) : null;

    return (
      <div className="grid gap-4 pb-16">
        {/* Layer 0: Sticky Top Header */}
        <StickyDetailBar
          backTo="/payments"
          backLabel="Payments"
          title="Record Payment & Issue Receipt"
          subtitle={selectedClient ? selectedClient.name : "Select client & allocate payment"}
        >
          <Button
            variant="gold"
            disabled={submitting || !clientId || enteredCents <= 0}
            onClick={() => void handleRecordNewPayment()}
            className="h-9 text-xs px-3.5 font-bold"
          >
            💾 {submitting ? "Issuing Receipt…" : "Record & Issue Receipt"}
          </Button>
        </StickyDetailBar>

        {/* Layer 1: Client & Invoice Allocation */}
        <Panel title="1. Client &amp; Invoice Allocation">
          <div className="grid gap-4">
            <Field label="Client *">
              <Select value={clientId} onChange={(e) => void handleClientChange(e.target.value)}>
                <option value="">— Select Client —</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.town ? `(${c.town})` : ""}
                  </option>
                ))}
              </Select>
            </Field>

            {clientId && (
              <div className="rounded-2xl border border-line bg-background/40 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted">
                    Allocation Target
                  </span>
                  {loadingInvoices && <span className="text-xs text-muted">Checking unpaid invoices…</span>}
                </div>

                <div className="grid gap-2">
                  <label
                    className={[
                      "flex items-center justify-between gap-2 rounded-xl border p-3 text-xs cursor-pointer transition-all",
                      !selectedInvoiceId
                        ? "border-action/60 bg-action/10 font-bold text-ink"
                        : "border-line/70 bg-card text-muted hover:border-action/30 hover:text-ink",
                    ].join(" ")}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="allocation"
                        checked={!selectedInvoiceId}
                        onChange={() => setSelectedInvoiceId("")}
                        className="accent-action"
                      />
                      <span>On-Account Deposit / Advance Credit (No specific invoice)</span>
                    </div>
                  </label>

                  {unpaidInvoices.map((inv) => (
                    <label
                      key={inv.id}
                      className={[
                        "flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-xs cursor-pointer transition-all",
                        selectedInvoiceId === inv.id
                          ? "border-action/60 bg-action/10 font-bold text-ink"
                          : "border-line/70 bg-card hover:border-action/30",
                      ].join(" ")}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="allocation"
                          checked={selectedInvoiceId === inv.id}
                          onChange={() => handleInvoiceSelect(inv.id)}
                          className="accent-action"
                        />
                        <span>{inv.number} · {inv.projectTitle || "Invoice"}</span>
                      </div>
                      <span className="tabular-nums text-action font-bold">
                        Balance Due: {formatCurrency(inv.balanceCents, ws?.company.currencyCode, ws?.company.currencySymbol)}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Panel>

        {/* Layer 2: Payment Method, Amount & Reference */}
        <Panel title="2. Payment Details &amp; Method">
          <div className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Field label={`Amount Received (${ws?.company.currencyCode ?? "KES"}) *`}>
                  <TextInput
                    value={amountShillings}
                    onChange={(e) => setAmountShillings(e.target.value)}
                    placeholder="e.g. 50,000"
                  />
                </Field>
                {chosenInvoice && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-2xs">
                    <span className="text-muted font-semibold">Quick split:</span>
                    <button
                      type="button"
                      onClick={() => setAmountShillings(String(chosenInvoice.balanceCents / 100))}
                      className="rounded-lg border border-line bg-background/60 px-2 py-0.5 font-semibold text-muted hover:border-action/50 hover:text-ink cursor-pointer"
                    >
                      100% ({formatCurrency(chosenInvoice.balanceCents, ws?.company.currencyCode, ws?.company.currencySymbol)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAmountShillings(String(Math.round(chosenInvoice.balanceCents / 2) / 100))}
                      className="rounded-lg border border-line bg-background/60 px-2 py-0.5 font-semibold text-muted hover:border-action/50 hover:text-ink cursor-pointer"
                    >
                      50% Deposit
                    </button>
                  </div>
                )}
              </div>

              <Field label="Payment Date *">
                <TextInput
                  type="date"
                  value={paidOn}
                  onChange={(e) => setPaidOn(e.target.value)}
                />
              </Field>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-muted mb-2">
                Payment Method *
              </label>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[
                  { key: "mpesa", label: "📱 M-Pesa" },
                  { key: "bank", label: "🏛️ Bank Wire" },
                  { key: "cash", label: "💵 Cash" },
                  { key: "cheque", label: "📝 Cheque" },
                ].map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setMethod(m.key as never)}
                    className={[
                      "rounded-xl border p-3 text-xs font-bold text-center transition-all cursor-pointer",
                      method === m.key
                        ? "border-action bg-action/15 text-action shadow-xs"
                        : "border-line bg-background/50 text-muted hover:border-action/40 hover:text-ink",
                    ].join(" ")}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <Field
              label={
                method === "mpesa"
                  ? "M-Pesa Confirmation Code (e.g. SBA123XYZ0)"
                  : method === "bank"
                    ? "Bank Transfer / EFT Reference"
                    : method === "cheque"
                      ? "Cheque Number"
                      : "Cash Receipt / Voucher Ref (optional)"
              }
            >
              <TextInput
                value={reference}
                onChange={(e) => setReference(e.target.value.toUpperCase())}
                placeholder={
                  method === "mpesa"
                    ? "e.g. TCH987ABCD"
                    : method === "cheque"
                      ? "e.g. CHQ-004521"
                      : "e.g. EFT-99201"
                }
              />
            </Field>
          </div>
        </Panel>

        {/* Layer 3: Live Receipt Summary */}
        <Panel title="3. Receipt Summary">
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            <div className="flex justify-between sm:block">
              <span className="text-xs text-muted block">Client</span>
              <span className="font-bold text-ink">{selectedClient?.name || "—"}</span>
            </div>
            <div className="flex justify-between sm:block">
              <span className="text-xs text-muted block">Allocation</span>
              <span className="font-bold text-ink">
                {chosenInvoice ? `${chosenInvoice.number} (${chosenInvoice.projectTitle || "Invoice"})` : "On-Account Deposit"}
              </span>
            </div>
            <div className="flex justify-between sm:block">
              <span className="text-xs text-muted block">Amount Receiving</span>
              <span className="font-display text-lg font-extrabold text-emerald-700 dark:text-emerald-400">
                {enteredCents > 0 ? formatCurrency(enteredCents, ws?.company.currencyCode, ws?.company.currencySymbol) : "—"}
              </span>
            </div>
            {remainingAfterCents !== null && (
              <div className="flex justify-between sm:block">
                <span className="text-xs text-muted block">Remaining Invoice Balance</span>
                <span className="font-mono font-bold text-ink">{formatCurrency(remainingAfterCents, ws?.company.currencyCode, ws?.company.currencySymbol)}</span>
              </div>
            )}
          </div>
        </Panel>
      </div>
    );
  }

  if (!receipt) return <Wait error={error || err} text="Opening the receipt…" />;

  return (
    <div className="grid gap-4 pb-4">
      {/* First Header: Document Identity & Lifecycle */}
      <StickyDetailBar
        backTo="/payments"
        backLabel="Payments"
        title={receipt.number || "Official Receipt"}
        subtitle={receipt.clientName}
        badge={<Pill tone={statusTone(receipt.status)}>{receipt.status}</Pill>}
      >
        {receipt.status !== "void" && canManageFinance ? (
          <div className="flex flex-wrap items-center gap-2">
            {receipt.verificationStatus !== "verified" && (
              <Button
                variant="gold"
                onClick={() => {
                  const reference = window.prompt("Enter the independent verification reference:");
                  if (!reference?.trim()) return;
                  void run("Payment verified", () =>
                    verifyPayment({
                      data: { paymentId: receipt.paymentId, verificationReference: reference.trim() },
                    }).then(setReceipt),
                  );
                }}
              >
                Mark Verified
              </Button>
            )}
            <Button
              variant="danger"
              onClick={() =>
                void run("Receipt voided", () =>
                  voidReceipt({
                    data: { receiptId: receipt.id, reason: "Voided by the office" },
                  }).then(setReceipt),
                )
              }
            >
              Void Receipt
            </Button>
          </div>
        ) : null}
      </StickyDetailBar>

      {receipt.status !== "void" && (
        <Panel title="Payment Verification">
          {receipt.verificationStatus === "verified" ? (
            <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
              Independently verified · {receipt.verificationReference}
              {receipt.verifiedAt ? ` · ${receipt.verifiedAt.slice(0, 10)}` : ""}
            </p>
          ) : (
            <p className="text-xs text-muted">
              Recorded only. An M-Pesa code or mock match is not verification until supported by an independent statement or bank evidence.
            </p>
          )}
        </Panel>
      )}

      {/* Second Header: Document Output Toolbar */}
      <div className="no-print sticky top-[52px] z-20 -mx-4 flex flex-wrap items-center justify-between gap-2 border-b border-line/60 bg-card/95 px-4 py-2 backdrop-blur-md shadow-xs sm:-mx-6 sm:px-6">
        <span className="text-xs font-semibold text-muted">🧾 Official Receipt</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <PrintOptionsDropdown
            options={printOptions}
            onChange={setPrintOptions}
            fields={["showAuthorityStamp"]}
          />
          <SaveDropdown
            onSavePdf={() => triggerSavePdf()}
            onSaveWord={() =>
              void downloadDocumentDocx({
                docTitle: "Official Receipt",
                docNumber: receipt.number || "Receipt",
                company: ws.company,
                clientName: receipt.clientName,
                meta: [
                  ["Date", receipt.paidOn || "—"],
                  ["Method", receipt.method || "—"],
                  ["Reference", receipt.reference || "—"],
                  ["Status", receipt.status],
                ],
                columns: ["Description", "Amount"],
                rows: [
                  [
                    receipt.invoiceNumber ? `Payment for ${receipt.invoiceNumber}` : "Payment received",
                    formatCurrency(receipt.amountCents, ws.company.currencyCode, ws.company.currencySymbol),
                  ],
                ],
                totals: [
                  ["Total Received", formatCurrency(receipt.amountCents, ws.company.currencyCode, ws.company.currencySymbol)],
                ],
              })
            }
          />
          {canManageFinance && (
            <>
              <CopyLinkButton kind="receipt" docId={receipt.id} title={`Receipt ${receipt.number}`} />
              <SendDialog
                kind="receipt"
                entity="receipt"
                docId={receipt.id}
                title={`Receipt ${receipt.number}`}
                clientId={receipt.clientId}
              />
            </>
          )}
        </div>
      </div>

      <ReceiptPaper
        company={ws.company}
        number={receipt.number}
        clientName={receipt.clientName}
        amountCents={receipt.amountCents}
        words={receipt.words}
        method={receipt.method}
        reference={receipt.reference}
        paidOn={receipt.paidOn}
        invoiceNumber={receipt.invoiceNumber}
        status={receipt.status}
        printOptions={printOptions}
      />
    </div>
  );
}

// ─── Catalog Item Photos Manager ──────────────────────────────────────────────

// ─── Client-side WebP image compressor & converter ──────────────────────────

async function convertFileToWebp(file: File, maxDimension = 1600, quality = 0.85): Promise<{ base64: string; filename: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Failed to load image"));
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas context unavailable"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        // Convert to WebP format
        const dataUrl = canvas.toDataURL("image/webp", quality);
        const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
        const baseName = file.name.replace(/\.[^/.]+$/, "");
        resolve({
          base64,
          filename: `${baseName}.webp`,
        });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

function ItemPhotos({ itemId, canEdit }: { itemId: string; canEdit: boolean }) {
  const [photos, setPhotos] = useState<Awaited<ReturnType<typeof listFiles>>>([]);
  const [photoData, setPhotoData] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  const loadPhotos = useCallback(() => {
    listFiles({ data: { entity: "catalog", entityId: itemId } })
      .then((files) => {
        setPhotos(files);
        // Load data urls for image previews
        files.forEach((file) => {
          if (!photoData[file.id]) {
            getFile({ data: file.id })
              .then((res) => {
                setPhotoData((prev) => ({ ...prev, [file.id]: `data:${res.mime};base64,${res.dataBase64}` }));
              })
              .catch(() => undefined);
          }
        });
      })
      .catch(() => setPhotos([]));
  }, [itemId]);

  useEffect(() => {
    loadPhotos();
  }, [loadPhotos]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (photos.length >= 4) {
      alert("Maximum 4 photos allowed per catalog item.");
      return;
    }
    setUploading(true);
    try {
      // Automatically convert & compress image to high-efficiency WebP before upload
      const { base64, filename } = await convertFileToWebp(file);
      await uploadFile({
        data: {
          entity: "catalog",
          entityId: itemId,
          filename,
          mime: "image/webp",
          dataBase64: base64,
        },
      });
      loadPhotos();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to convert or upload image.");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (fileId: string) => {
    if (!confirm("Remove this photo?")) return;
    await deleteFile({ data: fileId });
    setPhotos((prev) => prev.filter((p) => p.id !== fileId));
    if (selectedPhoto && photoData[fileId] === selectedPhoto) {
      setSelectedPhoto(null);
    }
  };

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
          Product Photos ({photos.length}/4)
        </span>
        {canEdit && photos.length < 4 && (
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-action cursor-pointer hover:underline">
            <Camera className="size-3.5" />
            {uploading ? "Uploading…" : "+ Add Photo"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={uploading}
              onChange={handleUpload}
            />
          </label>
        )}
      </div>

      {photos.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line/70 p-4 text-center">
          <Camera className="mx-auto size-6 text-muted/40 mb-1" />
          <p className="text-xs text-muted">No photos yet for this product</p>
          {canEdit && (
            <label className="mt-2 inline-block rounded-lg bg-action/10 px-3 py-1 text-xs font-semibold text-action cursor-pointer hover:bg-action/20">
              📸 Take or Upload Photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={handleUpload}
              />
            </label>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-2">
          {photos.map((photo) => {
            const src = photoData[photo.id];
            return (
              <div
                key={photo.id}
                className="group relative aspect-square overflow-hidden rounded-xl border border-line bg-background shadow-2xs"
              >
                {src ? (
                  <img
                    src={src}
                    alt={photo.filename}
                    onClick={() => setSelectedPhoto(src)}
                    className="h-full w-full object-cover cursor-pointer hover:scale-105 transition-transform"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-muted">…</div>
                )}
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(photo.id)}
                    className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                    title="Delete photo"
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox Modal */}
      {selectedPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setSelectedPhoto(null)}
        >
          <div className="relative max-h-[90vh] max-w-2xl overflow-hidden rounded-2xl bg-card p-2 shadow-2xl">
            <button
              type="button"
              onClick={() => setSelectedPhoto(null)}
              className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-black/70 text-white font-bold hover:bg-black"
            >
              ✕
            </button>
            <img src={selectedPhoto} alt="Product view" className="max-h-[80vh] w-auto rounded-xl object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Catalog Page ─────────────────────────────────────────────────────────────

export function CatalogPage() {
  const { ws } = useWs();
  const permissions = ws?.effectivePermissions ?? ws?.role;
  const canViewCommercialPricing = hasPermission(permissions, "viewCommercialPricing");
  const canViewCosts = hasPermission(ws?.effectivePermissions ?? ws?.role, "viewCosts");
  const canEditCatalog = hasPermission(permissions, "write") && canViewCommercialPricing;
  const canManagePricing =
    canEditCatalog && hasPermission(permissions, "editPricing");
  const canEditCosts = hasPermission(ws?.effectivePermissions ?? ws?.role, "editCosts");
  const navigate = useNavigate();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listCatalog>> | null>(null);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [divisionFilter, setDivisionFilter] = useState<"all" | "branding" | "signage">("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [selectedItem, setSelectedItem] = useState<Awaited<ReturnType<typeof listCatalog>>[number] | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCatalogImport, setShowCatalogImport] = useState(false);
  const [deletingItem, setDeletingItem] = useState<Awaited<ReturnType<typeof listCatalog>>[number] | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // BOM downward breakdown state for catalog item
  const [newCatalogBreakdown, setNewCatalogBreakdown] = useState<
    { id: string; name: string; qty: number; unit: string; unitPriceCents: number }[]
  >([]);
  const [showCatalogBom, setShowCatalogBom] = useState(false);
  const [editingItem, setEditingItem] = useState<Awaited<ReturnType<typeof listCatalog>>[number] | null>(null);

  // New item form draft state
  const {
    state: catalogDraft,
    updateField: updateCatalogField,
    clearDraft: clearCatalogDraft,
    hasDraft: hasCatalogDraft,
  } = useFormDraft("new-catalog-item", {
    name: "",
    description: "",
    category: "",
    price: "",
    cost: "",
    unit: "pcs",
    division: "branding" as "branding" | "signage",
    pricingType: "piece" as "piece" | "sqm" | "letter" | "linear" | "lump" | "apparel",
  });

  // Photos state for new item modal
  const [newItemPhotos, setNewItemPhotos] = useState<{ base64: string; filename: string; preview: string }[]>([]);
  const [convertingPhoto, setConvertingPhoto] = useState(false);

  const refreshCatalog = () => {
    listCatalog().then(setRows).catch(() => setRows([]));
    listCatalogThumbnails().then(setThumbnails).catch(() => setThumbnails({}));
  };

  useEffect(() => {
    refreshCatalog();
  }, []);

  const categories = useMemo(() => {
    if (!rows) return [];
    const set = new Set<string>();
    rows.forEach((r) => {
      if (r.category?.trim()) set.add(r.category.trim());
    });
    return Array.from(set).sort();
  }, [rows]);

  const filtered = useMemo(() => {
    if (!rows) return [];
    return rows.filter((item) => {
      if (divisionFilter !== "all" && item.division !== divisionFilter) return false;
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchName = item.name.toLowerCase().includes(q);
        const matchCat = item.category?.toLowerCase().includes(q);
        const matchDesc = item.description?.toLowerCase().includes(q);
        if (!matchName && !matchCat && !matchDesc) return false;
      }
      return true;
    });
  }, [rows, divisionFilter, categoryFilter, search]);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    if (newItemPhotos.length >= 4) {
      alert("Maximum 4 photos allowed per catalog item.");
      return;
    }
    setConvertingPhoto(true);
    try {
      const added: { base64: string; filename: string; preview: string }[] = [];
      for (let i = 0; i < files.length && newItemPhotos.length + added.length < 4; i++) {
        const file = files[i];
        if (!file) continue;
        const { base64, filename } = await convertFileToWebp(file);
        added.push({
          base64,
          filename,
          preview: `data:image/webp;base64,${base64}`,
        });
      }
      setNewItemPhotos((prev) => [...prev, ...added]);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to process photo.");
    } finally {
      setConvertingPhoto(false);
      e.target.value = "";
    }
  };

  const handleSaveItem = async () => {
    if (!catalogDraft.name.trim()) return;
    await run(editingItem ? "Item updated in catalog" : "Item added to catalog", async () => {
      const res = await saveCatalogItem({
        data: {
          id: editingItem?.id,
          name: catalogDraft.name.trim(),
          description: catalogDraft.description.trim(),
          category: catalogDraft.category.trim(),
          division: catalogDraft.division,
          pricingType: catalogDraft.pricingType,
          unit: catalogDraft.unit.trim() || "pcs",
          defaultPriceCents: parseKes(catalogDraft.price) ?? 0,
          defaultCostCents: parseKes(catalogDraft.cost) ?? 0,
          vatCategory: "standard",
          active: true,
          breakdownItems: newCatalogBreakdown.length > 0 ? newCatalogBreakdown : undefined,
        },
      });

      const nextRows = res?.items ?? res;
      const createdId = res?.id;

      // Upload any attached photos for this item
      if (createdId && newItemPhotos.length > 0) {
        for (const p of newItemPhotos) {
          await uploadFile({
            data: {
              entity: "catalog",
              entityId: createdId,
              filename: p.filename,
              mime: "image/webp",
              dataBase64: p.base64,
            },
          }).catch(() => undefined);
        }
      }

      setRows(nextRows);
      clearCatalogDraft();
      setNewItemPhotos([]);
      setNewCatalogBreakdown([]);
      setShowCatalogBom(false);
      setEditingItem(null);
      setShowAddModal(false);
      refreshCatalog();
    });
  };

  return (
    <div className="grid gap-4 pb-8">
      {/* ── Page Header ── */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Product &amp; Material Catalog</h1>
          <p className="text-sm text-muted">
            Touchline standard products, pricing units, specs, and gallery
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex rounded-xl border border-line bg-card p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={[
                "flex size-8 items-center justify-center rounded-lg transition-all",
                viewMode === "grid" ? "bg-action/10 text-action font-bold" : "text-muted hover:text-ink",
              ].join(" ")}
              title="Grid View"
            >
              <Grid className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={[
                "flex size-8 items-center justify-center rounded-lg transition-all",
                viewMode === "table" ? "bg-action/10 text-action font-bold" : "text-muted hover:text-ink",
              ].join(" ")}
              title="Table View"
            >
              <List className="size-4" />
            </button>
          </div>

          {canManagePricing && (
            <Button
              variant="ghost"
              onClick={() => setShowCatalogImport((visible) => !visible)}
            >
              <FileSpreadsheet className="size-4" /> Import CSV
            </Button>
          )}
          {canManagePricing && (
            <Button onClick={() => setShowAddModal(true)}>
              <Plus className="size-4" /> New Item
            </Button>
          )}
        </div>
      </div>

      {showCatalogImport && canManagePricing && (
        <CatalogImportPanel
          company={ws?.company}
          canEditCosts={canEditCosts}
          onClose={() => setShowCatalogImport(false)}
          onImported={refreshCatalog}
        />
      )}

      {/* ── Search & Filter Controls ── */}
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-3 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <TextInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products by name, specs or category…"
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Division Filter */}
          <div className="flex rounded-xl border border-line bg-background/50 p-1 text-xs">
            {[
              { key: "all", label: divisionDisplayName("all") },
              { key: "branding", label: divisionDisplayName("branding", ws?.company) },
              { key: "signage", label: divisionDisplayName("signage", ws?.company) },
            ].map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => setDivisionFilter(d.key as typeof divisionFilter)}
                className={[
                  "rounded-lg px-2.5 py-1 font-semibold transition-all",
                  divisionFilter === d.key
                    ? "bg-action text-on-action shadow-xs"
                    : "text-muted hover:text-ink",
                ].join(" ")}
              >
                {d.label}
              </button>
            ))}
          </div>

          {/* Category Dropdown */}
          {categories.length > 0 && (
            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="text-xs max-w-44"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          )}
        </div>
      </div>

      {/* ── Results Count ── */}
      <div className="flex items-center justify-between text-xs text-muted px-1">
        <span>Showing {filtered.length} of {rows?.length ?? 0} items</span>
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            className="text-action hover:underline font-semibold"
          >
            Clear search
          </button>
        )}
      </div>

      {/* ── Main Catalog Display ── */}
      {!rows ? (
        <Wait text="Loading catalog items…" />
      ) : filtered.length === 0 ? (
        <Empty text="No catalog items match your search or filters." />
      ) : viewMode === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const thumb = thumbnails[item.id];
            return (
              <div
                key={item.id}
                onClick={() => setSelectedItem(item)}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-line bg-card shadow-2xs hover:border-action/40 hover:shadow-sm transition-all cursor-pointer"
              >
                {/* Product Thumbnail / Hero */}
                {thumb ? (
                  <div className="relative aspect-video w-full overflow-hidden bg-background/50 border-b border-line/60">
                    <img
                      src={thumb}
                      alt={item.name}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-2 left-2 flex items-center gap-1">
                      <span className="flex items-center gap-1 rounded-full bg-black/70 backdrop-blur-xs px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        {item.division === "signage" ? "📐 " : "👕 "}{divisionDisplayName(item.division, ws?.company)}
                      </span>
                    </div>
                    <div className="absolute top-2 right-2">
                      <span className="rounded-lg bg-black/70 backdrop-blur-xs px-2 py-0.5 text-[11px] font-bold text-amber-400 capitalize">
                        {item.pricingType}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2 p-4 pb-0 mb-2">
                    <span className="flex items-center gap-1 rounded-full border border-line bg-background/60 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted">
                      {item.division === "signage" ? "📐 " : "👕 "}{divisionDisplayName(item.division, ws?.company)}
                    </span>
                    <span className="rounded-lg bg-action/10 px-2 py-0.5 text-[11px] font-bold text-action capitalize">
                      {item.pricingType}
                    </span>
                  </div>
                )}

                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-display text-base font-extrabold text-ink group-hover:text-action transition-colors">
                      {item.name}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                      {item.category && (
                        <span className="text-xs font-semibold text-muted/80">{item.category}</span>
                      )}
                      {canViewCosts && item.breakdownItems && item.breakdownItems.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-1.5 py-0.2 text-[10px] font-bold text-emerald-600 border border-emerald-500/20">
                          🧩 {item.breakdownItems.length} BOM
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-muted leading-relaxed">
                        {item.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-line/60 flex items-center justify-between">
                    <div>
                      {canViewCommercialPricing ? (
                        <>
                          <span className="text-[10px] uppercase font-bold tracking-wider text-muted">Price / {item.unit}</span>
                          <p className="font-display text-lg font-black text-ink">
                            <Money cents={item.defaultPriceCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                          </p>
                        </>
                      ) : (
                        <span className="text-xs font-semibold text-muted">Pricing restricted</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-action opacity-0 group-hover:opacity-100 transition-opacity">
                        View Photos &amp; Details →
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <Table>
          <thead>
            <tr>
              <Th>Item</Th>
              <Th>Division</Th>
              <Th>Category</Th>
              <Th>Pricing Unit</Th>
              <Th className="text-right">{canViewCommercialPricing ? "Price" : "Access"}</Th>
              <Th className="text-right">Action</Th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => {
              const thumb = thumbnails[item.id];
              return (
                <tr
                  key={item.id}
                  onClick={() => setSelectedItem(item)}
                  className="cursor-pointer hover:bg-background/40 transition-colors"
                >
                  <Td className="font-semibold text-ink">
                    <div className="flex items-center gap-2.5">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={item.name}
                          className="size-10 rounded-lg object-cover border border-line shrink-0"
                        />
                      ) : (
                        <div className="size-10 rounded-lg bg-background/60 border border-line shrink-0 flex items-center justify-center text-sm text-muted">
                          {item.division === "signage" ? "📐" : "👕"}
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          <span>{item.name}</span>
                          {canViewCosts && item.breakdownItems && item.breakdownItems.length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-1.5 py-0.2 text-[10px] font-bold text-emerald-600 border border-emerald-500/20">
                              🧩 {item.breakdownItems.length} BOM
                            </span>
                          )}
                        </div>
                        {item.description && <span className="block text-xs font-normal text-muted truncate max-w-xs">{item.description}</span>}
                      </div>
                    </div>
                  </Td>
                  <Td>
                    <span className="text-xs font-medium capitalize">{item.division}</span>
                  </Td>
                  <Td>{item.category || "—"}</Td>
                  <Td>
                    <span className="text-xs text-muted capitalize">{item.pricingType} · {item.unit}</span>
                  </Td>
                  <Td className="text-right font-bold text-ink">
                    {canViewCommercialPricing ? <Money cents={item.defaultPriceCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /> : "Restricted"}
                  </Td>
                  <Td className="text-right">
                    <span className="text-xs font-semibold text-action">Inspect →</span>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}

      {/* ── Item Detail & Photos ── */}
      <BottomSheet
        isOpen={!!selectedItem}
        onClose={() => setSelectedItem(null)}
        title={selectedItem?.name ?? ""}
      >
        {selectedItem && (
          <div className="grid gap-5 max-h-[75vh] overflow-y-auto pr-1">
            {/* Division badge */}
            <span className="inline-flex self-start rounded-full bg-action/10 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-action">
              {divisionDisplayName(selectedItem.division, ws?.company)}
            </span>
            {selectedItem.category && (
              <p className="-mt-4 text-xs font-semibold text-muted">{selectedItem.category}</p>
            )}

            {/* Product Photos Section */}
            <ItemPhotos itemId={selectedItem.id} canEdit={canEditCatalog} />

            {/* Specs & Pricing Details */}
            <div className="grid gap-3 sm:grid-cols-2 rounded-2xl border border-line bg-background/30 p-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Pricing Formula</span>
                <p className="text-sm font-semibold capitalize text-ink">
                  {selectedItem.pricingType === "sqm"
                    ? "Per m² (Width × Height)"
                    : selectedItem.pricingType === "letter"
                    ? "Per Letter / Character"
                    : selectedItem.pricingType === "linear"
                    ? "Per Linear Metre"
                    : `Per ${selectedItem.unit}`}
                </p>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                  {canViewCommercialPricing ? "Default Unit Price" : "Pricing"}
                </span>
                <p className="font-display text-xl font-black text-ink">
                  {canViewCommercialPricing ? <Money cents={selectedItem.defaultPriceCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /> : "Restricted"}
                </p>
              </div>

              {canViewCosts && selectedItem.defaultCostCents > 0 && (
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Internal Base Cost</span>
                  <p className="font-display text-base font-bold text-amber-700 dark:text-amber-400">
                    <Money cents={selectedItem.defaultCostCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                  </p>
                </div>
              )}

              {canViewCommercialPricing && selectedItem.setupFeeCents > 0 && (
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Setup Fee</span>
                  <p className="font-semibold text-ink">
                    <Money cents={selectedItem.setupFeeCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                  </p>
                </div>
              )}
            </div>

            {selectedItem.description && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted">Description / Spec</span>
                <p className="mt-1 text-sm text-ink/80 leading-relaxed whitespace-pre-wrap">
                  {selectedItem.description}
                </p>
              </div>
            )}

            {/* BOM Components breakdown if present */}
            {canViewCosts && selectedItem.breakdownItems && selectedItem.breakdownItems.length > 0 && (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                    <span>🧩</span> Material Costing
                  </span>
                  <span className="text-xs font-mono font-bold text-ink">
                    Total: {formatCurrency(selectedItem.breakdownItems.reduce((acc, i) => acc + i.qty * i.unitPriceCents, 0), ws?.company.currencyCode, ws?.company.currencySymbol)}
                  </span>
                </div>
                <div className="grid gap-1.5">
                  {selectedItem.breakdownItems.map((bi) => (
                    <div key={bi.id} className="flex items-center justify-between text-xs py-1.5 px-3 rounded-lg bg-card border border-line/60">
                      <div className="flex items-center gap-2">
                        <span className="text-action font-bold">★</span>
                        <span className="font-semibold text-ink">{bi.name}</span>
                        <span className="text-2xs text-muted font-mono">({bi.qty} {bi.unit})</span>
                      </div>
                      <span className="font-mono text-ink font-semibold tabular-nums">
                        {formatCurrency(bi.qty * bi.unitPriceCents, ws?.company.currencyCode, ws?.company.currencySymbol)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Action row */}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between border-t border-line/60 pt-4">
              <div className="flex gap-2">
                <Button variant="ghost" type="button" onClick={() => setSelectedItem(null)} className="flex-1 sm:flex-none">
                  Close
                </Button>
                {canEditCatalog && (
                  <Button
                    variant="ghost"
                    type="button"
                    className="border border-line/80 flex-1 sm:flex-none"
                    onClick={() => {
                      const item = selectedItem;
                      setEditingItem(item);
                      updateCatalogField("name", item.name);
                      updateCatalogField("description", item.description || "");
                      updateCatalogField("category", item.category || "");
                      updateCatalogField("price", (item.defaultPriceCents / 100).toString());
                      updateCatalogField("cost", item.defaultCostCents ? (item.defaultCostCents / 100).toString() : "");
                      updateCatalogField("unit", item.unit || "pcs");
                      updateCatalogField("division", item.division);
                      updateCatalogField("pricingType", item.pricingType);
                      setNewCatalogBreakdown(item.breakdownItems ? [...item.breakdownItems] : []);
                      setShowCatalogBom(!!(item.breakdownItems && item.breakdownItems.length > 0));
                      setSelectedItem(null);
                      setShowAddModal(true);
                    }}
                  >
                    ✏️ Edit Item
                  </Button>
                )}
                {canManagePricing && (
                  <Button
                    variant="ghost"
                    type="button"
                    className="text-red-600 hover:text-red-700 hover:bg-red-500/10 flex-1 sm:flex-none"
                    onClick={() => setDeletingItem(selectedItem)}
                  >
                    <Trash2 className="size-4" /> Delete
                  </Button>
                )}
              </div>
              {canEditCatalog && (
                <Button
                  className="w-full sm:w-auto"
                  onClick={() => {
                    const itemId = selectedItem.id;
                    setSelectedItem(null);
                    navigate({ to: "/quotes/new", search: { catalogItemId: itemId } });
                  }}
                >
                  + Start Quotation with this item
                </Button>
              )}
            </div>
          </div>
        )}
      </BottomSheet>

      {/* ── Add / Edit Item Modal ── */}
      <BottomSheet
        isOpen={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          setEditingItem(null);
          setNewCatalogBreakdown([]);
          setShowCatalogBom(false);
        }}
        title={editingItem ? `Edit Product: ${editingItem.name}` : "Add New Catalog Product"}
      >
            <div className="grid gap-3 sm:grid-cols-2 max-h-[70vh] overflow-y-auto pr-1">
              {hasCatalogDraft && !editingItem && (
                <div className="sm:col-span-2 flex items-center gap-2 rounded-xl bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-400">
                  <span className="size-1.5 rounded-full bg-amber-500 animate-pulse" />
                  Restored unsaved draft from your device
                </div>
              )}
              <div className="sm:col-span-2">
                <Field label="Product / Material Name">
                  <TextInput
                    value={catalogDraft.name}
                    onChange={(e) => updateCatalogField("name", e.target.value)}
                    placeholder="e.g. 3D Illuminated Channel Letters"
                  />
                </Field>
              </div>

              <Field label="Division">
                <Select
                  value={catalogDraft.division}
                  onChange={(e) => updateCatalogField("division", e.target.value as "branding" | "signage")}
                >
                  <option value="branding">{divisionDisplayName("branding", ws?.company)}</option>
                  <option value="signage">{divisionDisplayName("signage", ws?.company)}</option>
                </Select>
              </Field>

              <Field label="Category">
                <TextInput
                  value={catalogDraft.category}
                  onChange={(e) => updateCatalogField("category", e.target.value)}
                  placeholder="e.g. Outdoor Signs, Polos, Vinyl"
                />
              </Field>

              <Field label="Pricing Formula">
                <Select
                  value={catalogDraft.pricingType}
                  onChange={(e) => updateCatalogField("pricingType", e.target.value as "piece" | "sqm" | "letter" | "linear" | "lump" | "apparel")}
                >
                  <option value="piece">Per Piece / Set</option>
                  <option value="sqm">Per m² (Area)</option>
                  <option value="letter">Per Letter / Character</option>
                  <option value="linear">Per Metre (Linear)</option>
                  <option value="lump">Lump Sum</option>
                  <option value="apparel">Apparel / Uniforms</option>
                </Select>
              </Field>

              <Field label="Unit Label">
                <div className="space-y-1">
                  <TextInput
                    value={catalogDraft.unit}
                    onChange={(e) => updateCatalogField("unit", e.target.value)}
                    placeholder="pcs, sets, m², lm"
                  />
                  <div className="flex flex-wrap gap-1">
                    {(catalogDraft.pricingType === "sqm"
                      ? ["m²", "sheets", "panels", "sqft"]
                      : catalogDraft.pricingType === "linear"
                      ? ["m", "lm", "ft", "rods"]
                      : catalogDraft.pricingType === "letter"
                      ? ["letters", "characters", "words"]
                      : catalogDraft.pricingType === "lump"
                      ? ["job", "lot", "service", "hrs"]
                      : ["pcs", "sets", "pairs", "boxes", "rolls", "kg"]
                    ).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => updateCatalogField("unit", u)}
                        className={[
                          "rounded px-1.5 py-0.5 text-3xs font-mono transition-colors cursor-pointer",
                          catalogDraft.unit === u
                            ? "bg-action text-on-action font-bold"
                            : "bg-paper border border-line text-muted hover:text-ink",
                        ].join(" ")}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
              </Field>

              <Field label={`Default Selling Price (${ws?.company.currencyCode ?? "KES"})`}>
                <TextInput
                  value={catalogDraft.price}
                  inputMode="decimal"
                  onChange={(e) => updateCatalogField("price", e.target.value)}
                  disabled={!canManagePricing}
                  placeholder="0.00"
                />
              </Field>

              {canViewCosts ? (
                <Field label={`Base Cost ${ws?.company.currencyCode ?? "KES"} (internal)`}>
                  <TextInput
                    value={catalogDraft.cost}
                    inputMode="decimal"
                    onChange={(e) => updateCatalogField("cost", e.target.value)}
                    disabled={!canEditCosts}
                    placeholder="0.00"
                  />
                </Field>
              ) : null}

              {/* BOM Downward Breakdown Drawer */}
              {canEditCosts && (
              <div className="sm:col-span-2 rounded-2xl border border-line bg-background/40 p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCatalogBom((prev) => !prev)}
                      className={[
                        "flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition-all cursor-pointer border",
                        newCatalogBreakdown.length > 0 || showCatalogBom
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "border-line text-muted hover:border-action/40 hover:text-ink",
                      ].join(" ")}
                    >
                      <span>🧩</span>
                      <span>{showCatalogBom ? "Hide Material Costing" : "+ Add Material Costing"}</span>
                      {newCatalogBreakdown.length > 0 && (
                        <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.2 text-2xs font-extrabold text-emerald-700 dark:text-emerald-400">
                          {newCatalogBreakdown.length}
                        </span>
                      )}
                    </button>
                    <span className="text-2xs text-muted">
                      {newCatalogBreakdown.length > 0
                        ? `BOM Subtotal: ${formatCurrency(newCatalogBreakdown.reduce((acc, i) => acc + i.qty * i.unitPriceCents, 0), ws?.company.currencyCode, ws?.company.currencySymbol)}`
                        : "Raw materials: Perspex, LEDs, Vinyl, Foam, Wire…"}
                    </span>
                  </div>
                  {newCatalogBreakdown.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      {canManagePricing && (
                        <button
                          type="button"
                          onClick={() => {
                            const sumCents = newCatalogBreakdown.reduce((acc, i) => acc + i.qty * i.unitPriceCents, 0);
                            updateCatalogField("price", (sumCents / 100).toString());
                          }}
                          className="rounded-lg bg-action px-2 py-1 text-2xs font-bold text-on-action hover:bg-action/90 shadow-2xs transition-transform active:scale-95 cursor-pointer"
                          title="Sync selling price to component breakdown total"
                        >
                          ✨ Set Selling Price
                        </button>
                      )}
                      {canEditCatalog && canEditCosts && (
                        <button
                          type="button"
                          onClick={() => {
                            const sumCents = newCatalogBreakdown.reduce((acc, i) => acc + i.qty * i.unitPriceCents, 0);
                            updateCatalogField("cost", (sumCents / 100).toString());
                          }}
                          className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-2xs font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 transition-all cursor-pointer"
                          title="Sync cost to component breakdown total"
                        >
                          ✨ Set Base Cost
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {(showCatalogBom || newCatalogBreakdown.length > 0) && (
                  <div className="space-y-2.5 pt-1 border-t border-line/50">
                    {/* Material quick preset chips */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-2xs font-semibold text-muted">Quick Presets:</span>
                      {[
                        { name: "Perspex / Acrylic Sheet", unit: "sheet", defaultPrice: 3600 },
                        { name: "Celluka / Foam Board", unit: "sheet", defaultPrice: 1200 },
                        { name: "Vinyl / UV Printing", unit: "m²", defaultPrice: 1500 },
                        { name: "Laser / CNC Cutting", unit: "job", defaultPrice: 1200 },
                        { name: "LED Module Lights", unit: "set", defaultPrice: 1200 },
                        { name: "Power Supply / Transformer", unit: "pcs", defaultPrice: 1500 },
                        { name: "F2 Contact Adhesive", unit: "tin", defaultPrice: 500 },
                        { name: "Insulation Tape / Foam", unit: "roll", defaultPrice: 300 },
                        { name: "Cabling & Wire", unit: "roll", defaultPrice: 800 },
                        { name: "Steel / RHS Frame", unit: "pcs", defaultPrice: 2500 },
                        { name: "Fabrication Labor", unit: "job", defaultPrice: 1500 },
                        { name: "Site Installation & Rigging", unit: "job", defaultPrice: 2000 },
                      ].map((preset) => (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => {
                            setNewCatalogBreakdown((prev) => [
                              ...prev,
                              {
                                id: crypto.randomUUID(),
                                name: preset.name,
                                qty: 1,
                                unit: preset.unit,
                                unitPriceCents: preset.defaultPrice * 100,
                              },
                            ]);
                          }}
                          className="rounded-full border border-line bg-card px-2 py-0.5 text-2xs font-medium text-muted hover:border-action/40 hover:text-action hover:bg-action/5 transition-all cursor-pointer"
                        >
                          + {preset.name.split("/")[0]?.trim()}
                        </button>
                      ))}
                    </div>

                    {/* Component rows */}
                    <div className="space-y-1.5">
                      {newCatalogBreakdown.map((bItem, bIdx) => (
                        <div key={bItem.id || bIdx} className="flex flex-wrap sm:flex-nowrap items-center gap-2 rounded-lg border border-line bg-card p-2 text-xs">
                          <span className="text-action font-bold">★</span>
                          <input
                            type="text"
                            value={bItem.name}
                            placeholder="Material / Step"
                            onChange={(e) => {
                              const val = e.target.value;
                              setNewCatalogBreakdown((prev) =>
                                prev.map((item, i) => (i === bIdx ? { ...item, name: val } : item))
                              );
                            }}
                            className="flex-1 min-w-32 rounded border border-line bg-paper px-2 py-1 text-xs text-ink"
                          />
                          <div className="w-16">
                            <input
                              type="number"
                              value={bItem.qty}
                              min={0}
                              placeholder="Qty"
                              onChange={(e) => {
                                const val = Math.max(0, parseFloat(e.target.value) || 0);
                                setNewCatalogBreakdown((prev) =>
                                  prev.map((item, i) => (i === bIdx ? { ...item, qty: val } : item))
                                );
                              }}
                              className="w-full rounded border border-line bg-paper px-2 py-1 text-xs text-ink text-center"
                            />
                          </div>
                          <div className="w-16">
                            <input
                              type="text"
                              value={bItem.unit}
                              placeholder="Unit"
                              onChange={(e) => {
                                const val = e.target.value;
                                setNewCatalogBreakdown((prev) =>
                                  prev.map((item, i) => (i === bIdx ? { ...item, unit: val } : item))
                                );
                              }}
                              className="w-full rounded border border-line bg-paper px-2 py-1 text-xs text-ink text-center"
                            />
                          </div>
                          <div className="w-24">
                            <input
                              type="number"
                              value={bItem.unitPriceCents ? bItem.unitPriceCents / 100 : ""}
                              min={0}
                              placeholder="Rate"
                              onChange={(e) => {
                                const val = Math.max(0, parseFloat(e.target.value) || 0);
                                setNewCatalogBreakdown((prev) =>
                                  prev.map((item, i) => (i === bIdx ? { ...item, unitPriceCents: Math.round(val * 100) } : item))
                                );
                              }}
                              className="w-full rounded border border-line bg-paper px-2 py-1 text-xs text-ink text-right"
                            />
                          </div>
                          <span className="w-20 text-right font-mono font-semibold text-ink text-xs">
                            {formatCurrency(bItem.qty * bItem.unitPriceCents, ws?.company.currencyCode, ws?.company.currencySymbol)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setNewCatalogBreakdown((prev) => prev.filter((_, i) => i !== bIdx))}
                            className="text-muted hover:text-red-500 p-1"
                            title="Remove component"
                          >
                            ✕
                          </button>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => {
                          setNewCatalogBreakdown((prev) => [
                            ...prev,
                            {
                              id: crypto.randomUUID(),
                              name: "",
                              qty: 1,
                              unit: "pcs",
                              unitPriceCents: 0,
                            },
                          ]);
                        }}
                        className="w-full rounded-lg border border-dashed border-line py-1.5 text-2xs font-bold text-muted hover:border-action/50 hover:text-action transition-colors"
                      >
                        + Add Custom Raw Material / Cost Item
                      </button>
                    </div>

                    {newCatalogBreakdown.length > 0 && (
                      <div className="flex items-center justify-between pt-1 border-t border-line/40 text-xs">
                        <span className="text-muted">Component Subtotal:</span>
                        <strong className="text-ink font-mono font-bold">
                          {formatCurrency(newCatalogBreakdown.reduce((acc, i) => acc + i.qty * i.unitPriceCents, 0), ws?.company.currencyCode, ws?.company.currencySymbol)}
                        </strong>
                      </div>
                    )}
                  </div>
                )}
              </div>
              )}

              <div className="sm:col-span-2">
                <Field label="Description / Specification Notes">
                  <TextArea
                    value={catalogDraft.description}
                    onChange={(e) => updateCatalogField("description", e.target.value)}
                    placeholder="Material specs, thickness, finish options, installation notes…"
                    rows={3}
                  />
                </Field>
              </div>

              {/* Photos uploader & live capture */}
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                    Product Photos ({newItemPhotos.length}/4)
                  </span>
                  {newItemPhotos.length < 4 && (
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 rounded-xl bg-action/10 px-3 py-2 text-xs font-semibold text-action cursor-pointer hover:bg-action/20 transition-colors min-h-10 touch-manipulation">
                        <Camera className="size-4" />
                        Take Photo
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="sr-only"
                          disabled={convertingPhoto}
                          onChange={handlePhotoSelect}
                        />
                      </label>
                      <label className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-background/50 px-3 py-2 text-xs font-semibold text-ink cursor-pointer hover:bg-background/80 transition-colors min-h-10 touch-manipulation">
                        <ImageIcon className="size-4" />
                        Browse
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="sr-only"
                          disabled={convertingPhoto}
                          onChange={handlePhotoSelect}
                        />
                      </label>
                    </div>
                  )}
                </div>

                {convertingPhoto && (
                  <div className="flex items-center gap-2 text-xs text-action font-semibold mb-2">
                    <Spinner className="size-4 text-action" />
                    Processing photo to WebP…
                  </div>
                )}

                {newItemPhotos.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-line/70 p-6 text-center">
                    <Camera className="mx-auto size-8 text-muted/40 mb-2" />
                    <p className="text-xs text-muted">Add product images to show in the catalog and client preview</p>
                    <p className="text-[11px] text-muted/60 mt-1">Tap "Take Photo" to use your camera or "Browse" to pick from your gallery</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2">
                    {newItemPhotos.map((p, idx) => (
                      <div
                        key={idx}
                        className="group relative aspect-square overflow-hidden rounded-xl border border-line bg-background shadow-2xs"
                      >
                        <img
                          src={p.preview}
                          alt={p.filename}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setNewItemPhotos((prev) => prev.filter((_, i) => i !== idx))}
                          className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-black/70 text-white hover:bg-red-600 transition-colors"
                          aria-label="Remove photo"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end border-t border-line/60 pt-4">
              <Button
                variant="ghost"
                onClick={() => {
                  setShowAddModal(false);
                  setEditingItem(null);
                  setNewCatalogBreakdown([]);
                  setShowCatalogBom(false);
                }}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button onClick={() => void handleSaveItem()} disabled={!catalogDraft.name.trim()} className="w-full sm:w-auto">
                {editingItem ? "Update Product" : "Save Product"}
              </Button>
            </div>
      </BottomSheet>

      {/* Confirmation modal for catalog item deletion */}
      {deletingItem && (
        <ConfirmDeleteDialog
          isOpen={!!deletingItem}
          title={`Delete "${deletingItem.name}"?`}
          message="Are you sure you want to remove this item from the product catalog? This cannot be undone."
          warningDetails={[
            "All product photos uploaded for this item will be cleaned up.",
            "Past quotations and invoices that used this item will preserve their historical numbers.",
          ]}
          loading={deleteLoading}
          onConfirm={async () => {
            setDeleteLoading(true);
            try {
              await run("Product removed from catalog", async () => {
                await deleteCatalogItem({ data: deletingItem.id });
                setDeletingItem(null);
                setSelectedItem(null);
                refreshCatalog();
              });
            } finally {
              setDeleteLoading(false);
            }
          }}
          onCancel={() => setDeletingItem(null)}
        />
      )}
    </div>
  );
}

// ─── Suppliers & Purchases Page ───────────────────────────────────────────────

export function SuppliersPage() {
  const { ws } = useWs();
  const canViewCosts = hasPermission(ws?.effectivePermissions ?? ws?.role, "viewCosts");
  const permissions = ws?.effectivePermissions ?? ws?.role;
  const canWriteOperations =
    hasPermission(permissions, "write") && hasPermission(permissions, "viewOperations");
  const canRecordPurchases =
    canWriteOperations && hasPermission(permissions, "editCosts");
  const [data, setData] = useState<Awaited<ReturnType<typeof listSuppliers>> | null>(null);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"suppliers" | "purchases">("suppliers");
  const [viewMode, setViewMode] = useViewMode("suppliers", "linear");
  const [supplierCategoryFilter, setSupplierCategoryFilter] = useState("all");
  const [editingSupplier, setEditingSupplier] = useState<Awaited<ReturnType<typeof listSuppliers>>["suppliers"][number] | null>(null);
  const [supplierMaterials, setSupplierMaterials] = useState<string[]>([]);

  // New supplier modal / form draft
  const {
    state: supplierDraft,
    updateField: updateSupplierField,
    clearDraft: clearSupplierDraft,
    hasDraft: hasSupplierDraft,
  } = useFormDraft("new-supplier", {
    name: "",
    phone: "",
    email: "",
    category: "Materials & Acrylics",
    kraPin: "",
    address: "",
    notes: "",
  });

  // New purchase modal / form draft
  const {
    state: purchaseDraft,
    updateField: updatePurchaseField,
    clearDraft: clearPurchaseDraft,
  } = useFormDraft("new-purchase", {
    supplierId: "",
    purchaseDesc: "",
    purchaseAmount: "",
  });

  const [showAddSupplier, setShowAddSupplier] = useState(false);
  const [showAddPurchase, setShowAddPurchase] = useState(false);
  const [jobs, setJobs] = useState<Awaited<ReturnType<typeof listJobs>>>([]);
  const [purchaseJobId, setPurchaseJobId] = useState("");
  const [purchaseLines, setPurchaseLines] = useState<Array<{ id: string; description: string; qty: string; unit: string; unitPrice: string }>>([]);

  // Deletion modal state
  const [deletingSupplier, setDeletingSupplier] = useState<Awaited<ReturnType<typeof listSuppliers>>["suppliers"][number] | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const refresh = () => {
    listSuppliers().then(setData).catch(() => undefined);
  };

  const receivePurchase = (purchaseId: string) => {
    void run("Purchase marked received", async () => {
      await markPurchaseReceived({ data: purchaseId });
      refresh();
    });
  };

  useEffect(() => {
    refresh();
    listJobs().then(setJobs).catch(() => undefined);
  }, []);

  const totalPurchases = useMemo(() => {
    return data?.purchases?.reduce((acc, p) => acc + (p.amountCents || 0), 0) ?? 0;
  }, [data]);

  const filteredSuppliers = useMemo(() => {
    if (!data?.suppliers) return [];
    return data.suppliers.filter((s) => {
      if (supplierCategoryFilter !== "all" && (s.category || "Materials & Acrylics") !== supplierCategoryFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchName = s.name.toLowerCase().includes(q);
        const matchPhone = s.phone?.toLowerCase().includes(q);
        const matchEmail = s.email?.toLowerCase().includes(q);
        const matchCat = s.category?.toLowerCase().includes(q);
        const matchPin = s.kraPin?.toLowerCase().includes(q);
        const matchAddress = s.address?.toLowerCase().includes(q);
        const matchMat = s.materials?.some((m) => m.toLowerCase().includes(q));
        if (!matchName && !matchPhone && !matchEmail && !matchCat && !matchPin && !matchAddress && !matchMat) return false;
      }
      return true;
    });
  }, [data, search, supplierCategoryFilter]);

  const filteredPurchases = useMemo(() => {
    if (!data?.purchases) return [];
    if (!search.trim()) return data.purchases;
    const q = search.toLowerCase();
    return data.purchases.filter(
      (p) =>
        p.supplierName?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        p.number?.toLowerCase().includes(q)
    );
  }, [data, search]);

  if (!data) return <Wait text="Opening suppliers &amp; procurement…" />;

  // ── Full-page Layered View: Add / Edit Vendor ──
  if (showAddSupplier && canWriteOperations) {
    const closeVendorForm = () => {
      setShowAddSupplier(false);
      setEditingSupplier(null);
      clearSupplierDraft();
      setSupplierMaterials([]);
    };

    return (
      <div className="grid gap-4 pb-16">
        {/* Layer 0: Sticky Top Header */}
        <div className="no-print sticky top-0 z-30 -mx-4 -mt-4 mb-2 flex flex-wrap items-center justify-between gap-2.5 border-b border-line/70 bg-card/95 px-4 py-2.5 backdrop-blur-md shadow-2xs sm:-mx-6 sm:px-6 sm:-mt-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={closeVendorForm}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-line bg-background/60 px-3 text-xs font-bold text-ink hover:border-action/40 hover:text-action transition-all shrink-0 active:scale-95 cursor-pointer"
            >
              <span>←</span>
              <span className="hidden sm:inline">Suppliers</span>
              <span className="sm:hidden">Back</span>
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-sm font-extrabold sm:text-base text-ink">
                {editingSupplier ? `Edit Vendor: ${editingSupplier.name}` : "New Vendor"}
              </h1>
              <p className="truncate text-[11px] text-muted">
                {supplierDraft.category || "Materials & Acrylics"}
                {supplierDraft.phone ? ` · ${supplierDraft.phone}` : ""}
              </p>
            </div>
          </div>
          <Button
            variant="gold"
            disabled={!supplierDraft.name.trim()}
            onClick={() =>
              void run(editingSupplier ? "Supplier updated" : "Supplier saved", () =>
                saveSupplier({
                  data: {
                    id: editingSupplier?.id,
                    name: supplierDraft.name.trim(),
                    phone: supplierDraft.phone.trim(),
                    email: supplierDraft.email.trim(),
                    category: supplierDraft.category || "Materials & Acrylics",
                    kraPin: supplierDraft.kraPin.trim(),
                    address: supplierDraft.address.trim(),
                    materials: supplierMaterials,
                    notes: supplierDraft.notes.trim(),
                    active: true,
                  },
                }).then((next) => {
                  setData(next);
                  clearSupplierDraft();
                  setEditingSupplier(null);
                  setSupplierMaterials([]);
                  setShowAddSupplier(false);
                }),
              )
            }
            className="h-9 text-xs px-3.5 font-bold"
          >
            💾 {editingSupplier ? "Update Vendor" : "Save Vendor"}
          </Button>
        </div>

        {hasSupplierDraft && !editingSupplier && (
          <div className="flex items-center gap-2 rounded-xl bg-amber-500/10 border border-amber-500/20 px-3.5 py-2 text-xs text-amber-700 dark:text-amber-400">
            <span className="size-1.5 rounded-full bg-amber-500 animate-pulse" />
            Restored unsaved draft from your device
          </div>
        )}

        {/* Layer 1: Vendor Identity & Compliance */}
        <Panel title="1. Vendor Identity &amp; Compliance">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <Field label="Supplier / Company Name *">
                <TextInput
                  value={supplierDraft.name}
                  onChange={(e) => updateSupplierField("name", e.target.value)}
                  placeholder="e.g. Nairobi Acrylics & Plastics Ltd"
                  autoFocus
                />
              </Field>
            </div>
            <Field label="Vendor Category">
              <Select
                value={supplierDraft.category}
                onChange={(e) => updateSupplierField("category", e.target.value)}
              >
                <option value="Materials & Acrylics">Materials &amp; Acrylics</option>
                <option value="Printing & Vinyl">Printing &amp; Vinyl</option>
                <option value="Metal & Fabrication">Metal &amp; Fabrication</option>
                <option value="Electrical & LEDs">Electrical &amp; LEDs</option>
                <option value="Hardware & Fasteners">Hardware &amp; Fasteners</option>
                <option value="Installation & Rigging">Installation &amp; Rigging</option>
                <option value="General & Consumables">General &amp; Consumables</option>
              </Select>
            </Field>
            <Field label="KRA PIN (Compliance / ETR)">
              <TextInput
                value={supplierDraft.kraPin}
                onChange={(e) => updateSupplierField("kraPin", e.target.value.toUpperCase())}
                placeholder="e.g. P051234567X"
              />
            </Field>
          </div>
        </Panel>

        {/* Layer 2: Contact & Workshop Location */}
        <Panel title="2. Contact &amp; Workshop Location">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Contact Phone / WhatsApp">
              <TextInput
                value={supplierDraft.phone}
                onChange={(e) => updateSupplierField("phone", e.target.value)}
                placeholder="e.g. 0712 345 678"
              />
            </Field>
            <Field label="Email Address">
              <TextInput
                value={supplierDraft.email}
                onChange={(e) => updateSupplierField("email", e.target.value)}
                placeholder="e.g. orders@vendor.co.ke"
              />
            </Field>
            <Field label="Workshop / Shop Physical Address">
              <TextInput
                value={supplierDraft.address}
                onChange={(e) => updateSupplierField("address", e.target.value)}
                placeholder="e.g. Kirinyaga Road, Industrial Area, Nairobi"
              />
            </Field>
          </div>
        </Panel>

        {/* Layer 3: Raw Materials & Components Supplied */}
        <Panel title="3. Raw Materials &amp; Components Supplied">
          <div className="flex flex-wrap gap-2">
            {[
              "Perspex / Acrylic",
              "Celluka / Foam Board",
              "Vinyl Rolls",
              "LED Modules",
              "Power Supplies / Transformers",
              "ACM / Alucobond",
              "Steel Tubes & RHS",
              "Aluminium Extrusions",
              "Contact Adhesive / F2",
              "Laser / CNC Cutting",
              "Banners & Mesh",
              "Rigging Screws & Bolts",
            ].map((mat) => {
              const active = supplierMaterials.includes(mat);
              return (
                <button
                  key={mat}
                  type="button"
                  onClick={() => {
                    if (active) {
                      setSupplierMaterials((prev) => prev.filter((m) => m !== mat));
                    } else {
                      setSupplierMaterials((prev) => [...prev, mat]);
                    }
                  }}
                  className={[
                    "rounded-full px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer border",
                    active
                      ? "bg-action text-on-action border-action font-bold shadow-2xs"
                      : "border-line bg-card text-muted hover:border-action/40 hover:text-ink",
                  ].join(" ")}
                >
                  {active ? `✓ ${mat}` : `+ ${mat}`}
                </button>
              );
            })}
          </div>
          {supplierMaterials.length > 0 && (
            <p className="mt-2.5 text-xs text-muted">
              Selected {supplierMaterials.length} material(s) linked to this vendor for BOM procurement.
            </p>
          )}
        </Panel>

        {/* Layer 4: Notes & Credit Terms */}
        <Panel title="4. Notes &amp; Credit Agreements">
          <TextArea
            value={supplierDraft.notes}
            onChange={(e) => updateSupplierField("notes", e.target.value)}
            placeholder="Credit terms, delivery lead times, discount agreements…"
            rows={2}
          />
        </Panel>
      </div>
    );
  }

  // ── Full-page Layered View: Record Purchase Order ──
  if (showAddPurchase && canRecordPurchases) {
    const selectedVendor = data.suppliers.find((s) => s.id === purchaseDraft.supplierId);
    const itemsTotalCents = purchaseLines.reduce(
      (sum, l) => sum + Math.max(1, Number(l.qty) || 1) * Math.round((Number(l.unitPrice) || 0) * 100),
      0,
    );
    const effectiveAmountCents =
      purchaseLines.length > 0 ? itemsTotalCents : (parseKes(purchaseDraft.purchaseAmount) ?? 0);
    const effectiveDesc =
      purchaseLines.length > 0
        ? purchaseLines
            .filter((l) => l.description.trim())
            .map((l) => `${l.qty || 1}${l.unit ? ` ${l.unit}` : ""} ${l.description.trim()}`)
            .join("; ")
        : purchaseDraft.purchaseDesc.trim();

    const addPresetLine = (desc: string, qty: string, unit: string, unitPrice: string) => {
      setPurchaseLines((prev) => [
        ...prev,
        { id: crypto.randomUUID(), description: desc, qty, unit, unitPrice },
      ]);
    };

    return (
      <div className="grid gap-4 pb-16">
        {/* Layer 0: Sticky Top Header */}
        <div className="no-print sticky top-0 z-30 -mx-4 -mt-4 mb-2 flex flex-wrap items-center justify-between gap-2.5 border-b border-line/70 bg-card/95 px-4 py-2.5 backdrop-blur-md shadow-2xs sm:-mx-6 sm:px-6 sm:-mt-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setShowAddPurchase(false)}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-line bg-background/60 px-3 text-xs font-bold text-ink hover:border-action/40 hover:text-action transition-all shrink-0 active:scale-95 cursor-pointer"
            >
              <span>←</span>
              <span className="hidden sm:inline">Suppliers</span>
              <span className="sm:hidden">Back</span>
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-sm font-extrabold sm:text-base text-ink">
                Record Purchase Order
              </h1>
              <p className="truncate text-[11px] text-muted">
                {selectedVendor ? selectedVendor.name : "Select vendor & materials"}
              </p>
            </div>
          </div>
          <Button
            variant="gold"
            disabled={!purchaseDraft.supplierId || !effectiveDesc || effectiveAmountCents <= 0}
            onClick={() =>
              void run("Purchase recorded", () =>
                savePurchase({
                  data: {
                    supplierId: purchaseDraft.supplierId,
                    jobId: purchaseJobId || undefined,
                    description: effectiveDesc,
                    amountCents: effectiveAmountCents,
                  },
                }).then((next) => {
                  setData(next);
                  clearPurchaseDraft();
                  setPurchaseLines([]);
                  setPurchaseJobId("");
                  setActiveTab("purchases");
                  setShowAddPurchase(false);
                }),
              )
            }
            className="h-9 text-xs px-3.5 font-bold"
          >
            💾 Save Purchase Order
          </Button>
        </div>

        {/* Layer 1: Vendor & Job Allocation */}
        <Panel title="1. Vendor &amp; Production Job Allocation">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Supplier / Vendor *">
              <Select
                value={purchaseDraft.supplierId}
                onChange={(e) => updatePurchaseField("supplierId", e.target.value)}
              >
                <option value="">— Select Supplier —</option>
                {data.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.category || "Materials"})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Link to Production Job (Optional)">
              <Select value={purchaseJobId} onChange={(e) => setPurchaseJobId(e.target.value)}>
                <option value="">General Workshop Stock / Overhead</option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.number} · {j.clientName || "Client"} · {j.title}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </Panel>

        {/* Layer 2: Purchased Materials / Line Items */}
        <Panel title={`2. Materials &amp; Services Purchased (${purchaseLines.length})`}>
          <div className="grid gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted block mb-1.5">
                Quick Item Presets
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: "Perspex Sheets", desc: "3mm White & Clear Perspex Acrylic", qty: "10", unit: "sheets", unitPrice: "3600" },
                  { label: "LEDs & PSU", desc: "LED Modules 12V + 400W Power Supply", qty: "1", unit: "set", unitPrice: "28000" },
                  { label: "Cast Vinyl", desc: "Cast Vinyl Roll + Transfer Tape", qty: "2", unit: "rolls", unitPrice: "9250" },
                  { label: "CNC Cutting", desc: "CNC Router & Laser Cutting Service", qty: "1", unit: "job", unitPrice: "12000" },
                  { label: "Steel Tubes", desc: "Steel RHS 1x1 inch & Angle Iron", qty: "10", unit: "pcs", unitPrice: "1500" },
                  { label: "F2 Adhesive", desc: "F2 Contact Adhesive & Cleaners", qty: "6", unit: "tins", unitPrice: "500" },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => addPresetLine(p.desc, p.qty, p.unit, p.unitPrice)}
                    className="rounded-full border border-line bg-card px-2.5 py-1 text-xs font-semibold text-muted hover:border-action/40 hover:text-action transition-colors cursor-pointer"
                  >
                    + {p.label}
                  </button>
                ))}
              </div>
            </div>

            {purchaseLines.map((line) => {
              const lineTotal = Math.round(Math.max(1, Number(line.qty) || 1) * (Number(line.unitPrice) || 0) * 100);
              return (
                <div key={line.id} className="rounded-xl border border-line bg-card p-3.5 shadow-2xs">
                  <div className="grid gap-3 sm:grid-cols-12 items-end">
                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                        Material / Item Description
                      </label>
                      <TextInput
                        value={line.description}
                        onChange={(e) =>
                          setPurchaseLines((prev) =>
                            prev.map((r) => (r.id === line.id ? { ...r, description: e.target.value } : r)),
                          )
                        }
                        placeholder="e.g. 3mm Clear Perspex Sheet"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                        Qty
                      </label>
                      <TextInput
                        type="number"
                        min="1"
                        value={line.qty}
                        onChange={(e) =>
                          setPurchaseLines((prev) =>
                            prev.map((r) => (r.id === line.id ? { ...r, qty: e.target.value } : r)),
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                        Unit
                      </label>
                      <TextInput
                        value={line.unit}
                        onChange={(e) =>
                          setPurchaseLines((prev) =>
                            prev.map((r) => (r.id === line.id ? { ...r, unit: e.target.value } : r)),
                          )
                        }
                        placeholder="pcs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                        Unit Cost ({ws?.company.currencyCode ?? "KES"})
                      </label>
                      <TextInput
                        type="number"
                        min="0"
                        value={line.unitPrice}
                        onChange={(e) =>
                          setPurchaseLines((prev) =>
                            prev.map((r) => (r.id === line.id ? { ...r, unitPrice: e.target.value } : r)),
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-center justify-between sm:flex-col sm:items-end">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Total</p>
                      <div className="flex items-center gap-2">
                        <p className="font-display text-sm font-black tabular-nums text-ink">
                          <Money cents={lineTotal} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                        </p>
                        <button
                          type="button"
                          onClick={() => setPurchaseLines((prev) => prev.filter((r) => r.id !== line.id))}
                          className="text-muted hover:text-danger p-1 cursor-pointer"
                        >
                          <X className="size-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => addPresetLine("", "1", "pcs", "0")}
              className="rounded-xl border border-dashed border-action/60 bg-action/5 hover:bg-action/15 py-2.5 px-4 text-xs font-extrabold text-action transition-all cursor-pointer"
            >
              + Add Material / Service Line
            </button>

            {purchaseLines.length === 0 && (
              <div className="grid gap-3 sm:grid-cols-2 border-t border-line/50 pt-3">
                <Field label="Or Quick Single Description">
                  <TextInput
                    value={purchaseDraft.purchaseDesc}
                    onChange={(e) => updatePurchaseField("purchaseDesc", e.target.value)}
                    placeholder="e.g. 10 sheets 3mm ACM, 2 rolls vinyl"
                  />
                </Field>
                <Field label={`Total Amount (${ws?.company.currencyCode ?? "KES"})`}>
                  <TextInput
                    value={purchaseDraft.purchaseAmount}
                    inputMode="decimal"
                    onChange={(e) => updatePurchaseField("purchaseAmount", e.target.value)}
                    placeholder="0.00"
                  />
                </Field>
              </div>
            )}
          </div>
        </Panel>

        {/* Layer 3: Purchase Total Summary */}
        <Panel title="3. Purchase Order Summary">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted">Total Procurement Spend</span>
            <span className="font-display text-xl font-extrabold text-ink">
              <Money cents={effectiveAmountCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
            </span>
          </div>
        </Panel>
      </div>
    );
  }

  return (
    <div className="grid gap-4 pb-8">
      {/* ── Page Header ── */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Suppliers &amp; Procurement</h1>
          <p className="text-sm text-muted">
            Manage material vendors, workshop suppliers, and record purchase orders
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canWriteOperations && (
            <Button onClick={() => setShowAddSupplier(true)}>
              <Plus className="size-4" /> Add Vendor
            </Button>
          )}
          {canRecordPurchases && data.suppliers.length > 0 && (
            <Button variant="ghost" onClick={() => setShowAddPurchase(true)}>
              + Record Purchase
            </Button>
          )}
        </div>
      </div>

      {/* ── Top Metrics ── */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-card p-4 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Active Suppliers</span>
          <p className="font-display text-2xl font-black text-ink mt-0.5">
            {data.suppliers.length}
          </p>
          <p className="text-xs text-muted">Approved vendor contacts</p>
        </div>
        {canViewCosts && <div className="rounded-2xl border border-line bg-card p-4 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Total Purchases Logged</span>
          <p className="font-display text-2xl font-black text-ink mt-0.5">
            {data.purchases?.length ?? 0}
          </p>
          <p className="text-xs text-muted">Procurement transactions</p>
        </div>}
        {canViewCosts && (
          <div className="rounded-2xl border border-amber-400/30 bg-amber-50/50 p-4 shadow-2xs dark:bg-amber-900/10">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Total Procurement Spend</span>
            <p className="font-display text-2xl font-black text-ink mt-0.5">
              <Money cents={totalPurchases} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
            </p>
            <p className="text-xs text-muted">Materials &amp; external supplies</p>
          </div>
        )}
      </div>

      {/* ── Navigation Tabs & Search ── */}
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-3 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5">
          {canViewCosts && <button
            type="button"
            onClick={() => setActiveTab("suppliers")}
            className={[
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
              activeTab === "suppliers"
                ? "border border-action/60 bg-action/10 text-action"
                : "border border-line/60 bg-background/50 text-muted hover:border-action/30 hover:text-ink",
            ].join(" ")}
          >
            🏢 Suppliers ({data.suppliers.length})
          </button>}
          <button
            type="button"
            onClick={() => setActiveTab("purchases")}
            className={[
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
              activeTab === "purchases"
                ? "border border-action/60 bg-action/10 text-action"
                : "border border-line/60 bg-background/50 text-muted hover:border-action/30 hover:text-ink",
            ].join(" ")}
          >
            📦 Purchases ({data.purchases?.length ?? 0})
          </button>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <TextInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={activeTab === "suppliers" ? "Search suppliers…" : "Search purchases…"}
              className="pl-9 text-xs"
            />
          </div>
          <ViewToggle mode={viewMode} onChange={setViewMode} />
        </div>
      </div>

      {/* ── Suppliers Tab ── */}
      {activeTab === "suppliers" && (
        <div className="grid gap-3">
          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 pb-1">
            {[
              { id: "all", label: "All Vendors" },
              { id: "Materials & Acrylics", label: "💎 Materials & Acrylics" },
              { id: "Printing & Vinyl", label: "🖨️ Printing & Vinyl" },
              { id: "Metal & Fabrication", label: "⚙️ Metal & Fabrication" },
              { id: "Electrical & LEDs", label: "💡 Electrical & LEDs" },
              { id: "Hardware & Fasteners", label: "🔩 Hardware" },
              { id: "Installation & Rigging", label: "🏗️ Rigging & Labour" },
              { id: "General & Consumables", label: "📦 Consumables" },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSupplierCategoryFilter(cat.id)}
                className={[
                  "rounded-full px-3 py-1 text-2xs font-bold transition-all cursor-pointer border",
                  supplierCategoryFilter === cat.id
                    ? "bg-action text-on-action border-action shadow-2xs"
                    : "border-line bg-card text-muted hover:border-action/40 hover:text-ink",
                ].join(" ")}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {filteredSuppliers.length === 0 ? (
            <Empty text="No suppliers found matching this category or search. Click '+ Add Vendor' to register a supplier." />
          ) : viewMode === "linear" ? (
            <div className="grid gap-2">
              {filteredSuppliers.map((s) => {
                const sPurchases = data.purchases?.filter((p) => p.supplierId === s.id) ?? [];
                const sSpend = sPurchases.reduce((acc, p) => acc + (p.amountCents || 0), 0);
                return (
                  <div
                    key={s.id}
                    className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-line bg-card p-4 transition-all hover:border-action/40 hover:bg-paper/40"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display font-extrabold text-base text-ink">{s.name}</span>
                        <span className="rounded-full bg-action/10 px-2 py-0.5 text-[10px] font-bold text-action border border-action/20">
                          {s.category || "Materials & Acrylics"}
                        </span>
                        {s.kraPin && (
                          <span className="rounded bg-background px-1.5 py-0.2 text-[10px] font-mono text-muted border border-line">
                            PIN: {s.kraPin}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                        {s.phone && <span className="font-mono text-ink/80">{s.phone}</span>}
                        {s.email && <span>{s.email}</span>}
                        {s.address && <span>📍 {s.address}</span>}
                      </div>

                      {/* Materials tags */}
                      {s.materials && s.materials.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {s.materials.map((m) => (
                            <span key={m} className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                              ★ {m}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-line/40 w-full sm:w-auto justify-between sm:justify-end">
                      {canViewCosts && <div className="text-left sm:text-right mr-2">
                        <span className="text-[10px] uppercase font-bold tracking-wider text-muted block">Procurement</span>
                        <span className="text-xs font-mono font-bold text-ink">
                          {sPurchases.length > 0 ? (
                            <>{formatCurrency(sSpend, ws?.company.currencyCode, ws?.company.currencySymbol)} <span className="text-muted text-[10px] font-normal">({sPurchases.length} POs)</span></>
                          ) : (
                            <span className="text-muted text-[11px] font-normal">No POs yet</span>
                          )}
                        </span>
                      </div>}

                      {s.phone && (
                        <div className="flex items-center gap-1">
                          <a
                            href={`tel:${s.phone}`}
                            className="inline-flex items-center justify-center size-8 rounded-lg border border-line bg-background/50 text-action hover:border-action transition"
                            title="Call supplier"
                          >
                            <Phone className="size-3.5" />
                          </a>
                          <a
                            href={`https://wa.me/${s.phone.replace(/\D/g, "").replace(/^0/, "254").replace(/^(\d{9})$/, "254$1")}?text=${encodeURIComponent("Hello, regarding material procurement for Touchline:")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center size-8 rounded-lg bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 border border-emerald-500/20 text-xs transition"
                            title="WhatsApp supplier"
                          >
                            💬
                          </a>
                        </div>
                      )}

                      {canWriteOperations && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSupplier(s);
                            updateSupplierField("name", s.name);
                            updateSupplierField("phone", s.phone || "");
                            updateSupplierField("email", s.email || "");
                            updateSupplierField("category", s.category || "Materials & Acrylics");
                            updateSupplierField("kraPin", s.kraPin || "");
                            updateSupplierField("address", s.address || "");
                            updateSupplierField("notes", s.notes || "");
                            setSupplierMaterials(s.materials ? [...s.materials] : []);
                            setShowAddSupplier(true);
                          }}
                          className="rounded-lg border border-line bg-background p-1.5 text-xs text-muted hover:text-ink hover:border-action/40 transition-colors"
                          title="Edit vendor"
                        >
                          ✏️
                        </button>
                      )}

                      {canRecordPurchases && (
                        <button
                          type="button"
                          onClick={() => {
                            updatePurchaseField("supplierId", s.id);
                            setShowAddPurchase(true);
                          }}
                          className="rounded-lg border border-line bg-background px-2.5 py-1.5 text-xs font-bold text-action hover:border-action/40 transition-colors cursor-pointer"
                        >
                          + PO
                        </button>
                      )}

                      {canWriteOperations && (
                        <button
                          type="button"
                          onClick={() => setDeletingSupplier(s)}
                          className="p-1.5 text-muted hover:text-danger transition-colors"
                          title="Delete vendor"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSuppliers.map((s) => {
                const sPurchases = data.purchases?.filter((p) => p.supplierId === s.id) ?? [];
                const sSpend = sPurchases.reduce((acc, p) => acc + (p.amountCents || 0), 0);
                return (
                  <div
                    key={s.id}
                    className="rounded-2xl border border-line bg-card p-4 shadow-2xs hover:border-action/40 transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-display text-base font-extrabold text-ink">{s.name}</h3>
                          <span className="inline-block mt-0.5 rounded-full bg-action/10 px-2 py-0.2 text-[10px] font-bold text-action border border-action/20">
                            {s.category || "Materials & Acrylics"}
                          </span>
                        </div>
                        <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-600 border border-emerald-300/30">
                          Active
                        </span>
                      </div>

                      {s.phone ? (
                        <div className="mt-3 flex items-center gap-2">
                          <a
                            href={`tel:${s.phone}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-background/50 px-2.5 py-1 text-xs font-medium text-ink hover:text-action transition"
                            title="Call supplier"
                          >
                            <Phone className="size-3 text-action" />
                            {s.phone}
                          </a>
                          <a
                            href={`https://wa.me/${s.phone.replace(/\D/g, "").replace(/^0/, "254").replace(/^(\d{9})$/, "254$1")}?text=${encodeURIComponent("Hello, regarding material procurement for Touchline:")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center size-7 rounded-lg bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 border border-emerald-500/20 text-xs transition"
                            title="WhatsApp supplier"
                          >
                            💬
                          </a>
                        </div>
                      ) : (
                        <p className="mt-2 text-xs text-muted">No phone on file</p>
                      )}

                      {s.kraPin && (
                        <p className="mt-1.5 text-xs text-muted font-mono">
                          KRA PIN: <span className="font-semibold text-ink">{s.kraPin}</span>
                        </p>
                      )}
                      {s.address && (
                        <p className="mt-1 text-xs text-muted">📍 {s.address}</p>
                      )}

                      {/* Materials tags */}
                      {s.materials && s.materials.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {s.materials.map((m) => (
                            <span key={m} className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                              ★ {m}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-line/60 flex items-center justify-between gap-2">
                      {canViewCosts && <div>
                        <span className="text-[10px] uppercase font-bold tracking-wider text-muted block">Spend</span>
                        <span className="text-xs font-mono font-bold text-ink">
                          {sPurchases.length > 0 ? formatCurrency(sSpend, ws?.company.currencyCode, ws?.company.currencySymbol) : formatCurrency(0, ws?.company.currencyCode, ws?.company.currencySymbol)}
                        </span>
                      </div>}

                      <div className="flex items-center gap-1.5">
                        {canWriteOperations && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSupplier(s);
                              updateSupplierField("name", s.name);
                              updateSupplierField("phone", s.phone || "");
                              updateSupplierField("email", s.email || "");
                              updateSupplierField("category", s.category || "Materials & Acrylics");
                              updateSupplierField("kraPin", s.kraPin || "");
                              updateSupplierField("address", s.address || "");
                              updateSupplierField("notes", s.notes || "");
                              setSupplierMaterials(s.materials ? [...s.materials] : []);
                              setShowAddSupplier(true);
                            }}
                            className="p-1 text-muted hover:text-ink transition-colors"
                            title="Edit vendor"
                          >
                            ✏️
                          </button>
                        )}
                        {canRecordPurchases ? (
                          <button
                            type="button"
                            onClick={() => {
                              updatePurchaseField("supplierId", s.id);
                              setShowAddPurchase(true);
                            }}
                            className="rounded-lg border border-line bg-background px-2 py-1 text-xs font-semibold text-action hover:border-action/40 transition-colors"
                          >
                            + PO
                          </button>
                        ) : null}
                        {canWriteOperations && (
                          <button
                            type="button"
                            onClick={() => setDeletingSupplier(s)}
                            className="p-1 text-muted hover:text-danger transition-colors"
                            title="Delete vendor"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Purchases Tab ── */}
      {canViewCosts && activeTab === "purchases" && (
        <div className="grid gap-3">
          {filteredPurchases.length === 0 ? (
            <Empty text="No purchases logged yet. Click '+ Record Purchase' to add one." />
          ) : viewMode === "linear" ? (
            <div className="grid gap-1.5">
              {filteredPurchases.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-card px-4 py-3 text-sm hover:border-action/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-black text-action shrink-0">{p.number || "PO"}</span>
                    <span className="font-semibold text-ink truncate">{p.supplierName}</span>
                    <span className="hidden sm:block truncate text-xs text-muted max-w-56">{p.description}</span>
                  </div>
                  <span className="font-mono text-xs font-bold text-ink shrink-0">
                    <Money cents={p.amountCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                  </span>
                  {p.status === "received" ? (
                    <Pill tone="ok">Received</Pill>
                  ) : canRecordPurchases && p.status === "issued" ? (
                    <Button className="min-h-9 px-3 text-xs" onClick={() => receivePurchase(p.id)}>
                      Mark received
                    </Button>
                  ) : (
                    <Pill tone="muted">{p.status || "Issued"}</Pill>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredPurchases.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-line bg-card p-4 shadow-2xs hover:border-action/40 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-black text-action">{p.number || "PO"}</span>
                      <span className="font-mono text-sm font-black text-ink">
                        <Money cents={p.amountCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                      </span>
                    </div>
                    <p className="mt-1 font-semibold text-sm text-ink truncate">{p.supplierName}</p>
                    <p className="mt-0.5 text-xs text-muted line-clamp-2">{p.description}</p>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    {p.status === "received" ? (
                      <Pill tone="ok">Received</Pill>
                    ) : (
                      <Pill tone="muted">{p.status || "Issued"}</Pill>
                    )}
                    {canRecordPurchases && p.status === "issued" ? (
                      <Button className="min-h-9 px-3 text-xs" onClick={() => receivePurchase(p.id)}>
                        Mark received
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Confirm Delete Supplier Modal ── */}
      {deletingSupplier && (
        <ConfirmDeleteDialog
          isOpen={!!deletingSupplier}
          title={`Delete Vendor "${deletingSupplier.name}"?`}
          message="Are you sure you want to remove this vendor? This action cannot be undone."
          warningDetails={[
            "Vendor contact details and procurement logs will be permanently removed.",
            "If this vendor has linked purchase orders, deletion will be blocked to maintain financial audit integrity.",
          ]}
          loading={deleteLoading}
          onConfirm={async () => {
            setDeleteLoading(true);
            try {
              await run("Vendor deleted", async () => {
                await deleteSupplier({ data: deletingSupplier.id });
                setDeletingSupplier(null);
                refresh();
              });
            } finally {
              setDeleteLoading(false);
            }
          }}
          onCancel={() => setDeletingSupplier(null)}
        />
      )}
    </div>
  );
}

// ─── Business Reports & Analytics Page ─────────────────────────────────────────

export function ReportsPage() {
  const { ws } = useWs();
  const canViewAudit = hasPermission(ws?.effectivePermissions ?? ws?.role, "viewAudit");
  const [data, setData] = useState<Awaited<ReturnType<typeof report>> | null>(null);
  const [auditRows, setAuditRows] = useState<Awaited<ReturnType<typeof listAudit>>>([]);
  const [error, setError] = useState("");
  const [reportTab, setReportTab] = useState<"overview" | "aging" | "clients" | "operations" | "audit">("overview");
  const [periodPreset, setPeriodPreset] = useState<"all" | "month" | "30d" | "quarter" | "year" | "custom">("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [divisionFilter, setDivisionFilter] = useState<"all" | "branding" | "signage">("all");
  const [auditSearch, setAuditSearch] = useState("");
  const currencyCode = ws?.company.currencyCode ?? "KES";
  const currencySymbol = ws?.company.currencySymbol ?? "";

  const applyPreset = (preset: typeof periodPreset) => {
    setPeriodPreset(preset);
    const today = todayNairobi();
    if (preset === "all") {
      setFromDate("");
      setToDate("");
    } else if (preset === "month") {
      setFromDate(`${today.slice(0, 7)}-01`);
      setToDate(today);
    } else if (preset === "30d") {
      setFromDate(addDays(today, -30));
      setToDate(today);
    } else if (preset === "quarter") {
      setFromDate(addDays(today, -90));
      setToDate(today);
    } else if (preset === "year") {
      setFromDate(`${today.slice(0, 4)}-01-01`);
      setToDate(today);
    }
  };

  useEffect(() => {
    report({ data: { from: fromDate || undefined, to: toDate || undefined, division: divisionFilter } })
      .then(setData)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load reports"));
  }, [fromDate, toDate, divisionFilter]);

  useEffect(() => {
    if (canViewAudit) {
      listAudit().then(setAuditRows).catch(() => undefined);
    }
  }, [canViewAudit]);

  if (!data) return <Wait error={error} text="Analyzing accounts and computing reports…" />;

  const maxMonthVal = Math.max(
    1,
    ...data.salesByMonth.map((m) => Math.max(m.branding + m.signage, m.collected, m.spend)),
  );
  const totalAgingOutstanding =
    data.aging.current + data.aging.d30 + data.aging.d60 + data.aging.d90 + data.aging.d90plus;

  const totalQuotes =
    data.conversion.approved +
    data.conversion.sent +
    data.conversion.draft +
    data.conversion.rejected +
    data.conversion.expired;
  const quoteWinRate =
    totalQuotes > 0 ? Math.round((data.conversion.approved / totalQuotes) * 100) : 0;

  const peakMonth =
    data.salesByMonth.length > 0
      ? [...data.salesByMonth].sort((a, b) => b.branding + b.signage - (a.branding + a.signage))[0]!
      : null;
  const peakDay = [...data.peakTimes.byDay].sort((a, b) => b.count - a.count)[0];
  const peakHour = [...data.peakTimes.byHour].sort((a, b) => b.count - a.count)[0];
  const maxDayCount = Math.max(1, ...data.peakTimes.byDay.map((d) => d.count));
  const maxHourCount = Math.max(1, ...data.peakTimes.byHour.map((h) => h.count));

  const downloadCsvReport = () => {
    let headers: string[] = [];
    let rows: string[][] = [];
    let filename = `touchline-report-${todayNairobi()}.csv`;
    if (reportTab === "overview") {
      headers = ["Month", `${divisionDisplayName("branding", ws?.company)} (${currencyCode})`, `${divisionDisplayName("signage", ws?.company)} (${currencyCode})`, `Total Invoiced (${currencyCode})`, `Collected (${currencyCode})`, `Procurement (${currencyCode})`];
      rows = data.salesByMonth.map((m) => [
        m.month,
        (m.branding / 100).toFixed(2),
        (m.signage / 100).toFixed(2),
        ((m.branding + m.signage) / 100).toFixed(2),
        (m.collected / 100).toFixed(2),
        (m.spend / 100).toFixed(2),
      ]);
      filename = `touchline-sales-summary-${todayNairobi()}.csv`;
    } else if (reportTab === "aging") {
      headers = ["Invoice #", "Client", "Due Date", "Days Overdue", `Balance Due (${currencyCode})`];
      rows = data.overdueInvoices.map((o) => [
        o.number,
        o.clientName,
        o.dueDate,
        String(o.daysOverdue),
        (o.balanceCents / 100).toFixed(2),
      ]);
      filename = `touchline-aging-${todayNairobi()}.csv`;
    } else if (reportTab === "clients") {
      headers = ["Client", `Total Billed (${currencyCode})`, `Paid (${currencyCode})`, `Balance Due (${currencyCode})`];
      rows = data.clients.map((cl) => [
        cl.name,
        (cl.billed / 100).toFixed(2),
        (cl.paid / 100).toFixed(2),
        (cl.balance / 100).toFixed(2),
      ]);
      filename = `touchline-clients-${todayNairobi()}.csv`;
    } else if (reportTab === "operations") {
      headers = ["Vendor", "PO Count", `Total Spend (${currencyCode})`];
      rows = data.vendors.map((v) => [v.name, String(v.count), (v.amountCents / 100).toFixed(2)]);
      filename = `touchline-procurement-${todayNairobi()}.csv`;
    } else {
      headers = ["Timestamp", "User", "Action", "Entity", "Detail"];
      rows = auditRows.map((a) => [a.at, a.userName, a.action, a.entity, a.detail]);
      filename = `touchline-audit-${todayNairobi()}.csv`;
    }
    const csv = serializeCsv(headers, rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredAudit = auditRows.filter((a) => {
    if (!auditSearch.trim()) return true;
    const q = auditSearch.toLowerCase();
    return (
      a.userName.toLowerCase().includes(q) ||
      a.action.toLowerCase().includes(q) ||
      a.entity.toLowerCase().includes(q) ||
      a.detail.toLowerCase().includes(q)
    );
  });

  return (
    <div className="grid gap-5 pb-12">
      {/* ── Header & Export Controls ── */}
      <div className="no-print flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Reports &amp; Internal Audit</h1>
          <p className="text-sm text-muted">
            Executive turnover, cashflow graphs, peak activity times, debt aging, and operational audit
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" onClick={downloadCsvReport} className="h-9 text-xs font-bold">
            <Download className="size-3.5" /> Export CSV
          </Button>
          <SaveDropdown
            onSavePdf={() => triggerSavePdf()}
            onSaveWord={() =>
              ws &&
              void downloadDocumentDocx({
                docTitle: "Executive Audit Report",
                docNumber: todayNairobi(),
                company: ws.company,
                meta: [
                  ["Period", fromDate || toDate ? `${fromDate || "Start"} → ${toDate || "Today"}` : "All Time"],
                  ["Division", divisionDisplayName(divisionFilter, ws?.company)],
                  ["Taxable Turnover", formatCurrency(data.vat.taxableCents, currencyCode, currencySymbol)],
                  ["Cash Collected", formatCurrency(data.totals.collectedCents, currencyCode, currencySymbol)],
                  ["Uncollected Receivables", formatCurrency(totalAgingOutstanding, currencyCode, currencySymbol)],
                ],
                columns: ["Month", `${divisionDisplayName("branding", ws?.company)} (${currencyCode})`, `${divisionDisplayName("signage", ws?.company)} (${currencyCode})`, `Collected (${currencyCode})`, `Procurement (${currencyCode})`],
                rows: data.salesByMonth.map((m) => [
                  m.month,
                  (m.branding / 100).toLocaleString("en-KE", { minimumFractionDigits: 2 }),
                  (m.signage / 100).toLocaleString("en-KE", { minimumFractionDigits: 2 }),
                  (m.collected / 100).toLocaleString("en-KE", { minimumFractionDigits: 2 }),
                  (m.spend / 100).toLocaleString("en-KE", { minimumFractionDigits: 2 }),
                ]),
              })
            }
          />
        </div>
      </div>

      {/* ── Filter Bar: Time Period & Division ── */}
      <div className="no-print rounded-2xl border border-line bg-card p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted mr-1">Period:</span>
          {[
            { key: "all", label: "All Time" },
            { key: "month", label: "This Month" },
            { key: "30d", label: "Last 30 Days" },
            { key: "quarter", label: "90 Days" },
            { key: "year", label: "This Year" },
            { key: "custom", label: "Custom" },
          ].map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => applyPreset(p.key as typeof periodPreset)}
              className={[
                "rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer border",
                periodPreset === p.key
                  ? "border-action bg-action/15 text-action font-bold"
                  : "border-line/70 bg-background/50 text-muted hover:text-ink",
              ].join(" ")}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {periodPreset === "custom" && (
            <div className="flex items-center gap-1.5 text-xs">
              <TextInput type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="h-8 text-xs w-34" />
              <span className="text-muted">→</span>
              <TextInput type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="h-8 text-xs w-34" />
            </div>
          )}
          <div className="inline-flex rounded-xl border border-line bg-background p-0.5">
            {[
              { key: "all", label: divisionDisplayName("all") },
              { key: "branding", label: divisionDisplayName("branding", ws?.company) },
              { key: "signage", label: divisionDisplayName("signage", ws?.company) },
            ].map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => setDivisionFilter(d.key as typeof divisionFilter)}
                className={[
                  "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                  divisionFilter === d.key ? "bg-action text-on-action" : "text-muted hover:text-ink",
                ].join(" ")}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Top Level KPIs ── */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-line bg-card p-4 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Invoiced Turnover</span>
          <p className="font-display text-xl font-black text-ink mt-0.5">
            <Money cents={data.totals.invoicedCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
          </p>
          <p className="text-xs text-muted">{data.totals.invoiceCount} issued ({data.vat.plainCount} plain · {data.vat.taxCount} tax)</p>
        </div>

        <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/5 p-4 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Cash Collected</span>
          <p className="font-display text-xl font-black text-emerald-700 dark:text-emerald-400 mt-0.5">
            <Money cents={data.totals.collectedCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
          </p>
          <p className="text-xs text-muted">Posted receipts in period</p>
        </div>

        <div className="rounded-2xl border border-line bg-card p-4 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-action">Output VAT (16%)</span>
          <p className="font-display text-xl font-black text-action mt-0.5">
            <Money cents={data.vat.outputVatCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
          </p>
          <p className="text-xs text-muted">Taxable net: <Money cents={data.vat.taxableCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></p>
        </div>

        <div className="rounded-2xl border border-line bg-card p-4 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Receivables Due</span>
          <p className="font-display text-xl font-black text-amber-700 dark:text-amber-400 mt-0.5">
            <Money cents={totalAgingOutstanding} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
          </p>
          <p className="text-xs text-muted">{data.overdueInvoices.length} overdue invoice(s)</p>
        </div>

        <div className="rounded-2xl border border-line bg-card p-4 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Quote Win Rate</span>
          <p className="font-display text-xl font-black text-emerald-600 mt-0.5">
            {quoteWinRate}%
          </p>
          <p className="text-xs text-muted">
            {data.conversion.approved} of {totalQuotes} approved
          </p>
        </div>
      </div>

      {/* ── Report Tab Switcher ── */}
      <div className="no-print flex gap-1.5 flex-wrap border-b border-line/60 pb-2">
        {[
          { key: "overview", label: "📈 Overview & Peak Times" },
          { key: "aging", label: "⏳ Debt Aging (Who Owes)" },
          { key: "clients", label: "👥 Clients & Channels" },
          { key: "operations", label: "🛠️ Operations & Procurement" },
          ...(canViewAudit ? [{ key: "audit", label: "🛡️ Internal Audit Log" }] : []),
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setReportTab(t.key as typeof reportTab)}
            className={[
              "rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
              reportTab === t.key
                ? "border-action bg-action/10 text-action font-bold"
                : "border-line/60 bg-background/50 text-muted hover:border-action/30 hover:text-ink",
            ].join(" ")}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Tab 1: Overview, SVG Graphs & Peak Times ── */}
      {reportTab === "overview" && (
        <div className="grid gap-4">
          <Panel title="Monthly Revenue vs Collections &amp; Procurement Graph">
            {data.salesByMonth.length === 0 ? (
              <Empty text="No issued invoices or collections yet in this period." />
            ) : (
              <div className="space-y-4">
                {/* Legend */}
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[#c4962c]" /> Branding</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-sky-500" /> Signage</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-emerald-500" /> Cash Collected</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-rose-500" /> Supplier Spend</span>
                </div>

                {/* SVG Grouped Bar Chart */}
                <div className="overflow-x-auto">
                  <svg
                    viewBox={`0 0 ${Math.max(480, data.salesByMonth.length * 110)} 210`}
                    className="w-full min-w-[460px] h-52"
                    role="img"
                    aria-label="Monthly Revenue vs Collections Graph"
                  >
                    {[0.25, 0.5, 0.75, 1].map((g) => (
                      <line
                        key={g}
                        x1="0"
                        x2="100%"
                        y1={170 - g * 145}
                        y2={170 - g * 145}
                        stroke="currentColor"
                        strokeOpacity="0.1"
                        strokeDasharray="3 3"
                      />
                    ))}
                    {data.salesByMonth.map((m, i) => {
                      const x = 24 + i * 110;
                      const bH = Math.round((m.branding / maxMonthVal) * 145);
                      const sH = Math.round((m.signage / maxMonthVal) * 145);
                      const cH = Math.round((m.collected / maxMonthVal) * 145);
                      const pH = Math.round((m.spend / maxMonthVal) * 145);
                      return (
                        <g key={m.month}>
                          {/* Stacked Branding + Signage Revenue */}
                          <rect x={x} y={170 - bH} width="20" height={bH} rx="3" fill="#c4962c">
                            <title>{`${m.month} Branding: ${formatCurrency(m.branding, currencyCode, currencySymbol)}`}</title>
                          </rect>
                          <rect x={x} y={170 - bH - sH} width="20" height={sH} rx="3" fill="#0ea5e9">
                            <title>{`${m.month} Signage: ${formatCurrency(m.signage, currencyCode, currencySymbol)}`}</title>
                          </rect>
                          {/* Collected */}
                          <rect x={x + 24} y={170 - cH} width="20" height={cH} rx="3" fill="#10b981">
                            <title>{`${m.month} Collected: ${formatCurrency(m.collected, currencyCode, currencySymbol)}`}</title>
                          </rect>
                          {/* Spend */}
                          <rect x={x + 48} y={170 - pH} width="20" height={pH} rx="3" fill="#f43f5e">
                            <title>{`${m.month} Procurement: ${formatCurrency(m.spend, currencyCode, currencySymbol)}`}</title>
                          </rect>
                          <text x={x + 34} y="192" textAnchor="middle" className="fill-muted text-[11px] font-mono">
                            {m.month}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            )}
          </Panel>

          {/* Peak Times Analytics */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Peak Days of Week (Sales &amp; Workshop Activity)">
              <div className="flex flex-wrap items-center gap-2 mb-3 text-xs">
                {peakMonth && (
                  <span className="rounded-full border border-gold/40 bg-gold/10 px-2.5 py-0.5 font-bold text-ink">
                    🏆 Peak Month: {peakMonth.month} (<Money cents={peakMonth.branding + peakMonth.signage} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />)
                  </span>
                )}
                {peakDay && peakDay.count > 0 && (
                  <span className="rounded-full border border-action/30 bg-action/10 px-2.5 py-0.5 font-bold text-action">
                    🔥 Peak Day: {peakDay.day} ({peakDay.count} actions)
                  </span>
                )}
              </div>
              <div className="grid grid-cols-7 gap-2 items-end h-32 pt-2">
                {data.peakTimes.byDay.map((d) => {
                  const pct = Math.max(6, Math.round((d.count / maxDayCount) * 100));
                  return (
                    <div key={d.day} className="flex flex-col items-center gap-1 h-full justify-end">
                      <span className="text-[10px] font-mono text-muted">{d.count}</span>
                      <div className="w-full bg-line/40 rounded-t-lg overflow-hidden flex items-end h-20">
                        <div
                          className="w-full bg-[#c4962c] rounded-t-lg transition-all"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-bold text-ink">{d.day}</span>
                    </div>
                  );
                })}
              </div>
            </Panel>

            <Panel title="Peak Hours of Day (EAT / Nairobi)">
              <div className="flex items-center gap-2 mb-3 text-xs">
                {peakHour && peakHour.count > 0 ? (
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-bold text-emerald-700 dark:text-emerald-400">
                    ⏰ Peak Hour: {String(peakHour.hour).padStart(2, "0")}:00 ({peakHour.count} actions)
                  </span>
                ) : (
                  <span className="text-muted">Activity timestamps populate as team works</span>
                )}
              </div>
              <div className="grid grid-cols-12 gap-1 items-end h-32 pt-2">
                {data.peakTimes.byHour
                  .filter((_, idx) => idx % 2 === 0)
                  .map((h, idx) => {
                    const pairCount = h.count + (data.peakTimes.byHour[idx * 2 + 1]?.count ?? 0);
                    const pct = Math.max(6, Math.round((pairCount / Math.max(1, maxHourCount * 2)) * 100));
                    return (
                      <div key={h.hour} className="flex flex-col items-center gap-1 h-full justify-end">
                        <div
                          className="w-full bg-action/80 rounded-t transition-all"
                          style={{ height: `${pct}%` }}
                          title={`${String(h.hour).padStart(2, "0")}:00–${String(h.hour + 1).padStart(2, "0")}:59: ${pairCount} actions`}
                        />
                        <span className="text-[9px] font-mono text-muted">{String(h.hour).padStart(2, "0")}h</span>
                      </div>
                    );
                  })}
              </div>
            </Panel>
          </div>

          {/* Quotation Pipeline Conversion */}
          <Panel title="Quotation Pipeline &amp; Win Rate">
            <div className="grid gap-3 sm:grid-cols-5 text-center">
              <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3">
                <span className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-400">Approved</span>
                <p className="font-display text-2xl font-black text-emerald-700 dark:text-emerald-400">{data.conversion.approved}</p>
              </div>
              <div className="rounded-xl border border-line bg-background/40 p-3">
                <span className="text-xs font-bold uppercase text-muted">Sent &amp; Viewed</span>
                <p className="font-display text-2xl font-black text-ink">{data.conversion.sent}</p>
              </div>
              <div className="rounded-xl border border-line bg-background/40 p-3">
                <span className="text-xs font-bold uppercase text-muted">In Draft</span>
                <p className="font-display text-2xl font-black text-muted">{data.conversion.draft}</p>
              </div>
              <div className="rounded-xl border border-line bg-background/40 p-3">
                <span className="text-xs font-bold uppercase text-danger">Rejected</span>
                <p className="font-display text-2xl font-black text-danger">{data.conversion.rejected}</p>
              </div>
              <div className="rounded-xl border border-line bg-background/40 p-3">
                <span className="text-xs font-bold uppercase text-muted">Expired</span>
                <p className="font-display text-2xl font-black text-muted">{data.conversion.expired}</p>
              </div>
            </div>
          </Panel>
        </div>
      )}

      {/* ── Tab 2: Aging Receivables ── */}
      {reportTab === "aging" && (
        <div className="grid gap-4">
          <Panel title="Aging Receivables (Days Overdue)">
            <div className="grid gap-3 sm:grid-cols-5 text-center">
              <div className="rounded-2xl border border-line bg-background/40 p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Not Yet Due</span>
                <p className="font-display text-lg font-black text-ink mt-1"><Money cents={data.aging.current} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></p>
              </div>
              <div className="rounded-2xl border border-amber-300/40 bg-amber-500/5 p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">1–30 Days</span>
                <p className="font-display text-lg font-black text-amber-700 dark:text-amber-400 mt-1"><Money cents={data.aging.d30} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></p>
              </div>
              <div className="rounded-2xl border border-orange-300/40 bg-orange-500/5 p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-orange-700 dark:text-orange-400">31–60 Days</span>
                <p className="font-display text-lg font-black text-orange-700 dark:text-orange-400 mt-1"><Money cents={data.aging.d60} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></p>
              </div>
              <div className="rounded-2xl border border-red-300/40 bg-red-500/5 p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-red-600">61–90 Days</span>
                <p className="font-display text-lg font-black text-red-600 mt-1"><Money cents={data.aging.d90} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></p>
              </div>
              <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-red-700">Over 90 Days</span>
                <p className="font-display text-lg font-black text-red-700 mt-1"><Money cents={data.aging.d90plus} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></p>
              </div>
            </div>
          </Panel>

          <Panel title={`Overdue Invoices Breakdown (${data.overdueInvoices.length})`}>
            {data.overdueInvoices.length === 0 ? (
              <Empty text="No overdue invoices in this period!" />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Invoice #</Th>
                    <Th>Client</Th>
                    <Th>Due Date</Th>
                    <Th className="text-right">Overdue</Th>
                    <Th className="text-right">Balance Due</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.overdueInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-background/40 transition-colors">
                      <Td className="font-mono font-bold">
                        <Link to="/invoices/$invoiceId" params={{ invoiceId: inv.id }} className="text-action hover:underline">
                          {inv.number}
                        </Link>
                      </Td>
                      <Td className="font-semibold text-ink">{inv.clientName}</Td>
                      <Td className="text-muted font-mono text-xs">{inv.dueDate}</Td>
                      <Td className="text-right font-bold text-danger">{inv.daysOverdue}d</Td>
                      <Td className="text-right font-bold text-amber-700 dark:text-amber-400"><Money cents={inv.balanceCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Panel>
        </div>
      )}

      {/* ── Tab 3: Clients & Payment Channels ── */}
      {reportTab === "clients" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Panel title="Top Clients by Cumulative Invoiced Billing">
              {data.clients.length === 0 ? (
                <Empty text="No client billing data recorded yet." />
              ) : (
                <Table>
                  <thead>
                    <tr>
                      <Th>Client Name</Th>
                      <Th className="text-right">Total Billed</Th>
                      <Th className="text-right">Paid</Th>
                      <Th className="text-right">Balance</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.clients.map((cl) => (
                      <tr key={cl.name} className="hover:bg-background/40 transition-colors">
                        <Td className="font-bold text-ink">{cl.name}</Td>
                        <Td className="text-right font-semibold"><Money cents={cl.billed} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></Td>
                        <Td className="text-right font-semibold text-emerald-600"><Money cents={cl.paid} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></Td>
                        <Td className={["text-right font-bold", cl.balance > 0 ? "text-amber-700 dark:text-amber-400" : "text-emerald-600"].join(" ")}>
                          {cl.balance > 0 ? <Money cents={cl.balance} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /> : "Settled ✓"}
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Panel>
          </div>

          <Panel title="Collections by Payment Channel">
            <div className="grid gap-2.5">
              {data.payments.length === 0 ? (
                <Empty text="No payments recorded yet." />
              ) : (
                data.payments.map((p) => (
                  <div key={p.method} className="flex items-center justify-between rounded-xl border border-line bg-background/40 p-3 text-sm">
                    <span className="font-bold uppercase text-ink flex items-center gap-2">
                      {p.method === "mpesa" ? "📱 M-Pesa" : p.method === "bank" ? "🏛️ Bank Transfer" : p.method === "cheque" ? "📝 Cheque" : "💵 Cash"}
                    </span>
                    <span className="font-display font-black text-emerald-700 dark:text-emerald-400">
                      <Money cents={p.amountCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                    </span>
                  </div>
                ))
              )}
            </div>
          </Panel>
        </div>
      )}

      {/* ── Tab 4: Operations, Procurement & Profitability ── */}
      {reportTab === "operations" && (
        <div className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-line bg-card p-4 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Production Jobs</span>
              <p className="font-display text-2xl font-black text-ink mt-0.5">{data.operations.totalJobs}</p>
              <p className="text-xs text-muted">
                {data.operations.jobsByStage.map((s) => `${s.stage.split(" / ")[0]}: ${s.count}`).join(" · ") || "No jobs"}
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-card p-4 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Workshop Job Cards</span>
              <p className="font-display text-2xl font-black text-ink mt-0.5">{data.operations.jobCardsTotal}</p>
              <p className="text-xs text-muted">{data.operations.jobCardsSigned} signed off by clients</p>
            </div>
            <div className="rounded-2xl border border-line bg-card p-4 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Delivery Notes</span>
              <p className="font-display text-2xl font-black text-ink mt-0.5">{data.operations.deliveriesTotal}</p>
              <p className="text-xs text-muted">{data.operations.deliveriesSigned} signed handover(s)</p>
            </div>
          </div>

          <Panel title="Vendor Procurement Spend">
            {data.vendors.length === 0 ? (
              <Empty text="No supplier purchase orders recorded in this period." />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Supplier / Vendor</Th>
                    <Th className="text-right">PO Count</Th>
                    <Th className="text-right">Total Spend</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.vendors.map((v) => (
                    <tr key={v.name}>
                      <Td className="font-bold text-ink">{v.name}</Td>
                      <Td className="text-right font-mono">{v.count}</Td>
                      <Td className="text-right font-bold text-ink"><Money cents={v.amountCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /></Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Panel>

          {data.profit && (
            <Panel title="🔒 Job Profitability (Boss View)">
              {data.profit.length === 0 ? (
                <Empty text="No jobs in this period." />
              ) : (
                <div className="divide-y divide-line/60 rounded-xl border border-line overflow-hidden">
                  {data.profit.map((row) => (
                    <div key={row.job} className="flex flex-wrap items-center justify-between p-3.5 text-sm hover:bg-background/40 transition-colors">
                      <div>
                        <p className="font-bold text-ink">{row.job}</p>
                        <p className="text-xs text-muted">
                          Billed: <Money cents={row.revenueCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} /> · Cost: <Money cents={row.costCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">Net Profit</span>
                        <span className={["font-display text-base font-black", row.profitCents >= 0 ? "text-emerald-600" : "text-danger"].join(" ")}>
                          <Money cents={row.profitCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          )}
        </div>
      )}

      {/* ── Tab 5: Internal Activity Audit Log ── */}
      {reportTab === "audit" && canViewAudit && (
        <Panel title="🛡️ Internal Activity Audit Trail">
          <div className="mb-3">
            <TextInput
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Filter audit log by staff member, action, entity (invoice, quote, job)…"
            />
          </div>
          {filteredAudit.length === 0 ? (
            <Empty text="No audit events match your search." />
          ) : (
            <div className="divide-y divide-line/50 rounded-xl border border-line overflow-hidden">
              {filteredAudit.slice(0, 80).map((a, idx) => (
                <div key={`${a.at}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs hover:bg-background/40">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-ink">{a.userName}</span>
                    <span className="rounded bg-action/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-action">{a.action}</span>
                    <span className="rounded bg-muted/10 px-1.5 py-0.5 text-[10px] font-mono text-muted">{a.entity}</span>
                    <span className="text-ink/80">{a.detail}</span>
                  </div>
                  <span className="font-mono text-[11px] text-muted">
                    {new Date(a.at).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}

const KENYAN_COMPLIANCE_PRESETS = [
  {
    name: "KRA Tax Compliance Certificate (TCC)",
    notes: "Mandatory for corporate quotations and tenders. Valid for 12 months.",
    validityMonths: 12,
    permanent: false,
  },
  {
    name: "Nairobi County Single Business Permit (SBP)",
    notes: "Unified Nairobi City County commercial licence. Renew before March 31st annually.",
    validityMonths: 12,
    permanent: false,
  },
  {
    name: "NCA Signage & Construction Licence",
    notes: "National Construction Authority contractor registration for outdoor signage & billboards.",
    validityMonths: 12,
    permanent: false,
  },
  {
    name: "WIBA & Public Liability Insurance",
    notes: "Work Injury Benefits Act policy covering technicians during installations & site works.",
    validityMonths: 12,
    permanent: false,
  },
  {
    name: "CR12 Official Shareholding Extract",
    notes: "Business Registration Service list of directors & shareholders for tender qualification.",
    validityMonths: 3,
    permanent: false,
  },
  {
    name: "KRA PIN Certificate",
    notes: "Touchline Branding Limited corporate tax identification document.",
    validityMonths: 0,
    permanent: true,
  },
  {
    name: "County Signage & Advertisement Licence",
    notes: "Nairobi County advertising fees permit for external building signage & pylons.",
    validityMonths: 12,
    permanent: false,
  },
  {
    name: "Fire Safety Clearance Certificate",
    notes: "County fire & emergency inspection certificate for workshop facilities.",
    validityMonths: 12,
    permanent: false,
  },
] as const;

function computeComplianceHealth(expiresOn?: string | null) {
  if (!expiresOn || !expiresOn.trim()) {
    return { status: "permanent", label: "Permanent", tone: "muted" as const, days: Infinity };
  }
  const exp = new Date(expiresOn + "T23:59:59+03:00").getTime();
  const now = new Date().getTime();
  const diffDays = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      status: "expired",
      label: `Expired ${Math.abs(diffDays)}d ago`,
      tone: "danger" as const,
      days: diffDays,
    };
  }
  if (diffDays <= 30) {
    return {
      status: "expiring",
      label: `Expires in ${diffDays}d`,
      tone: "gold" as const,
      days: diffDays,
    };
  }
  return {
    status: "valid",
    label: `Valid (${diffDays}d left)`,
    tone: "ok" as const,
    days: diffDays,
  };
}

export function CompliancePage() {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listCompliance>> | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [reference, setReference] = useState("");
  const [expiresOn, setExpiresOn] = useState("");
  const [notes, setNotes] = useState("");
  const [isPermanent, setIsPermanent] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "valid" | "expiring" | "expired" | "permanent">("all");
  const [copiedRef, setCopiedRef] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    listCompliance().then(setRows).catch(() => setRows([]));
  }, []);

  const handleApplyPreset = (preset: typeof KENYAN_COMPLIANCE_PRESETS[number]) => {
    setName(preset.name);
    setNotes(preset.notes);
    setShowAddForm(true);
    if (preset.permanent) {
      setIsPermanent(true);
      setExpiresOn("");
    } else {
      setIsPermanent(false);
      const d = new Date();
      d.setMonth(d.getMonth() + preset.validityMonths);
      setExpiresOn(d.toISOString().slice(0, 10));
    }
  };

  const handleResetForm = () => {
    setEditingId(null);
    setName("");
    setReference("");
    setExpiresOn("");
    setNotes("");
    setIsPermanent(false);
    setShowAddForm(false);
  };

  const handleStartEdit = (doc: NonNullable<typeof rows>[number]) => {
    setEditingId(doc.id);
    setName(doc.name);
    setReference(doc.reference || "");
    setExpiresOn(doc.expiresOn || "");
    setNotes(doc.notes || "");
    setIsPermanent(!doc.expiresOn);
    setShowAddForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    const finalExpiresOn = isPermanent ? "" : expiresOn;
    await run("Document saved", async () => {
      const next = await saveCompliance({
        data: {
          id: editingId || undefined,
          name: name.trim(),
          reference: reference.trim(),
          expiresOn: finalExpiresOn,
          notes: notes.trim(),
        },
      });
      setRows(next);
      handleResetForm();
    });
  };

  const handleDelete = async (docId: string, docName: string) => {
    if (!confirm(`Are you sure you want to remove "${docName}" from compliance records?`)) return;
    await run("Document removed", async () => {
      const next = await deleteCompliance({ data: docId });
      setRows(next);
      if (editingId === docId) handleResetForm();
    });
  };

  const handleCopyRef = (refStr: string) => {
    navigator.clipboard.writeText(refStr);
    setCopiedRef(refStr);
    setTimeout(() => setCopiedRef(null), 2000);
  };

  // Metrics computation
  const metrics = useMemo(() => {
    if (!rows) return { total: 0, valid: 0, expiring: 0, expired: 0, permanent: 0 };
    let valid = 0;
    let expiring = 0;
    let expired = 0;
    let permanent = 0;

    for (const row of rows) {
      const health = computeComplianceHealth(row.expiresOn);
      if (health.status === "valid") valid++;
      else if (health.status === "expiring") expiring++;
      else if (health.status === "expired") expired++;
      else if (health.status === "permanent") permanent++;
    }

    return { total: rows.length, valid, expiring, expired, permanent };
  }, [rows]);

  // Filtered rows
  const filteredRows = useMemo(() => {
    if (!rows) return [];
    return rows.filter((row) => {
      const health = computeComplianceHealth(row.expiresOn);
      if (statusFilter !== "all" && health.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const haystack = `${row.name} ${row.reference || ""} ${row.notes || ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [rows, statusFilter, search]);

  return (
    <div className="grid gap-5">
      {/* ── Page Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle title="Company Compliance &amp; Licences" />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            onClick={() => window.print()}
            className="text-xs font-semibold"
          >
            Print Compliance Statement
          </Button>
          <Button
            variant={showAddForm ? "ghost" : "primary"}
            onClick={() => {
              if (showAddForm) handleResetForm();
              else setShowAddForm(true);
            }}
            className="gap-1.5 text-xs font-semibold"
          >
            <Plus className="size-4" />
            <span>{showAddForm ? "Cancel" : "Add Certificate"}</span>
          </Button>
        </div>
      </div>

      {/* ── KPI Metric Cards ── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-line bg-card p-4 shadow-2xs">
          <p className="text-xs font-semibold text-muted uppercase tracking-wider">Total Tracked</p>
          <p className="mt-1 font-display text-2xl font-black text-ink">{metrics.total}</p>
          <p className="text-[11px] text-muted">Certificates &amp; permits</p>
        </div>
        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4 shadow-2xs">
          <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="size-4" />
            <p className="text-xs font-bold uppercase tracking-wider">Active &amp; Valid</p>
          </div>
          <p className="mt-1 font-display text-2xl font-black text-emerald-700 dark:text-emerald-300">
            {metrics.valid + metrics.permanent}
          </p>
          <p className="text-[11px] text-muted">{metrics.permanent} permanent, {metrics.valid} renewable</p>
        </div>
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4 shadow-2xs">
          <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
            <Clock className="size-4" />
            <p className="text-xs font-bold uppercase tracking-wider">Expiring &le; 30d</p>
          </div>
          <p className="mt-1 font-display text-2xl font-black text-amber-700 dark:text-amber-300">
            {metrics.expiring}
          </p>
          <p className="text-[11px] text-muted">Action needed soon</p>
        </div>
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-4 shadow-2xs">
          <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="size-4" />
            <p className="text-xs font-bold uppercase tracking-wider">Expired</p>
          </div>
          <p className="mt-1 font-display text-2xl font-black text-rose-700 dark:text-rose-300">
            {metrics.expired}
          </p>
          <p className="text-[11px] text-muted">Requires immediate renewal</p>
        </div>
      </div>

      {/* ── Quick-Add Kenyan Presets ── */}
      <div className="no-print rounded-2xl border border-line bg-card p-4">
        <div className="flex items-center gap-2 mb-2.5">
          <Sparkles className="size-4 text-action" />
          <h2 className="font-display text-xs font-bold uppercase tracking-wider text-muted">
            Quick-Add Kenyan Statutory &amp; Tender Requirements
          </h2>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {KENYAN_COMPLIANCE_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => handleApplyPreset(preset)}
              className="inline-flex items-center gap-1 rounded-xl border border-line/80 bg-background/60 px-2.5 py-1 text-xs font-medium text-ink transition hover:border-action hover:bg-action/5 active:scale-[0.98]"
            >
              <Plus className="size-3 text-action" />
              <span>{preset.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Add / Edit Form Drawer ── */}
      {showAddForm && (
        <Panel title={editingId ? "Edit Compliance Document" : "Register Compliance Document"}>
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Document / Certificate Name">
                <TextInput
                  placeholder="e.g. KRA Tax Compliance Certificate"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </Field>
              <Field label="Reference / Certificate Number">
                <TextInput
                  placeholder="e.g. KRA0029482910"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                />
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 sm:items-center">
              <div>
                <Field label="Expiry Date">
                  <TextInput
                    type="date"
                    value={expiresOn}
                    onChange={(e) => setExpiresOn(e.target.value)}
                    disabled={isPermanent}
                    className={isPermanent ? "opacity-40 cursor-not-allowed" : ""}
                  />
                </Field>
              </div>

              <div className="pt-2 sm:pt-6">
                <label className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={isPermanent}
                    onChange={(e) => {
                      setIsPermanent(e.target.checked);
                      if (e.target.checked) setExpiresOn("");
                    }}
                    className="size-4 rounded border-line text-action focus:ring-action"
                  />
                  <span>Permanent Document (Never expires — e.g. KRA PIN, Incorporation)</span>
                </label>
              </div>
            </div>

            <Field label="Notes / Renewal Details / Authority Contacts">
              <TextInput
                placeholder="e.g. Renewed via KRA iTax portal; contact agent Peter 0722..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>

            <div className="mt-2 flex flex-wrap gap-2">
              <Button onClick={() => void handleSave()} className="text-xs font-bold">
                {editingId ? "Save Changes" : "Register Document"}
              </Button>
              <Button variant="ghost" onClick={handleResetForm} className="text-xs">
                Cancel
              </Button>
            </div>
          </div>
        </Panel>
      )}

      {/* ── Search & Filter Controls ── */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["all", "All Docs"],
              ["valid", "Active"],
              ["expiring", "Expiring Soon"],
              ["expired", "Expired"],
              ["permanent", "Permanent"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={[
                "rounded-xl px-3 py-1.5 text-xs font-semibold transition",
                statusFilter === val
                  ? "bg-action text-on-action shadow-2xs"
                  : "border border-line bg-card text-muted hover:text-ink",
              ].join(" ")}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted pointer-events-none" />
          <TextInput
            placeholder="Search documents or numbers…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* ── Document List ── */}
      {!rows ? (
        <Wait text="Loading compliance records…" />
      ) : rows.length === 0 ? (
        <Empty text="No compliance documents registered yet. Click 'Add Certificate' or pick a statutory preset above." />
      ) : filteredRows.length === 0 ? (
        <div className="rounded-2xl border border-line bg-card p-8 text-center text-xs text-muted">
          No compliance documents match your search or filter.
        </div>
      ) : (
        <div className="grid gap-3">
          {filteredRows.map((doc) => {
            const health = computeComplianceHealth(doc.expiresOn);
            return (
              <div
                key={doc.id}
                className="group relative rounded-2xl border border-line bg-card p-4 shadow-2xs transition hover:border-line/80 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold text-ink">
                        {doc.name}
                      </h3>
                      <Pill tone={health.tone}>{health.label}</Pill>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                      {doc.reference ? (
                        <div className="flex items-center gap-1.5">
                          <span>Ref:</span>
                          <strong className="font-mono text-ink">{doc.reference}</strong>
                          <button
                            type="button"
                            onClick={() => handleCopyRef(doc.reference)}
                            className="text-[10px] text-action hover:underline"
                            title="Copy reference number"
                          >
                            {copiedRef === doc.reference ? "Copied!" : "Copy"}
                          </button>
                        </div>
                      ) : (
                        <span className="italic">No reference number</span>
                      )}

                      <div>
                        <span>Expires: </span>
                        <strong className="text-ink">
                          {doc.expiresOn
                            ? new Date(doc.expiresOn).toLocaleDateString("en-KE", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })
                            : "Permanent (No Expiry)"}
                        </strong>
                      </div>
                    </div>

                    {doc.notes && (
                      <p className="mt-2 text-xs text-muted bg-background/50 rounded-xl p-2.5 border border-line/60">
                        {doc.notes}
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="no-print flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(doc)}
                      className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-muted hover:text-ink hover:bg-muted/10 transition"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(doc.id, doc.name)}
                      className="rounded-lg border border-line p-1.5 text-danger hover:bg-danger/10 transition"
                      title="Remove document"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Printable Tender Compliance Statement Table ── */}
      <div className="only-print mt-6 border-t border-line pt-4">
        <h2 className="font-display text-xl font-black">Touchline Branding Limited — Statutory Compliance Summary</h2>
        <p className="text-xs text-muted mt-1">
          Valid corporate documents, certificates, and county licences as of {new Date().toLocaleDateString("en-KE")}.
        </p>
        <table className="w-full mt-4 text-xs border border-line border-collapse">
          <thead>
            <tr className="bg-muted/10 text-left">
              <th className="p-2 border border-line">Document</th>
              <th className="p-2 border border-line">Certificate / Reference</th>
              <th className="p-2 border border-line">Expiry Date</th>
              <th className="p-2 border border-line">Status</th>
            </tr>
          </thead>
          <tbody>
            {(rows || []).map((doc) => {
              const h = computeComplianceHealth(doc.expiresOn);
              return (
                <tr key={doc.id}>
                  <td className="p-2 border border-line font-bold">{doc.name}</td>
                  <td className="p-2 border border-line font-mono">{doc.reference || "—"}</td>
                  <td className="p-2 border border-line">{doc.expiresOn || "Permanent"}</td>
                  <td className="p-2 border border-line uppercase font-bold">{h.status}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function formatAuditTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat("en-KE", {
      timeZone: "Africa/Nairobi",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(d);
  } catch {
    return iso;
  }
}

function auditIcon(entity: string, action: string) {
  if (action === "login") return <Shield className="size-4 text-emerald-500" />;
  if (entity === "quotation") return <FileText className="size-4 text-action" />;
  if (entity === "job" || entity === "expense") return <Briefcase className="size-4 text-sky-500" />;
  if (entity === "delivery") return <Truck className="size-4 text-amber-500" />;
  if (entity === "invoice" || entity === "credit_note") return <Receipt className="size-4 text-indigo-500" />;
  if (entity === "payment" || entity === "receipt") return <CreditCard className="size-4 text-emerald-600" />;
  if (entity === "client" || entity === "contact" || entity === "site") return <Users className="size-4 text-teal-500" />;
  return <Activity className="size-4 text-muted" />;
}

type SettingsTab = "company" | "workspace" | "team" | "audit" | "security" | "notifications";
type AuditCategory = "all" | "login" | "quotation" | "job" | "invoice" | "payment" | "delivery" | "client";

export function SettingsPage() {
  const { ws, error } = useWs();
  const navigate = useNavigate();
  const canManageCompany = hasPermission(ws?.effectivePermissions ?? ws?.role, "manageCompany");
  const canManageWorkspace = hasPermission(ws?.effectivePermissions ?? ws?.role, "manageWorkspace");
  const canManageTeam = hasPermission(ws?.effectivePermissions ?? ws?.role, "manageTeam");
  const canViewAudit = hasPermission(ws?.effectivePermissions ?? ws?.role, "viewAudit");
  const [activeTab, setActiveTab] = useState<SettingsTab>("company");
  const [team, setTeam] = useState<Awaited<ReturnType<typeof listTeam>> | null>(null);
  const [customRoles, setCustomRoles] = useState<Awaited<ReturnType<typeof listCompanyRoles>>>([]);
  const [roleName, setRoleName] = useState("");
  const [rolePermissions, setRolePermissions] = useState<Record<string, boolean>>({
    write: true,
    viewOperations: true,
    viewRequests: true,
    viewCommercialPricing: true,
    viewFinancials: false,
    manageFinance: false,
    viewCosts: false,
    editCosts: false,
    editPricing: false,
    manageCompany: false,
    manageWorkspace: false,
    manageTeam: false,
    viewAudit: false,
    viewForms: true,
    manageForms: true,
  });
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string>("admin");
  const [teamMemberToRemove, setTeamMemberToRemove] = useState<{ email: string; name: string } | null>(null);
  const [removingTeamMember, setRemovingTeamMember] = useState(false);
  const [form, setForm] = useState<Workspace["company"] | null>(null);
  const [adminApprovalLimit, setAdminApprovalLimit] = useState("");
  const [audit, setAudit] = useState<Awaited<ReturnType<typeof listAudit>> | null>(null);
  const [auditCategory, setAuditCategory] = useState<AuditCategory>("all");
  const [auditSearch, setAuditSearch] = useState("");
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const [passkeyMsg, setPasskeyMsg] = useState("");
  const [exportingData, setExportingData] = useState(false);
  const [exportError, setExportError] = useState("");
  const [requestTokenCopied, setRequestTokenCopied] = useState(false);
  const [requestTokenCopyError, setRequestTokenCopyError] = useState("");

  useEffect(() => {
    if (!ws) return;
    setForm(ws.company);
    setAdminApprovalLimit(String(ws.company.adminApprovalLimitCents / 100));
    if (canManageTeam) {
      listTeam().then(setTeam).catch(() => undefined);
      listCompanyRoles().then(setCustomRoles).catch(() => undefined);
    }
    if (canViewAudit) listAudit().then(setAudit).catch(() => undefined);
    if (!canManageCompany) {
      setActiveTab(canManageWorkspace ? "workspace" : canManageTeam ? "team" : canViewAudit ? "audit" : "security");
    }
  }, [ws, canManageCompany, canManageWorkspace, canManageTeam, canViewAudit]);

  if (!ws || !form) return <Wait error={error} text="Opening settings…" />;

  const set = (key: keyof typeof form, value: unknown) => setForm({ ...form, [key]: value });
  const companyJobStages = form.jobStages ?? DEFAULT_JOB_STAGE_CONFIG;
  const moveCompanyJobStage = (index: number, offset: -1 | 1) => {
    const target = index + offset;
    if (target < 0 || target >= companyJobStages.length) return;
    const reordered = [...companyJobStages];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    set("jobStages", reordered);
  };

  // Filter audit records by category & search query
  const filteredAudit = (audit ?? []).filter((row) => {
    if (auditCategory !== "all") {
      if (auditCategory === "login" && row.action !== "login") return false;
      if (auditCategory === "quotation" && row.entity !== "quotation") return false;
      if (auditCategory === "job" && row.entity !== "job" && row.entity !== "expense") return false;
      if (auditCategory === "invoice" && row.entity !== "invoice" && row.entity !== "credit_note") return false;
      if (auditCategory === "payment" && row.entity !== "payment" && row.entity !== "receipt") return false;
      if (auditCategory === "delivery" && row.entity !== "delivery") return false;
      if (auditCategory === "client" && row.entity !== "client" && row.entity !== "contact" && row.entity !== "site") return false;
    }
    if (auditSearch.trim()) {
      const q = auditSearch.toLowerCase();
      const haystack = `${row.action} ${row.entity} ${row.entityId} ${row.detail} ${row.userName || ""}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
  const activeTeamEmails = new Set((team?.members ?? []).map((member) => member.email.toLowerCase()));
  const pendingTeamEmails = (team?.allowed ?? []).filter((member) => !activeTeamEmails.has(member.email.toLowerCase()));

  const handleRegisterPasskey = async () => {
    setPasskeyLoading(true);
    setPasskeyMsg("");
    try {
      const { authClient } = await import("@/lib/auth/client");
      const res = await authClient.passkey.addPasskey({
        name: `TouchDesk (${new Date().toLocaleDateString()})`,
      });
      if (res?.error) throw new Error(res.error.message || "Failed to register passkey");
      setPasskeyMsg("✓ Passkey registered successfully on this device!");
    } catch (e) {
      setPasskeyMsg(e instanceof Error ? e.message : "Passkey registration failed");
    } finally {
      setPasskeyLoading(false);
    }
  };

  const handleCompanyExport = async () => {
    if (exportingData) return;
    if (
      !window.confirm(
        "Download a full company archive with customer, financial, staff-access, and attached-file data? Store the file securely.",
      )
    ) {
      return;
    }

    setExportingData(true);
    setExportError("");
    try {
      const contents = await exportCompanyData();
      const url = URL.createObjectURL(new Blob([contents], { type: "application/json" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `touchdesk-company-export-${todayNairobi()}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (error: unknown) {
      setExportError(error instanceof Error ? error.message : "Could not export company data.");
    } finally {
      setExportingData(false);
    }
  };

  const copyPublicRequestToken = async () => {
    setRequestTokenCopyError("");
    setRequestTokenCopied(false);
    try {
      await navigator.clipboard.writeText(ws.company.publicRequestToken);
      setRequestTokenCopied(true);
    } catch {
      setRequestTokenCopyError("Could not copy the token. Check clipboard permissions and try again.");
    }
  };

  return (
    <div className="grid gap-6">
      <PageTitle title="Settings &amp; Administration" />

      {/* Settings Navigation Tabs */}
      <div className="no-print flex flex-wrap gap-2 border-b border-line pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("notifications")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === "notifications" ? "bg-action text-on-action" : "text-muted hover:bg-paper hover:text-ink"
          }`}
        >
          <Bell className="size-4" />
          <span>Notifications</span>
        </button>
        {canManageCompany && <button
          type="button"
          onClick={() => setActiveTab("company")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === "company" ? "bg-action text-on-action" : "text-muted hover:bg-paper hover:text-ink"
          }`}
        >
          <Building className="size-4" />
          <span>Company Profile</span>
        </button>}
        {canManageWorkspace && <button
          type="button"
          onClick={() => setActiveTab("workspace")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === "workspace" ? "bg-action text-on-action" : "text-muted hover:bg-paper hover:text-ink"
          }`}
        >
          <SlidersHorizontal className="size-4" />
          <span>Workspace Builder</span>
        </button>}
        {canManageTeam && <button
          type="button"
          onClick={() => setActiveTab("team")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === "team" ? "bg-action text-on-action" : "text-muted hover:bg-paper hover:text-ink"
          }`}
        >
          <Users className="size-4" />
          <span>Team &amp; Access</span>
        </button>}
        {canViewAudit ? (
          <button
            type="button"
            onClick={() => setActiveTab("audit")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "audit" ? "bg-action text-on-action" : "text-muted hover:bg-paper hover:text-ink"
            }`}
          >
            <Activity className="size-4" />
            <span>Activity Log</span>
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => setActiveTab("security")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === "security" ? "bg-action text-on-action" : "text-muted hover:bg-paper hover:text-ink"
          }`}
        >
          <KeyRound className="size-4" />
          <span>Security &amp; Passkeys</span>
        </button>
      </div>

      {canManageCompany && activeTab === "company" && (
        <CompanySetupCard
          company={form}
          onOpenTeam={canManageTeam ? () => setActiveTab("team") : undefined}
          onOpenRateCards={() => navigate({ to: "/rate-cards" })}
        />
      )}
      {canManageWorkspace && activeTab === "workspace" && (
        <WorkspaceBuilder
          initialConfig={ws.workspaceConfig}
          companyName={ws.company.tradingName || ws.company.legalName}
          customRoles={ws.customRoles}
          hasPublishedCustomForms={ws.hasPublishedCustomForms}
        />
      )}

      {/* ── 1. Company Profile ────────────────────────────────────────────── */}
      {canManageCompany && activeTab === "company" && (
        <div className="grid gap-4">
          <Panel title="Company Information">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Legal name">
                  <TextInput value={form.legalName} onChange={(e) => set("legalName", e.target.value)} />
                </Field>
                <Field label="Trading name">
                  <TextInput value={form.tradingName} onChange={(e) => set("tradingName", e.target.value)} />
                </Field>
                <Field label="Slogan">
                  <TextInput value={form.slogan} onChange={(e) => set("slogan", e.target.value)} />
                </Field>
                <Field label="KRA PIN">
                  <TextInput value={form.kraPin} onChange={(e) => set("kraPin", e.target.value)} />
                </Field>
                <Field label="VAT Number">
                  <TextInput value={form.vatNumber} onChange={(e) => set("vatNumber", e.target.value)} />
                </Field>
                <Field label="Phones">
                  <TextInput value={form.phones} onChange={(e) => set("phones", e.target.value)} />
                </Field>
                <Field label="Official Email">
                  <TextInput type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
                </Field>
                <Field label="Website">
                  <TextInput value={form.website} onChange={(e) => set("website", e.target.value)} />
                </Field>
                <Field label="P.O. Box">
                  <TextInput value={form.poBox} onChange={(e) => set("poBox", e.target.value)} />
                </Field>
              </div>

              <h3 className="mt-6 font-display text-sm font-bold tracking-wide text-ink">Currency &amp; Financial Display</h3>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <Field label="ISO currency code">
                  <TextInput
                    value={form.currencyCode}
                    maxLength={3}
                    autoCapitalize="characters"
                    onChange={(e) => set("currencyCode", e.target.value.toUpperCase())}
                    placeholder="KES"
                  />
                </Field>
                <Field label="Currency symbol (optional)">
                  <TextInput
                    value={form.currencySymbol}
                    maxLength={12}
                    onChange={(e) => set("currencySymbol", e.target.value)}
                    placeholder="Automatic from currency code"
                  />
                </Field>
              </div>
              <p className="mt-2 text-xs text-muted">
                Use a three-letter ISO code such as KES, USD, EUR, or GBP. Leave the symbol blank to use the standard symbol. TouchDesk requires currencies with two decimal places.
              </p>

              <h3 className="mt-6 font-display text-sm font-bold tracking-wide text-ink">Banking &amp; M-Pesa Accounts</h3>
              <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Bank Name">
                  <TextInput value={form.bankName} onChange={(e) => set("bankName", e.target.value)} />
                </Field>
                <Field label="Branch">
                  <TextInput value={form.bankBranch} onChange={(e) => set("bankBranch", e.target.value)} />
                </Field>
                <Field label="Account Name">
                  <TextInput value={form.bankAccountName} onChange={(e) => set("bankAccountName", e.target.value)} />
                </Field>
                <Field label="Account Number">
                  <TextInput value={form.bankAccountNumber} onChange={(e) => set("bankAccountNumber", e.target.value)} />
                </Field>
                <Field label="M-Pesa Paybill">
                  <TextInput value={form.mpesaPaybill} onChange={(e) => set("mpesaPaybill", e.target.value)} />
                </Field>
                <Field label="M-Pesa Account No.">
                  <TextInput value={form.mpesaAccount} onChange={(e) => set("mpesaAccount", e.target.value)} />
                </Field>
                <Field label="M-Pesa Business Name">
                  <TextInput value={form.mpesaBusinessName} onChange={(e) => set("mpesaBusinessName", e.target.value)} />
                </Field>
                <Field label="M-Pesa Notification Phone">
                  <TextInput value={form.mpesaContact} onChange={(e) => set("mpesaContact", e.target.value)} />
                </Field>
              </div>

              <h3 className="mt-6 font-display text-sm font-bold tracking-wide text-ink">Division Labels</h3>
              <p className="mt-1 text-xs text-muted">
                Customize how these two fixed divisions appear across the workspace and documents. Their stored identities and workflows do not change.
              </p>
              <div className="mt-2 grid gap-3 sm:grid-cols-2 sm:max-w-2xl">
                <Field label="Branding division label">
                  <TextInput
                    value={form.divisionBrandingLabel}
                    maxLength={48}
                    onChange={(e) => set("divisionBrandingLabel", e.target.value)}
                  />
                </Field>
                <Field label="Signage division label">
                  <TextInput
                    value={form.divisionSignageLabel}
                    maxLength={48}
                    onChange={(e) => set("divisionSignageLabel", e.target.value)}
                  />
                </Field>
              </div>

              <h3 className="mt-6 font-display text-sm font-bold tracking-wide text-ink">Document Numbering Prefixes</h3>
              <div className="mt-2 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <Field label={`${divisionDisplayName("branding", form)} Quote`}>
                  <TextInput value={form.quotePrefixBranding} onChange={(e) => set("quotePrefixBranding", e.target.value)} />
                </Field>
                <Field label={`${divisionDisplayName("signage", form)} Quote`}>
                  <TextInput value={form.quotePrefixSignage} onChange={(e) => set("quotePrefixSignage", e.target.value)} />
                </Field>
                <Field label="Job Prefix">
                  <TextInput value={form.jobPrefix} onChange={(e) => set("jobPrefix", e.target.value)} />
                </Field>
                <Field label="Delivery Note">
                  <TextInput value={form.dnPrefix} onChange={(e) => set("dnPrefix", e.target.value)} />
                </Field>
                <Field label="Invoice Prefix">
                  <TextInput value={form.invPrefix} onChange={(e) => set("invPrefix", e.target.value)} />
                </Field>
                <Field label="Receipt Prefix">
                  <TextInput value={form.rctPrefix} onChange={(e) => set("rctPrefix", e.target.value)} />
                </Field>
              </div>

              <div className="mt-6">
                <Field label="Default Terms &amp; Conditions (printed on all quotes; confirm per-job terms before sending)">
                  <TextArea rows={5} value={form.defaultTerms} onChange={(e) => set("defaultTerms", e.target.value)} />
                </Field>
              </div>

              <div className="mt-6">
                <h3 className="font-display text-sm font-bold tracking-wide text-ink">Job Workflow Stages</h3>
                <p className="mt-1 text-xs text-muted">
                  Rename and reorder the standard stages for this company. Existing jobs keep their stage identity and workflow rules; adding or removing stages is not supported.
                </p>
                <div className="mt-3 grid gap-2 sm:max-w-2xl">
                  {companyJobStages.map((stage, index) => (
                    <div key={stage.key} className="flex items-center gap-2 rounded-xl border border-line bg-background/40 p-2">
                      <span className="w-6 shrink-0 text-center text-xs font-bold text-muted">{index + 1}</span>
                      <TextInput
                        aria-label={`Label for ${stage.key} job stage`}
                        maxLength={48}
                        value={stage.label}
                        onChange={(event) => {
                          const updated = [...companyJobStages];
                          updated[index] = { ...stage, label: event.target.value };
                          set("jobStages", updated);
                        }}
                      />
                      <button
                        type="button"
                        aria-label={`Move ${stage.label} up`}
                        disabled={index === 0}
                        onClick={() => moveCompanyJobStage(index, -1)}
                        className="rounded-lg border border-line px-2 py-1.5 text-xs font-semibold text-muted enabled:hover:text-ink disabled:opacity-40"
                      >
                        Up
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${stage.label} down`}
                        disabled={index === companyJobStages.length - 1}
                        onClick={() => moveCompanyJobStage(index, 1)}
                        className="rounded-lg border border-line px-2 py-1.5 text-xs font-semibold text-muted enabled:hover:text-ink disabled:opacity-40"
                      >
                        Down
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {ws.role === "boss" && <div className="mt-6 max-w-sm">
                <Field label={`Admin quotation approval limit (${form.currencyCode})`}>
                  <TextInput
                    type="number"
                    min="0"
                    step="0.01"
                    value={adminApprovalLimit}
                    onChange={(e) => setAdminApprovalLimit(e.target.value)}
                  />
                </Field>
                <p className="mt-1 text-xs text-muted">
                  Admins may approve quotations up to this amount in {form.currencyCode}. Set to 0 for no limit; higher-value approvals remain with the Boss.
                </p>
              </div>}

              <Button className="mt-5" onClick={() => void run("Settings saved", () => {
                const companyPatch = { ...form };
                if (ws.role === "boss") {
                  const limitKes = Number(adminApprovalLimit);
                  const limitCents = Math.round(limitKes * 100);
                  if (!Number.isFinite(limitKes) || limitKes < 0 || !Number.isSafeInteger(limitCents)) {
                    throw new Error(`Enter a valid non-negative approval limit in ${form.currencyCode}.`);
                  }
                  companyPatch.adminApprovalLimitCents = limitCents;
                }
                return saveCompany({ data: companyPatch });
              })}>
                Save Company Settings
              </Button>
          </Panel>
          {ws.role === "boss" ? (
            <Panel title="Website Request Integration">
              <p className="text-sm text-muted">
                Website quotation and customer-portal requests are sent to this TouchDesk workspace through the authenticated intake endpoint.
              </p>
              <p className="mt-2 text-sm text-muted">
                Configure the copied token as <code>TOUCHDESK_PUBLIC_REQUEST_TOKEN</code> in the Touchline website&apos;s server environment. Keep it private; do not use a <code>NEXT_PUBLIC_</code> variable.
              </p>
              <p className="mt-2 break-all font-mono text-xs text-muted">
                https://desk.touchlineltd.co.ke/api/public/request
              </p>
              <Button className="mt-4" onClick={() => void copyPublicRequestToken()}>
                <Copy className="size-4" />
                {requestTokenCopied ? "Token copied" : "Copy intake token"}
              </Button>
              {requestTokenCopied ? (
                <p role="status" className="mt-2 text-xs text-ok">Copy the token into the website&apos;s production environment settings.</p>
              ) : null}
              {requestTokenCopyError ? (
                <p role="alert" className="mt-2 text-xs text-danger">{requestTokenCopyError}</p>
              ) : null}
            </Panel>
          ) : null}
          {ws.role === "boss" ? (
            <Panel title="Company Data Export">
              <p className="text-sm text-muted">
                Download company records and attached files as JSON. Authentication credentials,
                sessions, the public-request token, and public-share link tokens are excluded.
              </p>
              <p className="mt-2 text-xs text-muted">
                The archive contains confidential customer and financial information. Store it only
                in an approved secure location.
              </p>
              {exportError ? (
                <p role="alert" className="mt-3 text-sm text-danger">
                  {exportError}
                </p>
              ) : null}
              <Button className="mt-4" onClick={() => void handleCompanyExport()} disabled={exportingData}>
                <Download className="size-4" />
                {exportingData ? "Preparing export…" : "Download company archive"}
              </Button>
            </Panel>
          ) : null}
        </div>
      )}

      {/* ── 2. Team & Staff Management ───────────────────────────────────── */}
      {canManageTeam && activeTab === "team" && (
        <div className="grid gap-4">
          <Panel title="Team Members">
            <div className="grid gap-2">
              {team?.members.map((m) => (
                <div
                  key={m.userId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card p-3 sm:px-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-full bg-paper font-bold text-xs uppercase text-ink">
                      {(m.name || m.email).slice(0, 2)}
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-ink">{m.name || "Team Member"}</p>
                      <p className="text-xs text-muted">{m.email}</p>
                    </div>
                  </div>
                  <Pill tone={m.role === "boss" ? "gold" : m.role === "admin" ? "ok" : "muted"}>
                    {TEAM_ROLE_LABELS[m.role as keyof typeof TEAM_ROLE_LABELS] ?? m.role}
                  </Pill>
                  {canManageTeam && m.email && m.email.toLowerCase() !== ws.email.toLowerCase() ? (
                    <Button
                      variant="danger"
                      className="min-h-10 px-3 text-xs"
                      onClick={() => setTeamMemberToRemove({ email: m.email, name: m.name || m.email })}
                    >
                      Remove
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>

            {canManageTeam && pendingTeamEmails.length > 0 ? (
              <div className="mt-5 grid gap-2">
                <h4 className="font-display text-sm font-bold text-ink">Allowed, not yet signed in</h4>
                {pendingTeamEmails.map((member) => (
                  <div
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-background/50 p-3 sm:px-4"
                  >
                    <div>
                      <p className="font-semibold text-sm text-ink">{member.email}</p>
                      <p className="text-xs text-muted">
                        {TEAM_ROLE_LABELS[member.role as keyof typeof TEAM_ROLE_LABELS] ?? "Staff"} access
                      </p>
                    </div>
                    <Button
                      variant="danger"
                      className="min-h-10 px-3 text-xs"
                      onClick={() => setTeamMemberToRemove({ email: member.email, name: member.email })}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            ) : null}

            {canManageTeam ? (
              <div className="mt-6 rounded-2xl border border-line bg-background/50 p-4">
                <h4 className="font-display text-sm font-bold text-ink">Custom Roles</h4>
                <p className="mt-0.5 text-xs text-muted">
                  Create a role name and choose exactly what that role can access.
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label="Role name">
                    <TextInput value={roleName} onChange={(event) => setRoleName(event.target.value)} placeholder="e.g. Field Supervisor" />
                  </Field>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {[
                      ["write", "Workspace edits"],
                      ["viewOperations", "Operations access"],
                      ["viewRequests", "Lead / request access"],
                      ["viewCommercialPricing", "Customer prices"],
                      ["viewFinancials", "Financial records"],
                      ["manageFinance", "Manage finance"],
                      ["viewCosts", "View internal costs"],
                      ["editCosts", "Edit costs"],
                      ["editPricing", "Edit pricing"],
                      ["manageCompany", "Company settings"],
                      ["manageWorkspace", "Manage workspace layout"],
                      ["manageTeam", "Manage team"],
                      ["viewAudit", "Activity audit"],
                      ["viewForms", "View operational forms"],
                      ["manageForms", "Create and approve forms"],
                    ].map(([key, label]) => (
                      <label key={key} className="flex items-center gap-2 rounded-lg border border-line px-2 py-1.5 text-xs text-muted">
                        <input
                          type="checkbox"
                          checked={rolePermissions[key] === true}
                          onChange={(event) => setRolePermissions((current) => ({ ...current, [key]: event.target.checked }))}
                          className="accent-gold-deep"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button
                    variant="gold"
                    disabled={!roleName.trim()}
                    onClick={() => void run("Custom role saved", () =>
                      saveCompanyRole({
                        data: { name: roleName.trim(), permissions: rolePermissions },
                      }).then((roles) => {
                        setCustomRoles(roles);
                        setRoleName("");
                      }),
                    )}
                  >
                    Save Role
                  </Button>
                  {customRoles.filter((item) => !item.isSystem).map((item) => (
                    <div key={item.id} className="flex items-center gap-1 rounded-lg border border-line px-2 py-1">
                      <span className="text-xs font-semibold text-ink">{item.name}</span>
                      <button
                        type="button"
                        className="text-xs text-danger"
                        title={`Delete ${item.name}`}
                        onClick={() => void run("Custom role deleted", () =>
                          deleteCompanyRole({ data: item.id }).then(setCustomRoles),
                        )}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {canManageTeam ? (
              <div className="mt-6 rounded-2xl border border-line bg-background/50 p-4">
                <h4 className="font-display text-sm font-bold text-ink">Add Staff Member</h4>
                <p className="mt-0.5 text-xs text-muted">
                  Add the work email before staff sign in. The selected role is applied when they join.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <TextInput
                    type="email"
                    className="max-w-xs"
                    placeholder="colleague@touchlineltd.co.ke"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <Select value={role} onChange={(e) => setRole(e.target.value)}>
                    <option value="admin">Admin (Operations, finance &amp; view costs)</option>
                    <option value="sales">Sales (Clients, requests, quotations &amp; rate cards)</option>
                    <option value="operations">Operations (Jobs, workshop, delivery &amp; readiness)</option>
                    <option value="finance">Finance (Invoices, payments &amp; reports)</option>
                    <option value="viewer">Viewer (Read-only, no prices or financial amounts)</option>
                    {customRoles.filter((item) => item.active).map((item) => (
                      <option key={item.id} value={item.slug}>{item.name} (Custom)</option>
                    ))}
                  </Select>
                  <Button
                    onClick={() =>
                      void run("Person added", () =>
                        addTeammate({ data: { email, role } }).then((next) => {
                          setTeam(next);
                          setEmail("");
                        })
                      )
                    }
                  >
                    Add to Team
                  </Button>
                </div>
              </div>
            ) : null}
          </Panel>
          <ConfirmDeleteDialog
            isOpen={Boolean(teamMemberToRemove)}
            title="Remove staff access?"
            message={`${teamMemberToRemove?.name ?? "This account"} will lose company access and all active sessions will be revoked. A team manager must add their email again before they can return.`}
            confirmWord="REMOVE"
            loading={removingTeamMember}
            onCancel={() => {
              if (!removingTeamMember) setTeamMemberToRemove(null);
            }}
            onConfirm={async () => {
              if (!teamMemberToRemove) return;
              setRemovingTeamMember(true);
              try {
                const next = await run("Staff access removed", () =>
                  removeTeammate({ data: { email: teamMemberToRemove.email } }),
                );
                if (next) {
                  setTeam(next);
                  setTeamMemberToRemove(null);
                }
              } finally {
                setRemovingTeamMember(false);
              }
            }}
          />
        </div>
      )}

      {/* ── 3. Categorized Activity Log ──────────────────────────────────── */}
      {activeTab === "audit" && canViewAudit && (
        <div className="grid gap-4">
          <Panel title="Audit Trail &amp; Activity Log">
            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 pb-2">
              <span className="text-xs font-semibold text-muted mr-1">Filter:</span>
              {(
                [
                  ["all", "All"],
                  ["login", "Logins"],
                  ["quotation", "Quotations"],
                  ["job", "Jobs"],
                  ["invoice", "Invoices"],
                  ["payment", "Payments & Receipts"],
                  ["delivery", "Deliveries"],
                  ["client", "Clients"],
                ] as const
              ).map(([cat, label]) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAuditCategory(cat)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                    auditCategory === cat ? "bg-action text-on-action" : "border border-line bg-card text-muted hover:text-ink"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Live Search Input */}
            <div className="relative mt-2">
              <TextInput
                placeholder="Search activity by quote no, invoice no, user or detail…"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
              />
            </div>

            {/* Activity Stream */}
            <div className="mt-4 grid gap-2">
              {filteredAudit.length === 0 ? (
                <Empty text="No activity found matching the selected filter." />
              ) : (
                filteredAudit.map((row, i) => {
                  let linkHref = "";
                  if (row.entity === "quotation" && row.entityId) linkHref = `/quotes/${row.entityId}`;
                  if (row.entity === "job" && row.entityId) linkHref = `/jobs/${row.entityId}`;
                  if (row.entity === "invoice" && row.entityId) linkHref = `/invoices/${row.entityId}`;
                  if (row.entity === "delivery" && row.entityId) linkHref = `/deliveries/${row.entityId}`;
                  if (row.entity === "receipt" && row.entityId) linkHref = `/payments/${row.entityId}`;
                  if (row.entity === "client" && row.entityId) linkHref = `/clients/${row.entityId}`;

                  return (
                    <div
                      key={`${row.at}-${i}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-xs sm:text-sm hover:bg-paper/40 transition"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-paper">
                          {auditIcon(row.entity, row.action)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-ink">{row.userName || "Staff"}</span>
                            <span className="rounded-md bg-paper px-2 py-0.5 text-[11px] font-medium text-muted uppercase">
                              {row.action} {row.entity}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-muted">
                            {row.detail || row.entityId || "Action completed"}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 ml-auto sm:ml-0">
                        {linkHref ? (
                          <Link
                            to={linkHref}
                            className="text-xs font-semibold text-action hover:underline"
                          >
                            Open &rarr;
                          </Link>
                        ) : null}
                        <span className="text-[11px] text-muted whitespace-nowrap">
                          {formatAuditTime(row.at)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Panel>
        </div>
      )}

      {/* ── 4. Security & Passkeys ───────────────────────────────────────── */}
      {activeTab === "security" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Panel title="Passkey &amp; Biometrics">
            <p className="text-xs text-muted sm:text-sm">
              Register this device's fingerprint or Face ID to sign in instantly with one tap without entering passwords.
            </p>
            {passkeyMsg ? (
              <p
                className={`mt-3 text-xs font-semibold ${
                  passkeyMsg.startsWith("✓") ? "text-emerald-600 dark:text-emerald-400" : "text-danger"
                }`}
              >
                {passkeyMsg}
              </p>
            ) : null}
            <div className="mt-4">
              <Button onClick={() => void handleRegisterPasskey()} disabled={passkeyLoading}>
                {passkeyLoading ? "Prompting device…" : "Register Fingerprint / Face ID"}
              </Button>
            </div>
          </Panel>

          <Panel title="Active Session">
            <div className="grid gap-2 text-xs sm:text-sm">
              <p>
                <span className="text-muted">Signed in as: </span>
                <strong className="text-ink">{ws.userName || ws.email}</strong>
              </p>
              <p>
                <span className="text-muted">Role: </span>
                <Pill tone={ws.role === "boss" ? "gold" : "ok"}>{ws.role.toUpperCase()}</Pill>
              </p>
              <p>
                <span className="text-muted">Session Timeout: </span>
                <span className="text-ink">{form.sessionIdleMinutes} minutes of inactivity</span>
              </p>
            </div>
          </Panel>
        </div>
      )}

      {activeTab === "notifications" && (
        <NotificationSettings scope={{ email: ws.email, companyId: ws.activeCompanyId }} />
      )}
    </div>
  );
}

export function GuidePage() {
  const { ws } = useWs();
  return <OperationsGuide workspace={ws} />;
}

export function PublicDoc({ token }: { token: string }) {
  const [doc, setDoc] = useState<Awaited<ReturnType<typeof loadPublic>> | null>(null);
  const [error, setError] = useState("");
  const [signerName, setSignerName] = useState("");
  const [signerTitle, setSignerTitle] = useState("");
  const [signatureData, setSignatureData] = useState("");
  const [stampData, setStampData] = useState("");
  const [goodsCondition, setGoodsCondition] = useState("");
  const [signing, setSigning] = useState(false);

  // Online Quote Acceptance State
  const [quoteSignerName, setQuoteSignerName] = useState("");
  const [quoteLpo, setQuoteLpo] = useState("");
  const [quoteNotes, setQuoteNotes] = useState("");
  const [acceptingQuote, setAcceptingQuote] = useState(false);
  const [quoteSignature, setQuoteSignature] = useState("");
  const [quoteStamp, setQuoteStamp] = useState("");

  // Job Card Public Sign State
  const [jobCardComments, setJobCardComments] = useState("");
  const [jobCardSignerName, setJobCardSignerName] = useState("");
  const [jobCardSignerTitle, setJobCardSignerTitle] = useState("");
  const [jobCardSignature, setJobCardSignature] = useState("");
  const [jobCardStamp, setJobCardStamp] = useState("");
  const [signingJobCard, setSigningJobCard] = useState(false);
  const [rateCardSignerName, setRateCardSignerName] = useState("");
  const [rateCardSignerTitle, setRateCardSignerTitle] = useState("");
  const [rateCardSignature, setRateCardSignature] = useState("");
  const [rateCardStamp, setRateCardStamp] = useState("");
  const [acceptingRateCard, setAcceptingRateCard] = useState(false);

  useEffect(() => {
    loadPublic({ data: token }).then(setDoc).catch((err: unknown) => setError(err instanceof Error ? err.message : "Link not valid"));
  }, [token]);

  if (error) {
    return (
      <PublicDocError
        message={error}
        onRetry={() => {
          setError("");
          setDoc(null);
          loadPublic({ data: token })
            .then(setDoc)
            .catch((err: unknown) =>
              setError(err instanceof Error ? err.message : "Link not valid"),
            );
        }}
      />
    );
  }
  if (!doc) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-paper px-6 text-center">
        <div className="flex size-12 items-center justify-center rounded-2xl border border-gold/40 bg-gold/10 text-gold shadow-inner animate-pulse">
          <FileText className="size-6" />
        </div>
        <h2 className="mt-4 font-display text-lg font-bold text-ink">Touchline Document Service</h2>
        <p className="mt-1 text-xs text-muted">Opening document securely…</p>
      </main>
    );
  }

  const handleClientSign = async () => {
    if (!signerName.trim()) {
      alert("Please enter your name (Received by).");
      return;
    }
    if (!signatureData) {
      alert("Please draw your signature inside the box.");
      return;
    }
    setSigning(true);
    try {
      const updated = await publicSignDelivery({
        data: {
          shareToken: token,
          signedName: signerName.trim(),
          signatureData,
          receiverTitle: signerTitle.trim() || undefined,
          stampData: stampData || undefined,
          goodsCondition: goodsCondition.trim() || undefined,
        },
      });
      setDoc(updated);
      import("sonner").then(({ toast }) => toast.success("Delivery Note signed & confirmed!"));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to record signature");
    } finally {
      setSigning(false);
    }
  };

  const handleQuoteAccept = async () => {
    if (!quoteSignerName.trim()) {
      alert("Please enter your full name to accept this quotation.");
      return;
    }
    if (!quoteSignature) {
      alert("Please sign on screen before accepting this quotation.");
      return;
    }
    setAcceptingQuote(true);
    try {
      const updated = await publicAcceptQuote({
        data: {
          shareToken: token,
          acceptedName: quoteSignerName.trim(),
          lpoNumber: quoteLpo.trim() || undefined,
          notes: quoteNotes.trim() || undefined,
          signatureData: quoteSignature,
          stampData: quoteStamp || undefined,
        },
      });
      setDoc(updated);
      import("sonner").then(({ toast }) => toast.success("Quotation accepted & recorded!"));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to record quotation acceptance");
    } finally {
      setAcceptingQuote(false);
    }
  };

  const handleRateCardAccept = async () => {
    if (!rateCardSignerName.trim()) {
      alert("Please enter your full name to accept this rate agreement.");
      return;
    }
    if (!rateCardSignature) {
      alert("Please sign on screen before accepting this rate agreement.");
      return;
    }
    setAcceptingRateCard(true);
    try {
      const updated = await publicAcceptRateCard({
        data: {
          shareToken: token,
          acceptedName: rateCardSignerName.trim(),
          designation: rateCardSignerTitle.trim() || undefined,
          signatureData: rateCardSignature,
          stampData: rateCardStamp || undefined,
        },
      });
      setDoc(updated);
      import("sonner").then(({ toast }) => toast.success("Rate agreement accepted & recorded!"));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to record rate agreement acceptance");
    } finally {
      setAcceptingRateCard(false);
    }
  };

  const handleJobCardSign = async () => {
    if (!jobCardSignerName.trim()) {
      alert("Please enter your name.");
      return;
    }
    if (!jobCardSignature) {
      alert("Please draw your signature inside the box.");
      return;
    }
    setSigningJobCard(true);
    try {
      const updated = await publicSignJobCard({
        data: {
          shareToken: token,
          clientName: jobCardSignerName.trim(),
          designation: jobCardSignerTitle.trim() || undefined,
          comments: jobCardComments.trim() || undefined,
          signatureData: jobCardSignature,
          stampData: jobCardStamp || undefined,
        },
      });
      setDoc(updated);
      import("sonner").then(({ toast }) => toast.success("Job Card approved and signed!"));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to sign job card");
    } finally {
      setSigningJobCard(false);
    }
  };

  const docTitle =
    doc.kind === "ratecard" && (doc as any).rateCard
      ? `${["client", "client_contract"].includes((doc as any).rateCard.kind) ? "Framework Agreement" : "Master Tariff Card"} ${(doc as any).rateCard.code || ""}`
      : doc.kind === "jobcard" && (doc as any).jobCard
        ? `Job Card ${(doc as any).jobCard.number || ""}`
        : doc.kind === "delivery" && doc.delivery
          ? `Delivery Note ${doc.delivery.number || ""}`
          : doc.kind === "quote" && doc.quote
            ? `Quotation ${doc.quote.number || ""}`
            : doc.kind === "invoice" && doc.invoice
              ? `Invoice ${doc.invoice.number || ""}`
              : doc.kind === "receipt" && doc.receipt
                ? `Receipt ${doc.receipt.number || ""}`
                : "Touchline Document";

  const docNumber =
    (doc as any).rateCard?.code ||
    (doc as any).jobCard?.number ||
    doc.delivery?.number ||
    doc.quote?.number ||
    doc.invoice?.number ||
    doc.receipt?.number ||
    "";
  const clientName =
    (doc as any).rateCard?.clientName ||
    (doc as any).jobCard?.clientTitle ||
    (doc as any).jobCard?.clientName ||
    doc.delivery?.clientName ||
    doc.quote?.clientName ||
    doc.invoice?.clientName ||
    doc.receipt?.clientName ||
    "";
  const isJobCardSigned = doc.kind === "jobcard" && (doc as any).jobCard?.status === "signed";
  const isDeliverySigned = doc.kind === "delivery" && doc.delivery?.status === "signed";
  const isQuoteAccepted = doc.kind === "quote" && doc.quote?.status === "accepted";
  const publicRateCard = doc.kind === "ratecard" ? (doc as any).rateCard : undefined;
  const isRateCardAccepted = Boolean(publicRateCard?.acceptedAt);

  const currentHref = typeof window !== "undefined" ? window.location.href : "";

  return (
    <main className="min-h-screen bg-paper px-3 py-4 sm:py-6 pb-20">
      {/* ── High-Clarity Document Actions Bar ── */}
      <div className="mx-auto mb-4 max-w-4xl">
        <DocumentActionsBar
          title={docTitle}
          docKind={doc.kind as any}
          docNumber={docNumber}
          clientName={clientName}
          companyPhones={doc.company.phones}
          isSigned={isDeliverySigned || isQuoteAccepted || isJobCardSigned || isRateCardAccepted}
          signerName={publicRateCard?.acceptedBy || (doc as any).jobCard?.clientName || doc.delivery?.signedName || doc.quote?.acceptedBy}
          signedAt={publicRateCard?.acceptedAt || (doc as any).jobCard?.clientSignedAt || doc.delivery?.signedAt || doc.quote?.acceptedAt}
          onDownloadDocx={
            doc.kind === "quote" && doc.quote
              ? () => void downloadQuotationDocx(doc.quote!, doc.company, doc.quote!.clientName || clientName || "Client")
              : undefined
          }
        />
      </div>

      {doc.kind === "quote" && doc.quote ? (
        <div className="mx-auto max-w-4xl grid gap-5">
          <QuotePaper company={doc.company} quote={doc.quote} words={doc.words ?? ""} clientName={doc.quote.clientName || ""} />

          {/* Quotation Online Acceptance Panel */}
          {!isQuoteAccepted ? (
            <div className="no-print rounded-2xl border-2 border-action/40 bg-card p-5 shadow-lg">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xl">🤝</span>
                <div>
                  <h3 className="font-display text-lg font-black text-ink">Accept &amp; Approve Quotation</h3>
                  <p className="text-xs text-muted">
                    Ready to proceed? Enter your name, sign, and optionally add an LPO number and company stamp to accept this quotation.
                  </p>
                </div>
              </div>

              <div className="grid gap-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Your Full Name (Authorized Officer) *">
                    <TextInput
                      value={quoteSignerName}
                      onChange={(e) => setQuoteSignerName(e.target.value)}
                      placeholder="e.g. Brian Karuri"
                    />
                  </Field>
                  <Field label="LPO / Order Reference (optional)">
                    <TextInput
                      value={quoteLpo}
                      onChange={(e) => setQuoteLpo(e.target.value)}
                      placeholder="e.g. LPO-2026-998"
                    />
                  </Field>
                </div>

                <Field label="Acceptance Notes / Special Instructions (optional)">
                  <TextInput
                    value={quoteNotes}
                    onChange={(e) => setQuoteNotes(e.target.value)}
                    placeholder="e.g. Approved as discussed with deposit on Monday"
                  />
                </Field>

                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">
                    Your Signature — sign with finger or stylus *
                  </label>
                  <SignatureCanvas value={quoteSignature} onChange={setQuoteSignature} />
                </div>

                <StampUploadField
                  value={quoteStamp}
                  onChange={setQuoteStamp}
                  label="Company Stamp or Seal (optional)"
                  hint="Upload your company stamp or seal, or take a photo. It will be added to the signed quotation."
                />

                <div className="pt-2">
                  <Button
                    variant="gold"
                    onClick={() => void handleQuoteAccept()}
                    disabled={acceptingQuote || !quoteSignerName.trim() || !quoteSignature}
                    className="w-full text-base py-3 shadow-md"
                  >
                    {acceptingQuote ? "Recording Acceptance…" : "✓ Accept & Confirm Quotation"}
                  </Button>
                  <p className="mt-2 text-center text-[11px] text-muted">
                    This confirms approval of the quotation terms and pricing. Touchline team will receive instant confirmation.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="no-print rounded-2xl border-2 border-emerald-500/40 bg-emerald-50/90 dark:bg-emerald-950/30 p-5 text-center shadow-lg space-y-3">
              <div className="inline-flex items-center justify-center size-12 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-2xl mx-auto shadow-inner">
                ✓
              </div>
              <div>
                <h3 className="font-display text-lg font-black text-emerald-800 dark:text-emerald-300">
                  Quotation Officially Accepted &amp; Confirmed
                </h3>
                <p className="text-xs text-muted mt-1">
                  Touchline has recorded your acceptance. You can download a copy or send confirmation directly via WhatsApp.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 justify-center max-w-md mx-auto pt-1">
                <Button
                  variant="gold"
                  onClick={() => triggerSavePdf()}
                  className="flex-1 py-2.5 text-xs font-black shadow-xs flex items-center justify-center gap-1.5"
                >
                  <Download className="size-3.5 stroke-[2.5]" />
                  <span>Save PDF to Phone</span>
                </Button>

                <a
                  href={touchlineWhatsAppUrl({
                    phone: doc.company.phones,
                    text: `*Touchline Document Service — Quotation Accepted*\n📄 *Document:* Quotation ${doc.quote.number}\n🏢 *Client:* ${doc.quote.clientName || "Client"}\n👤 *Status:* Officially Accepted\n🔗 *View Quotation:* ${currentHref}`,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition-all"
                >
                  <span>💬 Send to Touchline Desk</span>
                </a>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {doc.kind === "invoice" && doc.invoice ? (
        <InvoicePaper company={doc.company} invoice={doc.invoice} words={doc.words ?? ""} receipts={(doc as { receipts?: { id: string; number: string; amountCents: number; status: string; method: string; reference: string; paidOn: string }[] }).receipts} />
      ) : null}

      {doc.kind === "delivery" && doc.delivery ? (
        <div className="mx-auto max-w-4xl grid gap-5">
          <DeliveryPaper company={doc.company} note={doc.delivery} />

          {/* Interactive E-Signing Box on Public Link */}
          {doc.delivery.status !== "signed" ? (
            <div className="no-print rounded-2xl border-2 border-action/40 bg-card p-5 shadow-lg">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xl">✍️</span>
                <div>
                  <h3 className="font-display text-lg font-black text-ink">Confirm &amp; Sign Delivery Handover</h3>
                  <p className="text-xs text-muted">
                    Please inspect your delivered items above. Enter your name and sign on screen to certify receipt.
                  </p>
                </div>
              </div>

              <div className="grid gap-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Full Name of Receiver *">
                    <TextInput
                      value={signerName}
                      onChange={(e) => setSignerName(e.target.value)}
                      placeholder="e.g. Grace Wanjiku"
                      autoFocus
                    />
                  </Field>
                  <Field label="Designation / Title">
                    <TextInput
                      value={signerTitle}
                      onChange={(e) => setSignerTitle(e.target.value)}
                      placeholder="e.g. Procurement Officer"
                    />
                  </Field>
                </div>

                <Field label="Goods Condition Notes (optional)">
                  <TextInput
                    value={goodsCondition}
                    onChange={(e) => setGoodsCondition(e.target.value)}
                    placeholder="e.g. All items received in good condition / Item 2 had minor packaging damage"
                  />
                </Field>

                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">
                    Your Signature — sign with finger or stylus *
                  </label>
                  <SignatureCanvas
                    value={signatureData}
                    onChange={setSignatureData}
                  />
                </div>

                <StampUploadField
                  value={stampData}
                  onChange={setStampData}
                  label="Company Stamp or Seal (optional)"
                  hint="Upload your company rubber stamp, seal, or logo from your device files, or snap a live photo. It will automatically fit onto the delivery note."
                />

                <div className="pt-2">
                  <Button
                    variant="gold"
                    onClick={() => void handleClientSign()}
                    disabled={signing || !signerName.trim() || !signatureData}
                    className="w-full text-base py-3 shadow-md"
                  >
                    {signing ? "Saving…" : "✓ Confirm & Accept Delivery"}
                  </Button>
                  <p className="mt-2 text-center text-[11px] text-muted">
                    By confirming you certify the goods listed were received. A signed copy will be recorded and available to both parties.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* ── Post-Signing Confirmation Card with Instant WhatsApp Return & Save PDF ── */
            <div className="no-print rounded-2xl border-2 border-emerald-500/50 bg-emerald-50/90 dark:bg-emerald-950/40 p-5 shadow-lg text-center space-y-4">
              <div className="inline-flex items-center justify-center size-14 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-3xl mx-auto shadow-inner">
                ✓
              </div>
              <div>
                <h3 className="font-display text-xl font-black text-ink">
                  Delivery Handover Officially Signed &amp; Confirmed!
                </h3>
                <p className="text-xs text-muted mt-1">
                  Received by <strong className="text-ink">{doc.delivery.signedName}</strong>
                  {doc.delivery.receiverTitle ? ` (${doc.delivery.receiverTitle})` : ""} on{" "}
                  <span className="font-mono font-semibold text-ink">
                    {doc.delivery.signedAt ? new Date(doc.delivery.signedAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" }) : ""}
                  </span>
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 justify-center max-w-lg mx-auto">
                <Button
                  variant="gold"
                  onClick={() => triggerSavePdf()}
                  className="flex-1 py-3 text-sm font-bold flex items-center justify-center gap-2 shadow-md"
                >
                  <Download className="size-4" />
                  <span>Save PDF to Phone</span>
                </Button>

                <a
                  href={touchlineWhatsAppUrl({
                    phone: doc.company.phones,
                    text: `*Touchline Document Service — Delivery Handover Confirmed*\n📄 *Document:* Delivery Note ${doc.delivery.number}\n🏢 *Client:* ${doc.delivery.clientName || "Client"}\n👤 *Received by:* ${doc.delivery.signedName}${doc.delivery.receiverTitle ? ` (${doc.delivery.receiverTitle})` : ""}\n🕒 *Date & Time:* ${doc.delivery.signedAt ? new Date(doc.delivery.signedAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" }) : ""}\n${doc.delivery.goodsCondition ? `📝 *Condition:* ${doc.delivery.goodsCondition}\n` : ""}✅ *Status:* Officially Signed & Acknowledged\n🔗 *View Signed Document:* ${currentHref}`,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700 shadow-md transition-all"
                >
                  <span>💬 Send to Touchline Desk</span>
                </a>
              </div>

              <div className="pt-2 border-t border-emerald-500/20 flex justify-center gap-4 text-xs">
                <button
                  type="button"
                  onClick={() => triggerSavePdf()}
                  className="text-muted hover:text-ink font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  <span>Direct Print / PDF</span>
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {doc.kind === "jobcard" && (doc as any).jobCard ? (
        <div className="mx-auto max-w-4xl grid gap-5">
          <JobCardPaper company={doc.company} jobCard={(doc as any).jobCard} />

          {/* Interactive E-Signing Box on Public Link */}
          {(doc as any).jobCard.status !== "signed" ? (
            <div className="no-print rounded-2xl border-2 border-action/40 bg-card p-5 shadow-lg">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xl">✍️</span>
                <div>
                  <h3 className="font-display text-lg font-black text-ink">Approve &amp; Sign Job Card</h3>
                  <p className="text-xs text-muted">
                    Please inspect your work details and specifications above. Enter your name, optional inspection comments, and sign on screen to approve the work.
                  </p>
                </div>
              </div>

              <div className="grid gap-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Your Full Name (Client Officer) *">
                    <TextInput
                      value={jobCardSignerName}
                      onChange={(e) => setJobCardSignerName(e.target.value)}
                      placeholder="e.g. Samuel Mwangi"
                      autoFocus
                    />
                  </Field>
                  <Field label="Designation / Role">
                    <TextInput
                      value={jobCardSignerTitle}
                      onChange={(e) => setJobCardSignerTitle(e.target.value)}
                      placeholder="e.g. Facilities Manager / Store Lead"
                    />
                  </Field>
                </div>

                <Field label="Inspection Comments / Acceptance Remarks (optional)">
                  <TextInput
                    value={jobCardComments}
                    onChange={(e) => setJobCardComments(e.target.value)}
                    placeholder="e.g. Work inspected on site and completed to satisfaction"
                  />
                </Field>

                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">
                    Your Signature — sign with finger or stylus *
                  </label>
                  <SignatureCanvas
                    value={jobCardSignature}
                    onChange={setJobCardSignature}
                  />
                </div>

                <StampUploadField
                  value={jobCardStamp}
                  onChange={setJobCardStamp}
                  label="Company Stamp or Seal (optional)"
                  hint="Upload your company rubber stamp, seal, or logo from your device files, or snap a live photo. It will automatically fit onto the job card."
                />

                <div className="pt-2">
                  <Button
                    variant="gold"
                    onClick={() => void handleJobCardSign()}
                    disabled={signingJobCard || !jobCardSignerName.trim() || !jobCardSignature}
                    className="w-full text-base py-3 shadow-md"
                  >
                    {signingJobCard ? "Recording Approval…" : "✓ Approve & Sign Job Card"}
                  </Button>
                  <p className="mt-2 text-center text-[11px] text-muted">
                    This certifies acceptance of the fabrication and installation work. Touchline receives immediate digital confirmation.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* ── Post-Signing Confirmation Card with Instant WhatsApp Return & Save PDF ── */
            <div className="no-print rounded-2xl border-2 border-emerald-500/50 bg-emerald-50/90 dark:bg-emerald-950/40 p-5 shadow-lg text-center space-y-4">
              <div className="inline-flex items-center justify-center size-14 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-3xl mx-auto shadow-inner">
                ✓
              </div>
              <div>
                <h3 className="font-display text-xl font-black text-ink">
                  Job Card Officially Approved &amp; Signed!
                </h3>
                <p className="text-xs text-muted mt-1">
                  Approved by <strong className="text-ink">{(doc as any).jobCard.clientName}</strong>
                  {(doc as any).jobCard.clientDesignation ? ` (${(doc as any).jobCard.clientDesignation})` : ""} on{" "}
                  <span className="font-mono font-semibold text-ink">
                    {(doc as any).jobCard.clientSignedAt ? new Date((doc as any).jobCard.clientSignedAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" }) : ""}
                  </span>
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 justify-center max-w-lg mx-auto">
                <Button
                  variant="gold"
                  onClick={() => triggerSavePdf()}
                  className="flex-1 py-3 text-xs font-black shadow-xs flex items-center justify-center gap-1.5"
                >
                  <Download className="size-3.5 stroke-[2.5]" />
                  <span>Save PDF to Phone</span>
                </Button>

                <a
                  href={touchlineWhatsAppUrl({
                    phone: doc.company.phones,
                    text: `*Touchline Document Service — Job Card Signed & Approved*\n📄 *Job Card:* ${(doc as any).jobCard.number}\n🏢 *Client:* ${(doc as any).jobCard.clientTitle || (doc as any).jobCard.clientName || "Client"}\n👤 *Approved by:* ${(doc as any).jobCard.clientName}\n✅ *Status:* Officially Signed & Acknowledged\n🔗 *View Approved Job Card:* ${currentHref}`,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-3 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition-all"
                >
                  <span>💬 Send to Touchline Desk</span>
                </a>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {doc.kind === "ratecard" && (doc as any).rateCard ? (
        <div className="mx-auto max-w-4xl grid gap-5">
          <RateCardPaper company={doc.company} card={(doc as any).rateCard} showInternalCosts={false} />
          {["client", "client_contract"].includes(publicRateCard.kind) && !isRateCardAccepted && publicRateCard.status === "active" ? (
            <div className="no-print rounded-2xl border-2 border-action/40 bg-card p-5 shadow-lg">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xl">🤝</span>
                <div>
                  <h3 className="font-display text-lg font-black text-ink">Accept Client Rate Agreement</h3>
                  <p className="text-xs text-muted">
                    Confirm the framework rates and terms by entering your name and signing below. A company stamp is optional.
                  </p>
                </div>
              </div>
              <div className="grid gap-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Your Full Name (Authorized Officer) *">
                    <TextInput
                      value={rateCardSignerName}
                      onChange={(event) => setRateCardSignerName(event.target.value)}
                      placeholder="e.g. Grace Wanjiku"
                    />
                  </Field>
                  <Field label="Designation / Title">
                    <TextInput
                      value={rateCardSignerTitle}
                      onChange={(event) => setRateCardSignerTitle(event.target.value)}
                      placeholder="e.g. Procurement Officer"
                    />
                  </Field>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">
                    Your Signature — sign with finger or stylus *
                  </label>
                  <SignatureCanvas value={rateCardSignature} onChange={setRateCardSignature} />
                </div>
                <StampUploadField
                  value={rateCardStamp}
                  onChange={setRateCardStamp}
                  label="Company Stamp or Seal (optional)"
                  hint="Upload your company stamp or seal, or take a photo. It will be added to the signed rate agreement."
                />
                <Button
                  variant="gold"
                  onClick={() => void handleRateCardAccept()}
                  disabled={acceptingRateCard || !rateCardSignerName.trim() || !rateCardSignature}
                  className="w-full text-base py-3 shadow-md"
                >
                  {acceptingRateCard ? "Recording Acceptance…" : "✓ Accept & Sign Rate Agreement"}
                </Button>
              </div>
            </div>
          ) : isRateCardAccepted ? (
            <div className="no-print rounded-2xl border-2 border-emerald-500/40 bg-emerald-50/90 p-5 text-center shadow-lg">
              <h3 className="font-display text-lg font-black text-emerald-800 dark:text-emerald-300">
                Rate Agreement Accepted &amp; Signed
              </h3>
              <p className="mt-1 text-xs text-muted">
                Accepted by {publicRateCard.acceptedBy}
                {publicRateCard.acceptedDesignation ? ` (${publicRateCard.acceptedDesignation})` : ""}.
              </p>
              <Button variant="gold" onClick={() => triggerSavePdf()} className="mt-3">
                <Download className="size-3.5" /> Save Signed Copy
              </Button>
            </div>
          ) : null}
          <PublicRateCardEstimator card={(doc as any).rateCard} company={doc.company} currentHref={currentHref} />
        </div>
      ) : null}

      {doc.kind === "receipt" && doc.receipt ? (
        <ReceiptPaper company={doc.company} number={doc.receipt.number} clientName={doc.receipt.clientName} amountCents={doc.receipt.amountCents} words={doc.receipt.words} method={doc.receipt.method} reference={doc.receipt.reference} paidOn={doc.receipt.paidOn} invoiceNumber={doc.receipt.invoiceNumber} status={doc.receipt.status} />
      ) : null}
      {doc.kind === "statement" ? (
        <StatementPaper
          company={doc.company}
          clientName={doc.clientName ?? ""}
          invoices={(doc as { invoices: Invoice[] }).invoices}
          ledger={(doc as { ledger?: StatementLedgerEntry[] }).ledger}
          summary={(doc as { summary?: StatementSummary }).summary}
        />
      ) : null}

      {["quote", "invoice", "delivery", "receipt", "statement", "jobcard", "ratecard"].includes(doc.kind) ? (
        <section className="no-print mx-auto mt-8 max-w-4xl rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="font-display text-base font-bold text-ink">Keep your Touchline records in one place</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Create a free account using the email address linked to your Touchline client record to keep shared documents and updates together. This public document link continues to work without an account.
          </p>
          <a
            href="https://touchlineltd.co.ke/account/register?division=hub"
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-gold px-5 py-2.5 text-sm font-bold text-ink transition-colors hover:bg-gold/90"
          >
            Create a free account
          </a>
        </section>
      ) : null}

    </main>
  );
}

export function StatementButton({ clientId }: { clientId: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [data, setData] = useState<Awaited<ReturnType<typeof clientStatement>> | null>(null);
  const [loading, setLoading] = useState(false);
  const [shareLink, setShareLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [range, setRange] = useState<"all" | "year" | "90d" | "30d">("all");
  const { ws } = useWs();
  const canManageFinance = hasPermission(ws?.effectivePermissions ?? ws?.role, "manageFinance");

  const handleOpen = async () => {
    setIsOpen(true);
    setLoading(true);
    setShareLink("");
    try {
      const stmt = await clientStatement({ data: clientId });
      setData(stmt);
      if (canManageFinance) {
        const link = await createShareLink({ data: { kind: "statement", docId: clientId } });
        setShareLink(link.path);
      } else {
        setShareLink("");
      }
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to load statement");
    } finally {
      setLoading(false);
    }
  };

  const fullShareUrl = typeof window !== "undefined" && shareLink ? `${window.location.origin}${shareLink}` : "";

  const filteredLedger = useMemo(() => {
    if (!data?.ledger) return [];
    if (range === "all") return data.ledger;
    const now = new Date();
    const cutoff = new Date();
    if (range === "year") cutoff.setMonth(0, 1);
    else if (range === "90d") cutoff.setDate(now.getDate() - 90);
    else if (range === "30d") cutoff.setDate(now.getDate() - 30);
    const cutoffStr = cutoff.toISOString().slice(0, 10);
    return data.ledger.filter((l) => l.date >= cutoffStr);
  }, [data, range]);

  const clientPhone = data?.client?.contacts?.[0]?.phone || "";
  const waCleanPhone = clientPhone.replace(/[^0-9]/g, "");
  const waPhone = waCleanPhone.startsWith("0") ? `254${waCleanPhone.slice(1)}` : waCleanPhone;
  const waMsg = encodeURIComponent(
    `Hello ${data?.client?.name || ""},\n\nPlease find your Touchline Statement of Account via this link:\n${fullShareUrl}\n\nThank you for choosing Touchline.`
  );
  const waUrl = waPhone ? `https://wa.me/${waPhone}?text=${waMsg}` : `https://wa.me/?text=${waMsg}`;

  const copyUrl = () => {
    if (fullShareUrl) {
      navigator.clipboard.writeText(fullShareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <>
      <Button variant="ghost" onClick={() => void handleOpen()}>
        📄 Statement
      </Button>

      <BottomSheet
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={`Statement of Account — ${data?.client?.name || "Client"}`}
      >
        <div className="grid gap-4 max-h-[80vh] overflow-y-auto pr-1">
          {loading || !data || !ws ? (
            <div className="py-8 text-center text-muted">Loading statement…</div>
          ) : (
            <div className="grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <div className="flex gap-1.5 flex-wrap">
                  {[
                    { key: "all", label: "All Time" },
                    { key: "year", label: "This Year" },
                    { key: "90d", label: "Last 90 Days" },
                    { key: "30d", label: "Last 30 Days" },
                  ].map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setRange(f.key as never)}
                      className={[
                        "rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all",
                        range === f.key
                          ? "border-action/60 bg-action/10 text-action"
                          : "border-line bg-background/50 text-muted hover:text-ink",
                      ].join(" ")}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex gap-2 items-center">
                  <PrintButton variant="ghost" label="Print / PDF" />
                  {canManageFinance && (
                    <>
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400 transition-all"
                      >
                        💬 WhatsApp
                      </a>
                      <Button variant="ghost" onClick={copyUrl}>
                        {copied ? "✓ Copied" : "🔗 Copy Link"}
                      </Button>
                      {data.client?.id ? (
                        <SendDialog
                          kind="statement"
                          entity="statement"
                          docId={data.client.id}
                          title={`Statement of Account - ${data.client.name}`}
                          clientId={data.client.id}
                        />
                      ) : null}
                    </>
                  )}
                </div>
              </div>

              <StatementPaper
                company={ws.company}
                clientName={data.client.name}
                invoices={data.invoicesFull || []}
                ledger={filteredLedger}
                summary={data.summary}
              />
            </div>
          )}
        </div>
      </BottomSheet>
    </>
  );
}

// ---------------------------------------------------------------------------
// Rate Cards & Framework Agreements (Master Tariffs & Negotiated Client SLAs)
// ---------------------------------------------------------------------------

function PublicRateCardEstimator({ card, company, currentHref }: { card: RateCard; company: any; currentHref: string }) {
  const cardItems = card.items || [];
  const [selectedItemId, setSelectedItemId] = useState<string>(cardItems[0]?.id || "");
  const [qty, setQty] = useState<number>(10);

  const selectedItem = cardItems.find((i) => i.id === selectedItemId) || cardItems[0];

  const effectiveRate = useMemo(() => {
    if (!selectedItem) return 0;
    let rate = selectedItem.baseRateCents;
    const sortedTiers = [...(selectedItem.tiers || [])].sort((a, b) => b.minQty - a.minQty);
    for (const tier of sortedTiers) {
      if (qty >= tier.minQty) {
        rate = tier.rateCents;
        break;
      }
    }
    return rate;
  }, [selectedItem, qty]);

  const baseRate = selectedItem ? selectedItem.baseRateCents : 0;
  const isDiscounted = effectiveRate < baseRate;
  const savingsPerUnit = baseRate - effectiveRate;
  const totalSavings = savingsPerUnit * qty;
  const subtotalCents = effectiveRate * qty;
  const vatCents = Math.round(subtotalCents * 0.16);
  const totalWithVatCents = subtotalCents + vatCents;

  const quickSteps = [10, 25, 50, 100, 250, 500];

  return (
    <div className="no-print rounded-2xl border-2 border-action/40 bg-card p-5 shadow-lg">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xl">🧮</span>
        <div>
          <h3 className="font-display text-lg font-black text-ink">Interactive Rate Estimator Sandbox</h3>
          <p className="text-xs text-muted">
            Simulate volume pricing under this tariff. See instant tier breaks and request an official quote in 1 tap.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Field label="Select Item / Specification">
            <Select value={selectedItemId} onChange={(e) => setSelectedItemId(e.target.value)}>
              {cardItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.category ? `[${item.category}] ` : ""}{item.name} — base {formatCurrency(item.baseRateCents, company.currencyCode, company.currencySymbol)}/{item.unit}
                </option>
              ))}
            </Select>
          </Field>

          {selectedItem && (
            <div className="mt-3 rounded-lg border border-line bg-background/50 p-3 text-xs space-y-1">
              <div className="flex justify-between text-muted">
                <span>Unit:</span>
                <span className="font-semibold text-ink">{selectedItem.unit}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>Base Rate:</span>
                <span className="font-mono font-semibold text-ink">{formatCurrency(selectedItem.baseRateCents, company.currencyCode, company.currencySymbol)}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>Min Order Qty (MOQ):</span>
                <span className="font-semibold text-ink">{selectedItem.minOrderQty || 1} {selectedItem.unit}</span>
              </div>
              {selectedItem.leadTimeDays ? (
                <div className="flex justify-between text-muted">
                  <span>Standard Lead Time:</span>
                  <span className="font-semibold text-ink">{selectedItem.leadTimeDays} business days</span>
                </div>
              ) : null}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <Field label={`Quantity (${selectedItem?.unit || "units"})`}>
            <div className="flex items-center gap-2">
              <TextInput
                type="number"
                min={selectedItem?.minOrderQty || 1}
                value={qty}
                onChange={(e) => setQty(Math.max(1, parseInt(e.target.value) || 1))}
              />
              <span className="text-xs font-semibold text-muted font-mono">{selectedItem?.unit || "pcs"}</span>
            </div>
          </Field>

          {/* Quick Stepper Chips */}
          <div>
            <span className="text-[11px] font-semibold text-muted block mb-1">Quick Volume Quantities:</span>
            <div className="flex flex-wrap gap-1.5">
              {quickSteps.map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => setQty(step)}
                  className={[
                    "rounded-lg px-2.5 py-1 text-xs font-mono font-bold transition-all",
                    qty === step
                      ? "bg-action text-on-action shadow-xs"
                      : "border border-line bg-card text-muted hover:border-action/40 hover:text-ink",
                  ].join(" ")}
                >
                  {step} {selectedItem?.unit || "pcs"}
                </button>
              ))}
            </div>
          </div>

          {/* Applied Tier Display */}
          <div className="rounded-xl border-2 border-dashed border-action/40 bg-action/5 p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium text-muted">Applied Unit Rate:</span>
              <span className="font-mono text-base font-black text-ink">{formatCurrency(effectiveRate, company.currencyCode, company.currencySymbol)}</span>
            </div>
            {isDiscounted && (
              <p className="mt-1 text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                <span>🎉 Volume Tier Activated! You save {formatCurrency(totalSavings, company.currencyCode, company.currencySymbol)} on this batch.</span>
              </p>
            )}
            <div className="mt-2 pt-2 border-t border-line/60 flex items-center justify-between text-ink font-bold">
              <span>Estimated Total (ex VAT):</span>
              <span className="font-mono text-lg text-action">{formatCurrency(subtotalCents, company.currencyCode, company.currencySymbol)}</span>
            </div>
            <div className="flex items-center justify-between text-2xs text-muted">
              <span>Incl. 16% VAT:</span>
              <span className="font-mono">{formatCurrency(totalWithVatCents, company.currencyCode, company.currencySymbol)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* WhatsApp Quote Request button */}
      <div className="mt-4 pt-3 border-t border-line/80 flex flex-col sm:flex-row gap-2.5 items-center justify-between">
        <p className="text-xs text-muted">
          Want Touchline to execute this run? Send this exact estimate directly to the desk.
        </p>
        <a
          href={touchlineWhatsAppUrl({
            phone: company.phones,
            text: `*Touchline Rate Card Quote Request*\n📋 *Rate Card:* ${card.title} (${card.code})\n🏷️ *Item:* ${selectedItem?.name}\n📦 *Quantity:* ${qty} ${selectedItem?.unit}\n💰 *Agreed Rate:* ${formatCurrency(effectiveRate, company.currencyCode, company.currencySymbol)}/${selectedItem?.unit}\n💵 *Estimated Subtotal:* ${formatCurrency(subtotalCents, company.currencyCode, company.currencySymbol)} (ex VAT)\n🔗 *Rate Card Link:* ${currentHref}\n\nPlease prepare an official Quotation for our approval.`,
          })}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition-all w-full sm:w-auto"
        >
          <span>💬 Request Quote for This Estimate</span>
        </a>
      </div>
    </div>
  );
}

export function RateCardsPage() {
  const navigate = useNavigate();
  const { ws } = useWs();
  const permissions = ws?.effectivePermissions ?? ws?.role;
  const canManagePricing =
    hasPermission(permissions, "write") &&
    hasPermission(permissions, "viewCommercialPricing") &&
    hasPermission(permissions, "editPricing");
  const [cards, setCards] = useState<RateCard[] | null>(null);
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | "master" | "client" | "branding" | "signage">("all");
  const [search, setSearch] = useState("");
  const [deletingCard, setDeletingCard] = useState<RateCard | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [viewMode, setViewMode] = useViewMode("rate-cards", "linear");

  // Import state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importParsed, setImportParsed] = useState<ParsedRateRow[] | null>(null);
  const [importError, setImportError] = useState("");
  const [importTargetCardId, setImportTargetCardId] = useState("");
  const [importTargetItems, setImportTargetItems] = useState<NonNullable<RateCard["items"]>>([]);
  const [importTargetLoading, setImportTargetLoading] = useState(false);
  const [importTargetError, setImportTargetError] = useState("");
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [importLoading, setImportLoading] = useState(false);
  const [importNewKind, setImportNewKind] = useState<"master" | "client">("client");
  const [importClientId, setImportClientId] = useState("");
  const [importNewClientName, setImportNewClientName] = useState("");
  const [importCardTitle, setImportCardTitle] = useState("");
  const importFileRef = useRef<HTMLInputElement>(null);

  const refresh = () => {
    listRateCards()
      .then(setCards)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Failed to load rate cards"));
  };

  useEffect(() => {
    refresh();
    listClients({ data: "" }).then(setClients).catch(() => {});
  }, []);

  useEffect(() => {
    if (!importTargetCardId || importTargetCardId === "__new__") {
      setImportTargetItems([]);
      setImportTargetLoading(false);
      setImportTargetError("");
      return;
    }

    let active = true;
    setImportTargetLoading(true);
    setImportTargetError("");
    getRateCard({ data: importTargetCardId })
      .then((card) => {
        if (active) setImportTargetItems(card.items ?? []);
      })
      .catch((err: unknown) => {
        if (active) {
          setImportTargetError(err instanceof Error ? err.message : "Could not inspect the target rate card.");
        }
      })
      .finally(() => {
        if (active) setImportTargetLoading(false);
      });

    return () => {
      active = false;
    };
  }, [importTargetCardId]);

  const importReview = reviewRateCardImport(importParsed ?? [], importTargetItems);

  // ── Import handler ──────────────────────────────────────────────────────────
  const handleImportFile = async (file: File) => {
    setImportError("");
    setImportParsed(null);
    setImportFile(file);
    const defaultTitle = file.name.replace(/\.[^/.]+$/, "").replace(/_/g, " ").trim() || "Imported Rate Card";
    setImportCardTitle(defaultTitle);
    try {
      const rows = await parseRateFile(file);
      setImportParsed(rows);
      if (rows.length === 0) {
        setImportError("No valid rate rows detected. Check column headers.");
      } else if (!importTargetCardId && cards && cards.length > 0) {
        // Auto-match rate card if file name matches an existing card title
        const lowerName = file.name.toLowerCase();
        const match = cards.find(
          (c) =>
            lowerName.includes(c.title.toLowerCase()) ||
            (c.clientName && lowerName.includes(c.clientName.toLowerCase())) ||
            (lowerName.includes("family") && c.title.toLowerCase().includes("family"))
        );
        if (match) {
          setImportTargetCardId(match.id);
        } else {
          setImportTargetCardId("__new__");
          const matchedClient = (clients || []).find((cl) => lowerName.includes(cl.name.toLowerCase()));
          if (matchedClient) {
            setImportNewKind("client");
            setImportClientId(matchedClient.id);
          }
        }
      } else if (!importTargetCardId) {
        setImportTargetCardId("__new__");
        const lowerName = file.name.toLowerCase();
        const matchedClient = (clients || []).find((cl) => lowerName.includes(cl.name.toLowerCase()));
        if (matchedClient) {
          setImportNewKind("client");
          setImportClientId(matchedClient.id);
        }
      }
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : "Failed to parse file.");
    }
  };

  const handleImportSubmit = async () => {
    if (!importParsed || importParsed.length === 0) return;
    if (!importTargetCardId) { setImportError("Please select a Rate Card to import into."); return; }
    if (importTargetLoading || importTargetError) {
      setImportError(importTargetError || "Wait for the selected rate card to finish loading.");
      return;
    }
    if (importReview.duplicateRows.length > 0) {
      setImportError(`Remove duplicate items from import rows ${importReview.duplicateRows.join(", ")} before importing.`);
      return;
    }
    if (importMode === "replace" && !window.confirm(
      "Replace will remove every existing item and saved internal cost from the target rate card before importing. Continue?",
    )) return;
    setImportLoading(true);
    try {
      let targetId = importTargetCardId;
      if (targetId === "__new__") {
        let finalClientId = importNewKind === "client" ? importClientId : undefined;
        if (importNewKind === "client" && !finalClientId && importNewClientName.trim()) {
          const newCl = await saveClient({
            data: {
              name: importNewClientName.trim(),
              town: "Nairobi",
              clientType: "Corporate",
              flag: "active",
              paymentTermsDays: 30,
            },
          });
          finalClientId = newCl.client.id;
          listClients({ data: "" }).then(setClients).catch(() => {});
        }

        const titleToUse = importCardTitle.trim() || importFile?.name.replace(/\.[^/.]+$/, "").replace(/_/g, " ").trim() || "Imported Rate Card";
        const created = await saveRateCard({
          data: {
            title: titleToUse,
            kind: importNewKind,
            clientId: finalClientId,
            division: "branding",
            validFrom: todayNairobi(),
          },
        });
        targetId = created.id;
      }

      await importRateCardItems({
        data: {
          rateCardId: targetId,
          rows: importParsed.map((r) => ({
            category: r.category,
            name: r.name,
            description: r.description,
            sizeSpec: r.sizeSpec,
            unit: r.unit,
            baseRateCents: r.baseRateCents,
            floorCostCents: r.floorCostCents,
            pricingType: r.pricingType,
          })),
          mode: importMode,
        },
      });
      import("sonner").then(({ toast }) => toast.success(`Imported ${importParsed.length} items successfully!`));
      setImportModalOpen(false);
      setImportFile(null);
      setImportParsed(null);
      setImportTargetCardId("");
      setImportClientId("");
      setImportNewClientName("");
      setImportCardTitle("");
      refresh();
      navigate({ to: "/rate-cards/$rateCardId", params: { rateCardId: targetId } });
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setImportLoading(false);
    }
  };

  const counts = useMemo(() => {
    if (!cards) return { all: 0, master: 0, client: 0, branding: 0, signage: 0 };
    return {
      all: cards.length,
      master: cards.filter((c) => c.kind === "master").length,
      client: cards.filter((c) => c.kind === "client").length,
      branding: cards.filter((c) => c.division === "branding").length,
      signage: cards.filter((c) => c.division === "signage").length,
    };
  }, [cards]);

  const filtered = useMemo(() => {
    if (!cards) return [];
    return cards.filter((c) => {
      if (filter === "master" && c.kind !== "master") return false;
      if (filter === "client" && c.kind !== "client") return false;
      if (filter === "branding" && c.division !== "branding") return false;
      if (filter === "signage" && c.division !== "signage") return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        const matchesTitle = c.title.toLowerCase().includes(q);
        const matchesCode = (c.code || "").toLowerCase().includes(q);
        const matchesClient = (c.clientName || "").toLowerCase().includes(q);
        if (!matchesTitle && !matchesCode && !matchesClient) return false;
      }
      return true;
    });
  }, [cards, filter, search]);



  const handleDuplicate = async (card: RateCard) => {
    try {
      const dup = await duplicateRateCard({
        data: { id: card.id, newTitle: `${card.title} (Copy)` },
      });
      import("sonner").then(({ toast }) => toast.success("Rate Card duplicated successfully!"));
      refresh();
      navigate({ to: "/rate-cards/$rateCardId", params: { rateCardId: dup.id } });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to duplicate rate card");
    }
  };

  const handleDelete = async () => {
    if (!deletingCard) return;
    setDeleteLoading(true);
    try {
      await deleteRateCard({ data: deletingCard.id });
      import("sonner").then(({ toast }) => toast.success("Rate card deleted"));
      setDeletingCard(null);
      refresh();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to delete rate card");
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="grid gap-4">
      <PageTitle title="Rate Cards & Framework Agreements" onRefresh={refresh}>
        {canManagePricing && (
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={() => setImportModalOpen(true)}>
              <FileSpreadsheet className="size-4" />
              <span>Import Spreadsheet</span>
            </Button>
            <Link to="/rate-cards/new">
              <Button variant="gold" className="shadow-xs font-bold">
                <Plus className="size-4" />
                <span>New Rate Card</span>
              </Button>
            </Link>
          </div>
        )}
      </PageTitle>

      {/* Overview callout banner */}
      <div className="rounded-xl border border-action/30 bg-action/5 p-4 text-xs text-muted flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-ink">Contracted Pricing &amp; Volume Tariffs</p>
          <p className="mt-0.5 text-muted">
            Rate cards lock standard catalog rates and client SLA pricing. Use the interactive sandbox to simulate quantity price breaks and draft quotations in 1 click.
          </p>
        </div>
        <div className="flex items-center gap-2 text-2xs font-bold shrink-0">
          <span className="rounded-md bg-action/10 px-2 py-1 text-action">🏷️ Master Standard</span>
          <span className="rounded-md bg-blue-500/10 px-2 py-1 text-blue-700 dark:text-blue-400">🏢 Client SLAs</span>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex gap-1.5 flex-wrap">
          {[
            { key: "all", label: `All (${counts.all})` },
            { key: "master", label: `🏷️ Master Tariffs (${counts.master})` },
            { key: "client", label: `🏢 Client Frameworks (${counts.client})` },
            { key: "branding", label: `🎨 Branding (${counts.branding})` },
            { key: "signage", label: `🔨 Signage (${counts.signage})` },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key as any)}
              className={[
                "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all",
                filter === f.key
                  ? "border-action/60 bg-action/10 text-action"
                  : "border-line/60 bg-background/50 text-muted hover:border-action/30 hover:text-ink",
              ].join(" ")}
            >
              {f.label}
            </button>
          ))}
          {cards && (
            <span className="ml-1 self-center text-xs text-muted">
              {filtered.length} card{filtered.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="w-full sm:w-64">
            <TextInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search rate code or client…"
            />
          </div>
          <ViewToggle mode={viewMode} onChange={setViewMode} />
        </div>
      </div>

      {!cards ? (
        <Wait error={error} text="Loading rate cards…" />
      ) : filtered.length === 0 ? (
        <Empty text={search ? "No rate cards match your search." : "No rate cards found in this view."} />
      ) : viewMode === "linear" ? (
        <div className="grid gap-1.5">
          {filtered.map((card) => {
            const isClient = card.kind === "client";
            const itemCount = card.items?.length || 0;
            return (
              <Link
                key={card.id}
                to="/rate-cards/$rateCardId"
                params={{ rateCardId: card.id }}
                className="group flex items-center justify-between gap-3 rounded-xl border border-line bg-card px-4 py-3 transition-all hover:border-action/40 hover:bg-paper/60"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-base shrink-0">{isClient ? "🏢" : "🏷️"}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-ink group-hover:text-action truncate">
                        {card.title}
                      </span>
                      {card.code && (
                        <span className="font-mono text-2xs font-bold text-action shrink-0">{card.code}</span>
                      )}
                      <span
                        className={[
                          "rounded-md px-1.5 py-0.2 text-[10px] font-bold uppercase tracking-wider shrink-0",
                          isClient ? "bg-blue-500/10 text-blue-700 dark:text-blue-300" : "bg-action/10 text-action",
                        ].join(" ")}
                      >
                        {isClient ? "Client SLA" : "Master"}
                      </span>
                    </div>
                    <p className="text-xs text-muted truncate">
                      {isClient ? (card.clientName || "Assigned Client") : divisionDisplayName(card.division, ws?.company)}
                      {card.description ? ` · ${card.description}` : ""}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <span className="font-mono text-xs font-semibold text-ink">{itemCount} items</span>
                  <p className="text-[11px] text-muted">{card.validUntil ? `Exp ${card.validUntil}` : "Perpetual"}</p>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((card) => {
            const isClient = card.kind === "client";
            const itemCount = card.items?.length || 0;
            return (
              <div
                key={card.id}
                className="group rounded-2xl border border-line bg-card p-4 shadow-2xs transition-all hover:border-action/40 hover:shadow-sm"
              >
                <Link to="/rate-cards/$rateCardId" params={{ rateCardId: card.id }} className="block">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {card.code && (
                        <span className="font-mono text-2xs font-bold uppercase tracking-wider text-action block">
                          {card.code}
                        </span>
                      )}
                      <p className="font-bold text-sm text-ink group-hover:text-action truncate">{card.title}</p>
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        <span
                          className={[
                            "inline-flex items-center rounded-full px-2 py-0.5 text-2xs font-bold uppercase tracking-wider",
                            isClient
                              ? "bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/30"
                              : "bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30",
                          ].join(" ")}
                        >
                          {isClient ? "🏢 Client SLA" : "🏷️ Master"}
                        </span>
                        <span className="text-[11px] text-muted">
                          {card.division === "signage" ? "🔨 " : "🎨 "}{divisionDisplayName(card.division, ws?.company)}
                        </span>
                        {isClient && card.clientName && (
                          <span className="text-[11px] text-muted truncate">· {card.clientName}</span>
                        )}
                      </div>
                      {card.description && (
                        <p className="mt-1 text-xs text-muted line-clamp-1">{card.description}</p>
                      )}
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-xs text-muted">
                    <span className="font-mono font-semibold text-ink">{itemCount} items</span>
                    <span>{card.validUntil ? `Exp: ${card.validUntil}` : "No expiry"}</span>
                  </div>
                </Link>
                <div className="mt-3 flex items-center gap-2 border-t border-line/40 pt-2.5">
                  <Link
                    to="/rate-cards/$rateCardId"
                    params={{ rateCardId: card.id }}
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-background px-2.5 py-1 text-xs font-bold text-action hover:border-action/40 transition-colors"
                  >
                    <span>⚡ Open</span>
                  </Link>
                  <CopyLinkButton kind="ratecard" docId={card.id} title={card.title} />
                  {canManagePricing && <button
                    type="button"
                    onClick={() => void handleDuplicate(card)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-action px-1"
                  >
                    <Copy className="size-3.5" />
                    <span>Clone</span>
                  </button>}
                  {canManagePricing && <button
                    type="button"
                    onClick={() => setDeletingCard(card)}
                    className="ml-auto p-1 text-muted hover:text-danger transition-colors"
                    title="Delete rate card"
                  >
                    <Trash2 className="size-3.5" />
                  </button>}
                </div>
              </div>
            );
          })}
        </div>
      )}



      {/* Import Spreadsheet Bottom Sheet */}
      <BottomSheet isOpen={importModalOpen} onClose={() => setImportModalOpen(false)} title="Import Rate Card Spreadsheet">
        <div className="grid gap-4 max-h-[80vh] overflow-y-auto pr-1 text-xs">
          <div className="rounded-xl border border-action/30 bg-action/5 p-3 text-muted space-y-1">
            <p className="font-semibold text-ink">Smart Parser for Excel (.xlsx) and CSV / TSV</p>
            <p>
              Auto-detects section headers as Categories, Item names, Sizes, Units, Selling Rates (VAT incl/excl), and Floor Costs. Zero manual re-typing required.
            </p>
          </div>

          {/* Upload Area */}
          <div
            onClick={() => importFileRef.current?.click()}
            className="cursor-pointer rounded-2xl border-2 border-dashed border-line hover:border-action/60 bg-background/50 hover:bg-action/5 p-6 text-center transition-all flex flex-col items-center justify-center gap-2"
          >
            <input
              ref={importFileRef}
              type="file"
              accept=".xlsx,.xls,.csv,.tsv,.txt,.docx"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportFile(f);
              }}
            />
            <div className="rounded-full bg-action/10 p-3 text-action">
              <FileSpreadsheet className="size-6" />
            </div>
            <div>
              <p className="font-bold text-ink text-sm">
                {importFile ? importFile.name : "Click to select or drag and drop file"}
              </p>
              <p className="text-2xs text-muted mt-0.5">
                Supports Excel (.xlsx, .xls), Word (.docx tables), and CSV (.csv, .tsv) files
              </p>
            </div>
            {importFile && (
              <span className="rounded bg-muted/10 px-2 py-0.5 text-2xs font-mono text-muted">
                {(importFile.size / 1024).toFixed(1)} KB
              </span>
            )}
          </div>

          {importError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-rose-700 dark:text-rose-400 font-medium">
              ⚠️ {importError}
            </div>
          )}

          {importParsed && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-2xs text-muted">
                <span className="font-bold text-ink">
                  ✓ Successfully parsed {importParsed.length} items across{" "}
                  {new Set(importParsed.map((p) => p.category)).size} categories
                </span>
                <span>Previewing first 5 rows</span>
              </div>
              <div className="rounded-xl border border-line bg-background/50 p-3 text-xs text-muted">
                {importTargetLoading ? (
                  <p>Checking the selected rate card for existing items…</p>
                ) : importTargetError ? (
                  <p className="text-danger">{importTargetError}</p>
                ) : (
                  <>
                    <p>
                      {importReview.matchingExistingRows.length} imported item(s) match the selected card and will be updated in Merge mode; {importReview.newItemCount} are new.
                    </p>
                    <p className="mt-1">
                      Merge updates matching Category + Item names. Replace removes every existing item and saved internal cost first.
                    </p>
                  </>
                )}
              </div>
              {importReview.duplicateRows.length > 0 && (
                <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-400">
                  Duplicate items occur in import rows {importReview.duplicateRows.join(", ")}. Correct the file before importing.
                </p>
              )}

              {/* Preview Table */}
              <div className="overflow-x-auto rounded-xl border border-line bg-card max-h-48 overflow-y-auto">
                <table className="w-full text-2xs">
                  <thead className="bg-muted/10 sticky top-0">
                    <tr>
                      <th className="px-2.5 py-1.5 text-left font-bold">Category</th>
                      <th className="px-2.5 py-1.5 text-left font-bold">Item Name</th>
                      <th className="px-2.5 py-1.5 text-left font-bold">Size/Spec</th>
                      <th className="px-2.5 py-1.5 text-center font-bold">Unit</th>
                      <th className="px-2.5 py-1.5 text-right font-bold">Selling Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importParsed.slice(0, 5).map((row, idx) => (
                      <tr key={idx} className="border-t border-line/60">
                        <td className="px-2.5 py-1.5 text-action font-semibold">{row.category}</td>
                        <td className="px-2.5 py-1.5 font-medium text-ink">{row.name}</td>
                        <td className="px-2.5 py-1.5 text-muted">{row.sizeSpec || "—"}</td>
                        <td className="px-2.5 py-1.5 text-center font-mono">{row.unit}</td>
                        <td className="px-2.5 py-1.5 text-right font-mono font-bold text-ink">
                          {row.baseRateCents > 0 ? (
                            formatCurrency(row.baseRateCents, ws?.company.currencyCode, ws?.company.currencySymbol)
                          ) : (
                            <span className="text-muted font-normal italic">Unpriced</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Informational badge if unpriced items exist */}
              {importParsed.some((r) => r.baseRateCents === 0) && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-2xs text-amber-300">
                  <span className="font-bold">ℹ️ Tender RFQ Notice:</span> Items with no rate will be ingested with {ws?.company.currencyCode ?? "KES"} 0.00 base rate. You can price them in the matrix editor or generate quotes from them.
                </div>
              )}

              {/* Target Rate Card Selection */}
              <Field label="Target Rate Card to Ingest Into *">
                <Select value={importTargetCardId} onChange={(e) => setImportTargetCardId(e.target.value)}>
                  <option value="">— Select Rate Card —</option>
                  <option value="__new__">✨ + Create New Rate Card from this spreadsheet…</option>
                  {(cards || []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.kind === "client" ? `Client: ${c.clientName || "SLA"}` : "Master Tariff"})
                    </option>
                  ))}
                </Select>
              </Field>

              {/* Configure New Rate Card Client & Agreement Details */}
              {importTargetCardId === "__new__" && (
                <div className="rounded-xl border border-action/30 bg-action/5 p-3.5 space-y-3">
                  <Field label="Rate Card Title *">
                    <TextInput
                      value={importCardTitle}
                      onChange={(e) => setImportCardTitle(e.target.value)}
                      placeholder="e.g. Family Bank Tender Tariff 2026 / 2027"
                    />
                  </Field>

                  <Field label="Tariff Agreement Type *">
                    <Select
                      value={importNewKind}
                      onChange={(e) => setImportNewKind(e.target.value as any)}
                    >
                      <option value="client">🏢 Client Framework Agreement (Specific Client SLA)</option>
                      <option value="master">🏷️ Master Standard Tariff (General Catalog Pricing)</option>
                    </Select>
                  </Field>

                  {importNewKind === "client" && (
                    <div className="space-y-2">
                      <Field label="Select Client Partner *">
                        <Select
                          value={importClientId}
                          onChange={(e) => {
                            setImportClientId(e.target.value);
                            if (e.target.value) setImportNewClientName("");
                          }}
                        >
                          <option value="">— Choose Existing Client —</option>
                          {clients.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </Select>
                      </Field>

                      <div className="relative py-1">
                        <div className="absolute inset-0 flex items-center">
                          <span className="w-full border-t border-line/60" />
                        </div>
                        <div className="relative flex justify-center text-[10px] uppercase font-bold">
                          <span className="bg-card px-2 text-muted">Or import/register new client</span>
                        </div>
                      </div>

                      <Field label="New Client / Company Name">
                        <TextInput
                          value={importNewClientName}
                          onChange={(e) => {
                            setImportNewClientName(e.target.value);
                            if (e.target.value) setImportClientId("");
                          }}
                          placeholder="e.g. Kenya Airways PLC or WHO Nairobi"
                        />
                      </Field>
                    </div>
                  )}
                </div>
              )}

              {/* Import Mode */}
              <Field label="Import Strategy">
                <Select value={importMode} onChange={(e) => setImportMode(e.target.value as any)}>
                  <option value="merge">Merge &amp; Update (Add new items and update rates for existing items)</option>
                  <option value="replace" disabled={!hasPermission(permissions, "editCosts")}>
                    Replace All (Delete existing items in target rate card first)
                  </option>
                </Select>
              </Field>
              {!hasPermission(permissions, "editCosts") && (
                <p className="text-xs text-muted">
                  Replace is restricted because it also removes saved internal cost data. Merge keeps existing costs unchanged.
                </p>
              )}
            </div>
          )}

          <div className="pt-2 flex justify-end gap-2 border-t border-line">
            <Button variant="ghost" onClick={() => setImportModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="gold"
              onClick={() => void handleImportSubmit()}
              disabled={
                importLoading ||
                importTargetLoading ||
                Boolean(importTargetError) ||
                importReview.duplicateRows.length > 0 ||
                !importParsed ||
                importParsed.length === 0 ||
                !importTargetCardId
              }
            >
              {importLoading ? "Ingesting Items…" : `Import ${importParsed ? importParsed.length : 0} Items`}
            </Button>
          </div>
        </div>
      </BottomSheet>

      {/* Confirm Delete Dialog */}
      {deletingCard && (
        <ConfirmDeleteDialog
          isOpen={!!deletingCard}
          title={`Delete ${deletingCard.title}?`}
          message="Are you sure you want to delete this rate card? All configured line items and volume breaks will be removed. Existing quotes previously created will retain their locked pricing."
          loading={deleteLoading}
          onConfirm={() => void handleDelete()}
          onCancel={() => setDeletingCard(null)}
        />
      )}
    </div>
  );
}

// ── Rate Card Print Options Dropdown ──────────────────────────────────────────
type RcPrintOptsState = {
  showSpecs: boolean;
  showTiers: boolean;
  showMoq: boolean;
  showBreakdown: boolean;
  showDescription: boolean;
  showTerms: boolean;
  showStamps: boolean;
  showInternalCosts: boolean;
};

const RC_PRINT_DEFAULTS: RcPrintOptsState = {
  showSpecs: true,
  showTiers: true,
  showMoq: true,
  showBreakdown: true,
  showDescription: true,
  showTerms: true,
  showStamps: true,
  showInternalCosts: false,
};

const RC_PRINT_FIELDS: Array<{ key: keyof RcPrintOptsState; label: string; internal?: boolean }> = [
  { key: "showSpecs", label: "Item Specs & Sizes" },
  { key: "showTiers", label: "Volume Tiers" },
  { key: "showMoq", label: "MOQ / Lead" },
  { key: "showDescription", label: "Scope Box" },
  { key: "showBreakdown", label: "BOM Components" },
  { key: "showTerms", label: "Terms & Conditions" },
  { key: "showStamps", label: "Stamp & Seal" },
  { key: "showInternalCosts", label: "🔒 Show Production Cost & Margin %", internal: true },
];

function RcPrintOptionsDropdown({
  opts,
  onChange,
  canViewCosts,
}: {
  opts: RcPrintOptsState;
  onChange: (next: RcPrintOptsState) => void;
  canViewCosts: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [alignLeft, setAlignLeft] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, [open]);

  const visibleFields = RC_PRINT_FIELDS.filter((f) => !f.internal || canViewCosts);
  const hiddenCount = visibleFields.filter((f) => !opts[f.key]).length;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          if (!open && ref.current) {
            setAlignLeft(ref.current.getBoundingClientRect().right < 270);
          }
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        className={[
          "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
          open || hiddenCount > 0
            ? "border-gold/60 bg-gold/10 text-ink"
            : "border-line/70 bg-background/60 text-muted hover:text-ink hover:border-line",
        ].join(" ")}
        title="View & Print Options"
      >
        <SlidersHorizontal className="size-3.5" />
        <span className="hidden sm:inline">Print options</span>
        {hiddenCount > 0 && (
          <span className="rounded-full bg-gold/25 px-1.5 py-0.5 text-[10px] font-bold text-ink tabular-nums">
            {visibleFields.length - hiddenCount}/{visibleFields.length}
          </span>
        )}
      </button>

      {open && (
        <div
          className={[
            "absolute top-full z-50 mt-1.5 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-card p-3 shadow-xl",
            alignLeft ? "left-0" : "right-0",
          ].join(" ")}
        >
          {/* Quick presets */}
          <div className="mb-2.5 flex gap-1.5">
            <button
              type="button"
              onClick={() => onChange({ ...RC_PRINT_DEFAULTS, showInternalCosts: false })}
              className="flex-1 rounded-lg border border-line bg-background/60 px-2 py-1.5 text-[10px] font-semibold text-muted hover:text-ink hover:border-action/40 transition-colors cursor-pointer"
            >
              Client Clean Copy
            </button>
            {canViewCosts && (
              <button
                type="button"
                onClick={() =>
                  onChange({
                    showSpecs: true,
                    showTiers: false,
                    showMoq: true,
                    showBreakdown: false,
                    showDescription: false,
                    showTerms: false,
                    showStamps: false,
                    showInternalCosts: true,
                  })
                }
                className="flex-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1.5 text-[10px] font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer"
              >
                🔒 Internal Audit
              </button>
            )}
          </div>

          {/* Section toggles */}
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
              Sections to print / export
            </p>
            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={() => onChange({ ...RC_PRINT_DEFAULTS })}
                className="text-[10px] font-semibold text-gold-deep hover:underline cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          <div className="space-y-0.5">
            {visibleFields.map(({ key, label, internal }) => (
              <label
                key={key}
                className={[
                  "flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-xs text-ink hover:bg-background/60 transition-colors",
                  internal ? "text-amber-800 dark:text-amber-300 font-semibold" : "",
                ].join(" ")}
              >
                <input
                  type="checkbox"
                  className={[
                    "h-3.5 w-3.5 cursor-pointer",
                    internal ? "accent-amber-600" : "accent-[#c4962c]",
                  ].join(" ")}
                  checked={opts[key]}
                  onChange={(e) => onChange({ ...opts, [key]: e.target.checked })}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function RateCardPage({ rateCardId }: { rateCardId: string }) {
  const navigate = useNavigate();
  const [card, setCard] = useState<RateCard | null>(null);
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"estimator" | "matrix" | "paper" | "details">(
    rateCardId === "new" ? "matrix" : "paper",
  );
  const [savingCard, setSavingCard] = useState(false);
  const { ws } = useWs();
  const permissions = ws?.effectivePermissions ?? ws?.role;
  const canViewCommercialPricing = hasPermission(permissions, "viewCommercialPricing");
  const canWriteQuotes =
    hasPermission(permissions, "write") && canViewCommercialPricing;
  const canViewCosts = hasPermission(permissions, "viewCosts");
  const canManagePricing = canWriteQuotes && hasPermission(permissions, "editPricing");
  const canEditCosts = hasPermission(permissions, "editCosts");

  // Estimator state
  const [estimatorQuantities, setEstimatorQuantities] = useState<Record<string, number>>({});
  const [draftingQuote, setDraftingQuote] = useState(false);

  // Rate Card paper print/visibility options (lifted from RateCardPaper for toolbar placement)
  const [rcPrintOpts, setRcPrintOpts] = useState({
    showSpecs: true,
    showTiers: true,
    showMoq: true,
    showBreakdown: true,
    showDescription: true,
    showTerms: true,
    showStamps: true,
    showInternalCosts: false,
  });

  // New item inline editing state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [showInlineItemForm, setShowInlineItemForm] = useState(false);
  const [itemFormMode, setItemFormMode] = useState<"group" | "group-add" | "solo" | "edit">("solo");
  const [newItemPricingType, setNewItemPricingType] = useState<PricingType>("piece");
  const [newItemName, setNewItemName] = useState("");
  const [newItemCategory, setNewItemCategory] = useState("Apparel & Uniforms");
  const [newItemDescription, setNewItemDescription] = useState("");
  const [newItemSizeSpec, setNewItemSizeSpec] = useState("");
  const [newItemUnit, setNewItemUnit] = useState("pcs");
  const [newItemRate, setNewItemRate] = useState("");
  const [newItemFloorCost, setNewItemFloorCost] = useState("");
  const [newItemMoq, setNewItemMoq] = useState("1");
  const [newItemLeadTime, setNewItemLeadTime] = useState("");
  const [newItemTiers, setNewItemTiers] = useState<{ minQty: number; rate: string }[]>([]);
  const [newItemBreakdown, setNewItemBreakdown] = useState<
    Array<{ id: string; name: string; qty: number; unit: string; unitPriceCents: number }>
  >([]);
  const [rcDimW, setRcDimW] = useState("");
  const [rcDimH, setRcDimH] = useState("");
  const [rcDimWUnit, setRcDimWUnit] = useState<"mm" | "m" | "cm" | "ft" | "in">("mm");
  const [rcDimHUnit, setRcDimHUnit] = useState<"mm" | "m" | "cm" | "ft" | "in">("mm");
  const [rcDimLen, setRcDimLen] = useState("");
  const [rcDimLenUnit, setRcDimLenUnit] = useState<"m" | "mm" | "cm" | "ft" | "in">("m");
  const [showItemBom, setShowItemBom] = useState(false);
  const [savingItem, setSavingItem] = useState(false);
  const itemFormRef = useRef<HTMLDivElement>(null);

  // Spreadsheet import state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importParsed, setImportParsed] = useState<ParsedRateRow[] | null>(null);
  const [importError, setImportError] = useState("");
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [importLoading, setImportLoading] = useState(false);
  const importFileRef = useRef<HTMLInputElement>(null);

  // Estimator dimensional calculator state
  const [dimWidthMm, setDimWidthMm] = useState<Record<string, string>>({});
  const [dimHeightMm, setDimHeightMm] = useState<Record<string, string>>({});
  const [dimUnits, setDimUnits] = useState<Record<string, DimUnit>>({});

  // Editable details state
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [cardKind, setCardKind] = useState<"master" | "client">("master");
  const [clientId, setClientId] = useState("");
  const [estimatorClientId, setEstimatorClientId] = useState("");
  const [division, setDivision] = useState<"branding" | "signage">("branding");
  const [validFrom, setValidFrom] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [description, setDescription] = useState("");
  const [terms, setTerms] = useState("");

  const loadData = useCallback(async () => {
    if (rateCardId === "new") {
      const newCard: RateCard = {
        id: "new",
        companyId: ws?.company?.id || "",
        title: "",
        code: "",
        kind: "master",
        division: "branding",
        clientId: "",
        status: "draft",
        currency: ws?.company.currencyCode ?? "KES",
        vatMode: "exclusive",
        items: [],
        validFrom: todayNairobi(),
        validUntil: "",
        description: "",
        terms: "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setCard(newCard);
      setTitle("");
      setCode("");
      setCardKind("master");
      setClientId("");
      setEstimatorClientId("");
      setDivision("branding");
      setValidFrom(todayNairobi());
      setValidUntil("");
      setDescription("");
      setTerms("");
      setActiveTab("matrix");
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const data = await getRateCard({ data: rateCardId });
      setCard(data);
      setTitle(data.title);
      setCode(data.code || "");
      setCardKind(data.kind === "client" || !!data.clientId ? "client" : "master");
      setClientId(data.clientId || "");
      setEstimatorClientId(data.clientId || "");
      setDivision(data.division === "signage" ? "signage" : "branding");
      setValidFrom(data.validFrom || todayNairobi());
      setValidUntil(data.validUntil || "");
      setDescription(data.description || "");
      setTerms(data.terms || "");

      // Initialise default quantities for first item; existing populated cards default to Document Paper Overview
      const initialQtys: Record<string, number> = {};
      const dataItems = data.items || [];
      if (dataItems.length > 0) {
        initialQtys[dataItems[0].id] = 50;
      } else {
        setActiveTab("matrix");
      }
      setEstimatorQuantities(initialQtys);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load rate card");
    } finally {
      setLoading(false);
    }
  }, [rateCardId, ws?.company?.id, ws?.company.currencyCode]);

  useEffect(() => {
    void loadData();
    listClients({ data: "" }).then(setClients).catch(() => {});
  }, [loadData]);

  if (loading || !card) {
    return <Wait error={error} text="Loading rate card..." />;
  }
  if (!canViewCommercialPricing) {
    return <Wait error="Rate cards are not available for this role." text="Access restricted" />;
  }
  if (rateCardId === "new" && !canManagePricing) {
    return <Wait error="Only the Boss can create or change rate cards." text="Access restricted" />;
  }

  const cardItems = card.items || [];
  const importReview = reviewRateCardImport(importParsed ?? [], cardItems);

  const isBossOrAdmin = canViewCosts;

  const estimatorItems = cardItems
    .filter((item) => (estimatorQuantities[item.id] || 0) > 0)
    .map((item) => {
      const qty = estimatorQuantities[item.id] || 0;
      let effectiveRate = item.baseRateCents;
      const sortedTiers = [...(item.tiers || [])].sort((a, b) => b.minQty - a.minQty);
      for (const t of sortedTiers) {
        if (qty >= t.minQty) {
          effectiveRate = t.rateCents;
          break;
        }
      }
      const lineTotal = effectiveRate * qty;
      const baseTotal = item.baseRateCents * qty;
      const savings = Math.max(0, baseTotal - lineTotal);
      const lineCost = (item.floorCostCents || 0) * qty;
      const lineProfit = Math.max(0, lineTotal - lineCost);
      const lineMarginPct = lineTotal > 0 && lineCost > 0
        ? Math.round(((lineTotal - lineCost) / lineTotal) * 100)
        : null;

      return {
        item,
        qty,
        effectiveRate,
        lineTotal,
        lineCost,
        lineProfit,
        lineMarginPct,
        savings,
        isTierApplied: effectiveRate < item.baseRateCents,
      };
    });

  const grandSubtotalCents = estimatorItems.reduce((acc, row) => acc + row.lineTotal, 0);
  const grandCostCents = estimatorItems.reduce((acc, row) => acc + row.lineCost, 0);
  const grandProfitCents = Math.max(0, grandSubtotalCents - grandCostCents);
  const grandMarginPct = grandSubtotalCents > 0 && grandCostCents > 0
    ? Math.round((grandProfitCents / grandSubtotalCents) * 100)
    : null;
  const grandSavingsCents = estimatorItems.reduce((acc, row) => acc + row.savings, 0);
  const grandVatCents = Math.round(grandSubtotalCents * 0.16);
  const grandTotalCents = grandSubtotalCents + grandVatCents;

  const handleSaveDetails = async () => {
    setSavingCard(true);
    try {
      if (!title.trim()) {
        alert("Please enter a Rate Card Title before saving");
        return;
      }
      const updated = await saveRateCard({
        data: {
          id: card.id === "new" ? undefined : card.id,
          title: title.trim(),
          code: code.trim() || undefined,
          kind: cardKind,
          clientId: cardKind === "client" ? clientId : undefined,
          division,
          validFrom,
          validUntil: validUntil || undefined,
          description: description.trim() || undefined,
          terms: terms.trim() || undefined,
        },
      });
      setCard(updated);

      // If an inline item form is open with valid item details, save it automatically with the card
      const pendingRateCents = parseKes(newItemRate) || 0;
      if (showInlineItemForm && newItemName.trim() && pendingRateCents > 0) {
        const tiers = newItemTiers
          .filter((t) => t.minQty > 1 && (parseKes(t.rate) || 0) > 0)
          .map((t) => ({ minQty: t.minQty, rateCents: parseKes(t.rate) || 0 }));
        await saveRateCardItem({
          data: {
            id: editingItemId || undefined,
            rateCardId: updated.id,
            name: newItemName.trim(),
            category: itemFormMode === "solo" ? "General" : (newItemCategory.trim() || "General"),
            description: newItemDescription.trim() || undefined,
            sizeSpec: newItemSizeSpec.trim() || undefined,
            pricingType: newItemPricingType,
            unit: newItemUnit.trim() || "pcs",
            baseRateCents: pendingRateCents,
            floorCostCents: parseKes(newItemFloorCost) || 0,
            tiers,
            breakdownItems: newItemBreakdown.length > 0 ? newItemBreakdown : undefined,
            minOrderQty: parseInt(newItemMoq) || 1,
            leadTimeDays: parseInt(newItemLeadTime) || undefined,
          },
        });
        const refreshed = await getRateCard({ data: updated.id });
        setCard(refreshed);
        cancelItemForm();
      }

      import("sonner").then(({ toast }) => toast.success("Rate card saved successfully"));
      if (rateCardId === "new") {
        navigate({ to: "/rate-cards/$rateCardId", params: { rateCardId: updated.id } });
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to save details");
    } finally {
      setSavingCard(false);
    }
  };

  const startAddItem = (cat?: string, mode: "group" | "group-add" | "solo" = "solo") => {
    if (showInlineItemForm && newItemName.trim() && (parseKes(newItemRate) || 0) > 0) {
      void handleSaveItem().then(() => {
        setEditingItemId(null);
        setItemFormMode(mode);
        setNewItemName("");
        setNewItemCategory(mode === "solo" ? "General" : (cat ?? ""));
        setShowInlineItemForm(true);
      });
      return;
    }
    setEditingItemId(null);
    setItemFormMode(mode);
    setNewItemName("");
    setNewItemCategory(mode === "solo" ? "General" : (cat ?? ""));
    setNewItemPricingType("piece");
    setNewItemDescription("");
    setNewItemSizeSpec("");
    setNewItemUnit("pcs");
    setNewItemRate("");
    setNewItemFloorCost("");
    setNewItemMoq("1");
    setNewItemLeadTime("");
    setNewItemTiers([]);
    setNewItemBreakdown([]);
    setRcDimW("");
    setRcDimH("");
    setRcDimWUnit("mm");
    setRcDimHUnit("mm");
    setRcDimLen("");
    setRcDimLenUnit("m");
    setShowItemBom(false);
    setShowInlineItemForm(true);
    setTimeout(() => itemFormRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
  };

  const startEditItem = (item: RateCardItem) => {
    setEditingItemId(item.id);
    setItemFormMode("edit");
    setNewItemName(item.name);
    setNewItemCategory(item.category || "General");
    setNewItemPricingType(item.pricingType || "piece");
    setNewItemDescription(item.description || "");
    setNewItemSizeSpec(item.sizeSpec || "");
    setNewItemUnit(item.unit || "pcs");
    setNewItemRate(item.baseRateCents > 0 ? (item.baseRateCents / 100).toString() : "");
    setNewItemFloorCost(item.floorCostCents && item.floorCostCents > 0 ? (item.floorCostCents / 100).toString() : "");
    setNewItemMoq(String(item.minOrderQty || 1));
    setNewItemLeadTime(item.leadTimeDays ? String(item.leadTimeDays) : "");
    setNewItemTiers((item.tiers || []).map((t) => ({ minQty: t.minQty, rate: (t.rateCents / 100).toString() })));
    setNewItemBreakdown(item.breakdownItems ? item.breakdownItems.map((b) => ({ ...b })) : []);
    setRcDimW("");
    setRcDimH("");
    setRcDimWUnit("mm");
    setRcDimHUnit("mm");
    setRcDimLen("");
    setRcDimLenUnit("m");
    setShowItemBom(Boolean(item.breakdownItems && item.breakdownItems.length > 0));
    setShowInlineItemForm(true);
    setTimeout(() => itemFormRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
  };

  const cancelItemForm = () => {
    setEditingItemId(null);
    setShowInlineItemForm(false);
    setNewItemBreakdown([]);
    setShowItemBom(false);
  };

  const handleSaveItem = async () => {
    if (itemFormMode === "group" && !newItemCategory.trim()) {
      alert("Please enter a Category / Section Group Name");
      return;
    }
    if (!newItemName.trim()) {
      alert("Please enter item name");
      return;
    }
    const baseCents = parseKes(newItemRate) || 0;
    const floorCents = parseKes(newItemFloorCost) || 0;
    if (baseCents <= 0) {
      alert(`Please enter a valid base rate in ${ws?.company.currencyCode ?? "KES"}`);
      return;
    }

    const tiers = newItemTiers
      .filter((t) => t.minQty > 1 && (parseKes(t.rate) || 0) > 0)
      .map((t) => ({
        minQty: t.minQty,
        rateCents: parseKes(t.rate) || 0,
      }));

    setSavingItem(true);
    try {
      let targetCardId = card.id;
      if (targetCardId === "new") {
        const created = await saveRateCard({
          data: {
            title: title.trim() || "New Rate Card",
            code: code.trim() || undefined,
            kind: cardKind,
            clientId: cardKind === "client" ? clientId : undefined,
            division,
            validFrom,
            validUntil: validUntil || undefined,
            description: description.trim() || undefined,
            terms: terms.trim() || undefined,
          },
        });
        targetCardId = created.id;
        setCard(created);
      }

      await saveRateCardItem({
        data: {
          id: editingItemId || undefined,
          rateCardId: targetCardId,
          name: newItemName.trim(),
          category: newItemCategory.trim() || "General",
          description: newItemDescription.trim() || undefined,
          sizeSpec: newItemSizeSpec.trim() || undefined,
          pricingType: newItemPricingType,
          unit: newItemUnit.trim() || "pcs",
          baseRateCents: baseCents,
          floorCostCents: floorCents,
          tiers,
          breakdownItems: newItemBreakdown.length > 0 ? newItemBreakdown : undefined,
          minOrderQty: parseInt(newItemMoq) || 1,
          leadTimeDays: parseInt(newItemLeadTime) || undefined,
        },
      });
      setShowInlineItemForm(false);
      setEditingItemId(null);
      // Reset form
      setNewItemName("");
      setNewItemDescription("");
      setNewItemSizeSpec("");
      setNewItemRate("");
      setNewItemFloorCost("");
      setNewItemTiers([]);
      setNewItemBreakdown([]);
      setShowItemBom(false);
      import("sonner").then(({ toast }) =>
        toast.success(editingItemId ? "Tariff item updated successfully!" : "Tariff item added successfully!")
      );
      if (rateCardId === "new") {
        navigate({ to: "/rate-cards/$rateCardId", params: { rateCardId: targetCardId } });
      } else {
        void loadData();
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to save item");
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    if (!confirm("Are you sure you want to remove this item from the rate card?")) return;
    try {
      await deleteRateCardItem({ data: itemId });
      import("sonner").then(({ toast }) => toast.success("Item removed"));
      void loadData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to remove item");
    }
  };

  const handleDraftQuote = async () => {
    if (estimatorItems.length === 0) {
      alert("Please select at least one item and enter a quantity.");
      return;
    }
    const targetClientId = card.clientId || estimatorClientId;
    if (!targetClientId) {
      alert("Please select a recipient client for this quotation.");
      return;
    }
    setDraftingQuote(true);
    try {
      const res = await createQuoteFromRateCard({
        data: {
          rateCardId: card.id,
          clientId: targetClientId,
          itemQuantities: estimatorItems.map((e) => ({
            itemId: e.item.id,
            quantity: e.qty,
          })),
        },
      });
      import("sonner").then(({ toast }) =>
        toast.success(`Quotation ${res.quote.number || ""} created from Rate Card!`)
      );
      navigate({ to: "/quotes/$quoteId", params: { quoteId: res.quote.id } });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to generate quote");
    } finally {
      setDraftingQuote(false);
    }
  };

  // ── Spreadsheet import handlers ──────────────────────────────────────────
  const handleImportFile = async (file: File) => {
    setImportError("");
    setImportParsed(null);
    setImportFile(file);
    try {
      const rows = await parseRateFile(file);
      setImportParsed(rows);
      if (rows.length === 0) setImportError("No valid rate rows detected. Check column headers.");
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : "Failed to parse file.");
    }
  };

  const handleImportSubmit = async () => {
    if (!importParsed || importParsed.length === 0 || !card) return;
    if (importReview.duplicateRows.length > 0) {
      setImportError(`Remove duplicate items from import rows ${importReview.duplicateRows.join(", ")} before importing.`);
      return;
    }
    if (importMode === "replace" && !window.confirm(
      "Replace will remove every existing item and saved internal cost from this rate card before importing. Continue?",
    )) return;
    setImportLoading(true);
    setImportError("");
    try {
      let targetCardId = card.id;
      const isNewCard = targetCardId === "new";
      if (isNewCard) {
        const derivedTitle =
          title.trim() && title.trim() !== "New Rate Card"
            ? title.trim()
            : importFile?.name.replace(/\.[^/.]+$/, "").trim() || "New Rate Card";
        const created = await saveRateCard({
          data: {
            title: derivedTitle,
            code: code.trim() || undefined,
            kind: cardKind,
            clientId: cardKind === "client" ? clientId : undefined,
            division,
            validFrom,
            validUntil: validUntil || undefined,
            description: description.trim() || undefined,
            terms: terms.trim() || undefined,
          },
        });
        targetCardId = created.id;
        setCard(created);
        setTitle(created.title);
      }

      await importRateCardItems({
        data: {
          rateCardId: targetCardId,
          rows: importParsed.map((r) => ({
            category: r.category,
            name: r.name,
            description: r.description,
            sizeSpec: r.sizeSpec,
            unit: r.unit,
            baseRateCents: r.baseRateCents,
            floorCostCents: r.floorCostCents,
            pricingType: r.pricingType,
          })),
          mode: importMode,
        },
      });
      import("sonner").then(({ toast }) => toast.success(`Imported ${importParsed.length} items successfully!`));
      setImportModalOpen(false);
      setImportFile(null);
      setImportParsed(null);
      setActiveTab("matrix");
      if (isNewCard) {
        navigate({ to: "/rate-cards/$rateCardId", params: { rateCardId: targetCardId } });
      } else {
        await loadData();
      }
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setImportLoading(false);
    }
  };

  const categories = Array.from(new Set(cardItems.map((i) => i.category || "General")));

  return (
    <div className="grid gap-4 pb-20">
      {/* ── Unified Sticky Top Header (Matching Quotations) ── */}
      <div className="no-print sticky top-0 z-30 -mx-4 -mt-4 mb-3 flex flex-wrap items-center justify-between gap-2.5 border-b border-line/70 bg-card/95 px-4 py-2.5 backdrop-blur-md shadow-2xs sm:-mx-6 sm:px-6 sm:-mt-6">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            to="/rate-cards"
            className="flex h-9 items-center gap-1.5 rounded-xl border border-line bg-background/60 px-3 text-xs font-bold text-ink hover:border-action/40 hover:text-action transition-all shrink-0 active:scale-95"
          >
            <span>←</span>
            <span className="hidden sm:inline">Rate Cards</span>
            <span className="sm:hidden">Back</span>
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="truncate font-display text-sm font-extrabold sm:text-base text-ink">
                {rateCardId === "new" ? "New Rate Card" : title || "Rate Card"}
              </h1>
              <span className="rounded-full bg-action/10 border border-action/30 px-2.5 py-0.5 text-2xs font-bold uppercase text-action">
                {divisionDisplayName(division, ws?.company)}
              </span>
              <span className="rounded-full bg-paper border border-line px-2 py-0.5 text-2xs font-semibold text-muted">
                {cardKind === "client" ? "Client Framework SLA" : "Master Standard Tariff"}
              </span>
            </div>
            <p className="truncate text-[11px] text-muted">
              {divisionDisplayName(division, ws?.company)}
              {clientId && clients.find((c) => c.id === clientId) ? ` · ${clients.find((c) => c.id === clientId)?.name}` : ""}
              {code ? ` · ${code}` : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          {/* ── Sticky View Switcher (Overview Paper / Tariff Items / Estimator / Card Details) ── */}
          <div className="inline-flex rounded-xl border border-line bg-background/80 p-0.5 shadow-2xs">
            {[
              { key: "paper", label: "📄 Overview" },
              { key: "matrix", label: `📋 Items (${cardItems.length})` },
              { key: "estimator", label: "⚡ Estimator" },
              { key: "details", label: "⚙️ Details" },
            ].filter((tab) => canManagePricing || tab.key !== "details").map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key as any)}
                className={[
                  "rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all cursor-pointer",
                  activeTab === tab.key
                    ? "bg-action text-on-action shadow-xs"
                    : "text-muted hover:text-ink",
                ].join(" ")}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {canManagePricing && <Button
            variant="ghost"
            onClick={() => setImportModalOpen(true)}
            className="h-9 text-xs font-semibold text-action hover:border-action inline-flex items-center gap-1.5"
            title="Import Excel or CSV items into this Rate Card"
          >
            <FileSpreadsheet className="size-3.5" />
            <span className="hidden sm:inline">Import (.xlsx)</span>
          </Button>}

          {canManagePricing && rateCardId !== "new" && (
            <Button
              variant="ghost"
              onClick={() =>
                void run("Duplicating rate card", async () => {
                  const dup = await duplicateRateCard({ data: { id: card.id } });
                  navigate({ to: "/rate-cards/$rateCardId", params: { rateCardId: dup.id } });
                })
              }
              className="h-9 text-xs font-semibold text-muted hover:text-ink transition-colors inline-flex items-center gap-1"
              title="Duplicate Rate Card"
            >
              <Copy className="size-3.5" />
              <span className="hidden sm:inline">Duplicate</span>
            </Button>
          )}

          {canManagePricing && (activeTab === "details" || rateCardId === "new") && (
            <Button
              variant="gold"
              className="h-9 text-xs px-3.5 font-bold shadow-xs"
              disabled={savingCard}
              onClick={() => void handleSaveDetails()}
            >
              💾 {savingCard ? "Saving…" : "Save"}
            </Button>
          )}
        </div>
      </div>

      {/* ── PANEL 1: Header Details & SLA Scope (Shown on Details tab or New Rate Card setup) ── */}
      {canManagePricing && (activeTab === "details" || rateCardId === "new") && (
      <Panel>
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Division / Brand */}
          <Field label="Division / Brand">
            <div className="flex items-center gap-2.5">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card p-1.5 shadow-2xs">
                <img
                  src={division === "signage" ? "/brand/signage-dark.png" : "/brand/branding-dark.png"}
                  alt={divisionDisplayName(division, ws?.company)}
                  className="theme-light-only max-h-full max-w-full object-contain"
                />
                <img
                  src={division === "signage" ? "/brand/signage-light.png" : "/brand/branding-light.png"}
                  alt={divisionDisplayName(division, ws?.company)}
                  className="theme-dark-only max-h-full max-w-full object-contain"
                />
              </div>
              <Select
                className="flex-1"
                value={division}
                onChange={(e) => setDivision(e.target.value as any)}
              >
                <option value="branding">{divisionDisplayName("branding", ws?.company)} (Apparel, Promo, Print)</option>
                <option value="signage">{divisionDisplayName("signage", ws?.company)} (3D, LED, Boards, Outdoor)</option>
              </Select>
            </div>
          </Field>

          {/* Agreement Type */}
          <Field label="Tariff Agreement Type">
            <Select
              value={cardKind}
              onChange={(e) => setCardKind(e.target.value as any)}
            >
              <option value="master">🏷️ Master Standard Tariff (General Catalog Pricing)</option>
              <option value="client">🏢 Client Framework Agreement (Specific Client SLA)</option>
            </Select>
          </Field>

          {/* Rate Card Title */}
          <Field label="Rate Card Title *">
            <TextInput
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Standard Apparel & Uniform Tariff 2026 or Safaricom Retail SLA"
            />
          </Field>

          {/* Client partner (when client SLA) or Rate Code */}
          {cardKind === "client" ? (
            <Field label="Contract Client Partner *">
              <Select
                value={clientId}
                onChange={(e) => {
                  setClientId(e.target.value);
                  setEstimatorClientId(e.target.value);
                }}
              >
                <option value="">— Choose client —</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <Field label="Rate Code (optional)">
              <TextInput
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. TC-RATE-SAF-2026"
              />
            </Field>
          )}

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3 sm:col-span-2">
            <Field label="Effective From">
              <TextInput
                type="date"
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
              />
            </Field>
            <Field label="Valid Until (optional)">
              <TextInput
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            </Field>
          </div>

          {/* Agreement Scope / Terms (Collapsible Details) */}
          <div className="sm:col-span-2 pt-1 border-t border-line/60">
            <details className="group">
              <summary className="flex items-center justify-between text-xs font-semibold text-muted cursor-pointer hover:text-ink py-1 select-none">
                <span>📝 Contract Scope, Payment Terms &amp; SLA Conditions</span>
                <span className="text-action group-open:rotate-180 transition-transform">▼</span>
              </summary>
              <div className="grid gap-3 pt-2 sm:grid-cols-2">
                <Field label="Description &amp; Agreement Scope">
                  <TextArea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={2}
                    placeholder="Describe contracted scope, eligible products, etc."
                  />
                </Field>
                <Field label="Terms &amp; SLA Conditions">
                  <TextArea
                    value={terms}
                    onChange={(e) => setTerms(e.target.value)}
                    rows={2}
                    placeholder="Payment terms, turnaround times, delivery clauses..."
                  />
                </Field>
              </div>
            </details>
          </div>
        </div>
      </Panel>
      )}

      {/* ── Tab: Price Estimator & 1-Click Quote Drafter ── */}
      {activeTab === "estimator" && (
        cardItems.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-line bg-card p-8 sm:p-12 text-center flex flex-col items-center justify-center max-w-xl mx-auto space-y-4 shadow-2xs">
            <div className="size-14 rounded-2xl bg-action/10 text-action flex items-center justify-center">
              <Tag className="size-7" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-ink">No Tariff Items Configured Yet</h3>
              <p className="text-xs text-muted max-w-sm mx-auto mt-1">
                This rate card doesn&apos;t have any pricing items or volume tiers. Add items or import your Excel spreadsheet to enable the live price simulator and 1-click quote drafting.
              </p>
            </div>
            {canManagePricing && <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <Button
                variant="gold"
                onClick={() => setImportModalOpen(true)}
                className="font-bold flex items-center gap-1.5 shadow-sm text-xs"
              >
                <FileSpreadsheet className="size-4" />
                <span>Import Excel / CSV</span>
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setActiveTab("matrix");
                  startAddItem();
                }}
                className="font-semibold flex items-center gap-1.5 text-xs"
              >
                <Plus className="size-4 text-action" />
                <span>Add Item Manually</span>
              </Button>
            </div>}
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-4">
              <div className="rounded-2xl border border-line bg-card p-5 shadow-xs">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div>
                    <h3 className="font-display text-base font-bold text-ink">Volume Pricing Estimator</h3>
                    <p className="text-xs text-muted">
                      Input expected batch quantities. Volume discounts apply automatically according to active tiers.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEstimatorQuantities({})}
                    className="text-2xs text-muted hover:text-action font-semibold underline"
                  >
                    Clear All
                  </button>
                </div>

                <div className="space-y-4">
                  {categories.map((cat) => {
                    const catItems = cardItems.filter((i) => (i.category || "General") === cat);
                    return (
                      <div key={cat} className="rounded-xl border border-line/70 bg-paper/40 p-4">
                        <h4 className="font-display text-xs font-bold uppercase tracking-wider text-action mb-3">
                          {cat}
                        </h4>
                        <div className="space-y-3">
                          {catItems.map((item) => {
                            const currentQty = estimatorQuantities[item.id] || 0;
                            let activeRate = item.baseRateCents;
                            const sortedTiers = [...(item.tiers || [])].sort((a, b) => b.minQty - a.minQty);
                            for (const t of sortedTiers) {
                              if (currentQty >= t.minQty) {
                                activeRate = t.rateCents;
                                break;
                              }
                            }
                            const hasDiscount = activeRate < item.baseRateCents;

                            return (
                              <div
                                key={item.id}
                                className={[
                                  "rounded-xl border p-3.5 transition-all",
                                  currentQty > 0
                                    ? "border-action/60 bg-card shadow-2xs"
                                    : "border-line/60 bg-card/60 opacity-80 hover:opacity-100",
                                ].join(" ")}
                              >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <p className="font-semibold text-ink text-sm">{item.name}</p>
                                      {item.breakdownItems && item.breakdownItems.length > 0 && (
                                        <span
                                          className="inline-flex items-center gap-1 rounded bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.2 text-[10px] font-bold text-emerald-700 dark:text-emerald-400"
                                          title={item.breakdownItems.map(b => `${b.name} (${formatCurrency(b.unitPriceCents * b.qty, ws?.company.currencyCode, ws?.company.currencySymbol)})`).join(", ")}
                                        >
                                          <span>🧩</span>
                                          <span>{item.breakdownItems.length} BOM</span>
                                        </span>
                                      )}
                                    </div>
                                    {item.description && (
                                      <p className="text-2xs text-muted mt-0.5 line-clamp-1">{item.description}</p>
                                    )}
                                    <div className="mt-1 flex items-center gap-2 text-2xs">
                                      <span className="font-mono text-muted">
                                        Base: {formatCurrency(item.baseRateCents, ws?.company.currencyCode, ws?.company.currencySymbol)}/{item.unit}
                                      </span>
                                      {item.tiers && item.tiers.length > 0 && (
                                        <span className="text-action font-semibold">
                                          ({item.tiers.length} volume break{item.tiers.length > 1 ? "s" : ""})
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    <div className="w-24">
                                      <TextInput
                                        type="number"
                                        min="0"
                                        value={currentQty === 0 ? "" : currentQty}
                                        placeholder="0"
                                        onChange={(e) => {
                                          const val = Math.max(0, parseInt(e.target.value) || 0);
                                          setEstimatorQuantities((prev) => ({ ...prev, [item.id]: val }));
                                        }}
                                      />
                                    </div>
                                    <span className="w-10 text-xs font-mono text-muted">{item.unit}</span>
                                  </div>
                                </div>

                                {/* Live Dimension Helper for Area items */}
                                {(item.unit === "sqm" || item.pricingType === "sqm" || item.unit === "metre") && (
                                  <div className="mt-2 pt-2 border-t border-line/40 flex flex-wrap items-center gap-2 text-2xs">
                                    <span className="font-semibold text-action flex items-center gap-1">
                                      📐 Dimension Calc:
                                    </span>
                                    <div className="flex items-center gap-1">
                                      <input
                                        type="text"
                                        inputMode="decimal"
                                        placeholder="Width"
                                        value={dimWidthMm[item.id] || ""}
                                        onChange={(e) => setDimWidthMm((prev) => ({ ...prev, [item.id]: e.target.value }))}
                                        className="w-16 rounded border border-line bg-paper px-1.5 py-0.5 text-2xs font-mono text-ink"
                                      />
                                      <span className="text-muted">×</span>
                                      <input
                                        type="text"
                                        inputMode="decimal"
                                        placeholder="Height"
                                        value={dimHeightMm[item.id] || ""}
                                        onChange={(e) => setDimHeightMm((prev) => ({ ...prev, [item.id]: e.target.value }))}
                                        className="w-16 rounded border border-line bg-paper px-1.5 py-0.5 text-2xs font-mono text-ink"
                                      />
                                      <select
                                        value={dimUnits[item.id] || "mm"}
                                        onChange={(e) => setDimUnits((prev) => ({ ...prev, [item.id]: e.target.value as DimUnit }))}
                                        className="rounded border border-line bg-paper px-1 py-0.5 text-2xs font-bold text-muted font-mono"
                                      >
                                        <option value="mm">mm</option>
                                        <option value="cm">cm</option>
                                        <option value="m">m</option>
                                        <option value="ft">ft</option>
                                        <option value="in">in</option>
                                      </select>
                                    </div>
                                    {dimWidthMm[item.id] && dimHeightMm[item.id] && (() => {
                                      const u = dimUnits[item.id] || "mm";
                                      const wMm = dimensionToMm(dimWidthMm[item.id] || "0", u) || 0;
                                      const hMm = dimensionToMm(dimHeightMm[item.id] || "0", u) || 0;
                                      const sqmVal = (wMm * hMm) / 1_000_000;
                                      const applied = Math.max(1, Math.ceil(sqmVal));
                                      return (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEstimatorQuantities((prev) => ({ ...prev, [item.id]: applied }));
                                          }}
                                          className="rounded bg-action/10 border border-action/30 px-2 py-0.5 font-bold text-action hover:bg-action hover:text-on-action transition-colors cursor-pointer"
                                        >
                                          = {sqmVal.toFixed(2)} m² (Apply {applied})
                                        </button>
                                      );
                                    })()}
                                    <div className="flex items-center gap-1 ml-auto">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setDimWidthMm((prev) => ({ ...prev, [item.id]: "3000" }));
                                          setDimHeightMm((prev) => ({ ...prev, [item.id]: "600" }));
                                          setDimUnits((prev) => ({ ...prev, [item.id]: "mm" }));
                                        }}
                                        className="rounded border border-line px-1.5 py-0.5 text-3xs text-muted hover:text-action cursor-pointer"
                                      >
                                        3000×600
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setDimWidthMm((prev) => ({ ...prev, [item.id]: "2440" }));
                                          setDimHeightMm((prev) => ({ ...prev, [item.id]: "1220" }));
                                          setDimUnits((prev) => ({ ...prev, [item.id]: "mm" }));
                                        }}
                                        className="rounded border border-line px-1.5 py-0.5 text-3xs text-muted hover:text-action cursor-pointer"
                                      >
                                        8×4ft
                                      </button>
                                    </div>
                                    {item.sizeSpec && (
                                      <span className="text-muted font-mono">Spec: {item.sizeSpec}</span>
                                    )}
                                  </div>
                                )}

                                {/* Tiers guide chips */}
                                {item.tiers && item.tiers.length > 0 && (
                                  <div className="mt-2.5 pt-2 border-t border-line/40 flex flex-wrap items-center gap-1.5">
                                    <span className="text-2xs text-muted font-medium">Breaks:</span>
                                    {item.tiers.map((t, idx) => {
                                      const isApplied = currentQty >= t.minQty;
                                      return (
                                        <button
                                          key={idx}
                                          type="button"
                                          onClick={() =>
                                            setEstimatorQuantities((prev) => ({ ...prev, [item.id]: t.minQty }))
                                          }
                                          className={[
                                            "rounded px-2 py-0.5 text-2xs font-mono font-bold transition-all",
                                            isApplied
                                              ? "bg-emerald-600 text-white shadow-2xs"
                                              : "bg-paper border border-line text-muted hover:border-action/40 hover:text-ink",
                                          ].join(" ")}
                                        >
                                          {t.minQty}+ {item.unit} → {formatCurrency(t.rateCents, ws?.company.currencyCode, ws?.company.currencySymbol)}
                                        </button>
                                      );
                                    })}
                                    {hasDiscount && (
                                      <span className="text-2xs text-emerald-600 font-bold ml-auto">
                                        ✓ Active Tier: {formatCurrency(activeRate, ws?.company.currencyCode, ws?.company.currencySymbol)}/{item.unit}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Estimator Summary & Quote Drafter Card */}
            <div className="space-y-4">
              <div className="sticky top-20 rounded-2xl border-2 border-action/40 bg-card p-5 shadow-lg space-y-4">
                <div className="flex items-center gap-2">
                  <span className="text-xl">🧾</span>
                  <h3 className="font-display text-base font-black text-ink">Estimate Calculation</h3>
                </div>

                {estimatorItems.length === 0 ? (
                  <p className="text-xs text-muted py-6 text-center">
                    Enter quantities on the left to see live tier pricing and draft an official quote.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                      {estimatorItems.map(({ item, qty, effectiveRate, lineTotal, savings, isTierApplied }) => (
                        <div key={item.id} className="rounded-lg border border-line bg-paper/50 p-2.5 text-xs">
                          <div className="flex justify-between font-semibold text-ink">
                            <span>{item.name}</span>
                            <span className="font-mono">{formatCurrency(lineTotal, ws?.company.currencyCode, ws?.company.currencySymbol)}</span>
                          </div>
                          <div className="flex justify-between text-2xs text-muted mt-0.5">
                            <span>
                              {qty} {item.unit} @ {formatCurrency(effectiveRate, ws?.company.currencyCode, ws?.company.currencySymbol)}
                            </span>
                            {isTierApplied && (
                              <span className="text-emerald-600 font-bold">Saved {formatCurrency(savings, ws?.company.currencyCode, ws?.company.currencySymbol)}</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-line space-y-1.5 text-xs">
                      <div className="flex justify-between text-muted">
                        <span>Subtotal (ex VAT):</span>
                        <span className="font-mono font-bold text-ink">{formatCurrency(grandSubtotalCents, ws?.company.currencyCode, ws?.company.currencySymbol)}</span>
                      </div>
                      {grandSavingsCents > 0 && (
                        <div className="flex justify-between text-emerald-600 font-semibold">
                          <span>Volume Discount Savings:</span>
                          <span className="font-mono">− {formatCurrency(grandSavingsCents, ws?.company.currencyCode, ws?.company.currencySymbol)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-muted">
                        <span>VAT (16%):</span>
                        <span className="font-mono">{formatCurrency(grandVatCents, ws?.company.currencyCode, ws?.company.currencySymbol)}</span>
                      </div>
                      <div className="pt-2 border-t border-line flex justify-between font-display text-sm font-black text-ink">
                        <span>Grand Total:</span>
                        <span className="font-mono text-action text-base">{formatCurrency(grandTotalCents, ws?.company.currencyCode, ws?.company.currencySymbol)}</span>
                      </div>

                      {isBossOrAdmin && grandCostCents > 0 && (
                        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-2.5 space-y-1 text-2xs">
                          <div className="flex justify-between text-muted">
                            <span>Est. Production Floor Cost:</span>
                            <span className="font-mono font-medium text-ink">{formatCurrency(grandCostCents, ws?.company.currencyCode, ws?.company.currencySymbol)}</span>
                          </div>
                          <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-bold">
                            <span>Est. Gross Margin:</span>
                            <span className="font-mono">+{formatCurrency(grandProfitCents, ws?.company.currencyCode, ws?.company.currencySymbol)} ({grandMarginPct}%)</span>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-line/80 space-y-2">
                      <div className="rounded-xl border border-line bg-paper/60 p-2.5 space-y-1.5">
                        <label className="text-[11px] font-bold text-muted flex items-center justify-between">
                          <span>Recipient Client:</span>
                          {card.clientId && <span className="text-2xs text-action font-semibold">Tied to SLA</span>}
                        </label>
                        {card.clientId ? (
                          <div className="flex items-center justify-between text-xs font-semibold text-ink">
                            <span>{card.clientName || "Contract SLA Client"}</span>
                            <span className="text-2xs rounded bg-action/10 px-1.5 py-0.5 text-action font-mono">Linked</span>
                          </div>
                        ) : (
                          <Select
                            value={estimatorClientId}
                            onChange={(e) => setEstimatorClientId(e.target.value)}
                            className="w-full text-xs"
                          >
                            <option value="">— Select Target Client for Quote —</option>
                            {clients.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </Select>
                        )}
                      </div>

                      {canWriteQuotes && <Button
                        variant="gold"
                        onClick={() => void handleDraftQuote()}
                        disabled={draftingQuote}
                        className="w-full py-3 text-xs font-black shadow-md flex items-center justify-center gap-1.5"
                      >
                        <span>⚡ Draft Official Quotation from Rate Card</span>
                      </Button>}
                      {canWriteQuotes && <p className="text-[11px] text-center text-muted">
                        Creates a quote with these exact lines and locked tier rates.
                      </p>}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      )}

      {/* ── Tab: Tariff Items & Volume Tier Matrix ── */}
      {activeTab === "matrix" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-ink">Tariff Items &amp; Products</h2>
              <p className="text-xs text-muted">
                {cardItems.length} active{categories.length > 0 && cardItems.length > 0 ? ` · ${categories.length} ${categories.length === 1 ? "category" : "categories"}` : ""}
              </p>
            </div>
            {canManagePricing && cardItems.length > 0 && (
              <div className="flex items-center gap-2">
                <Button variant="gold" onClick={() => startAddItem()} className="text-xs font-bold shadow-xs flex items-center gap-1.5">
                  <Plus className="size-4" />
                  <span>Add Item</span>
                </Button>
              </div>
            )}
          </div>

          {/* Inline Add / Edit Tariff Item Form — Distinct UX for Category Group vs Solo Item */}
          {canManagePricing && showInlineItemForm && (
            <div
              ref={itemFormRef}
              className={[
                "rounded-2xl p-5 shadow-md space-y-4 transition-all",
                itemFormMode === "group"
                  ? "border-2 border-action/40 bg-action/[0.03]"
                  : "border-2 border-action/40 bg-card",
              ].join(" ")}
            >
              {/* Group Name Header (Only when creating a new Category Group — mirrors Quotation Section Group) */}
              {itemFormMode === "group" && (
                <div className="rounded-xl border border-action/30 bg-card p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex size-6 items-center justify-center rounded-lg bg-action text-black font-black text-xs shrink-0">
                        §
                      </span>
                      <span className="text-xs font-black uppercase tracking-wider text-action">
                        New Category Group
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={cancelItemForm}
                      className="rounded-lg p-1 text-muted hover:text-ink hover:bg-muted/10 transition-colors cursor-pointer"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                  <Field label="Category / Section Group Name *">
                    <TextInput
                      value={newItemCategory}
                      onChange={(e) => setNewItemCategory(e.target.value)}
                      placeholder="e.g. Signage & 3D, Apparel & Uniforms, Large Format & Banners"
                      autoFocus
                    />
                  </Field>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted mr-1">Presets:</span>
                    {[
                      "Apparel & Uniforms",
                      "Signage & 3D",
                      "Large Format & Banners",
                      "Promotional Items",
                      "Vehicle Graphics",
                      "Print & Stationery",
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setNewItemCategory(preset)}
                        className={[
                          "rounded-lg border px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer",
                          newItemCategory === preset
                            ? "border-action bg-action/15 text-action"
                            : "border-line bg-background text-muted hover:text-ink",
                        ].join(" ")}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Item Form Container */}
              <div className={itemFormMode === "group" ? "rounded-xl border border-line bg-card p-4 space-y-4" : "space-y-4"}>
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-action/15 text-sm font-bold text-action">
                    {editingItemId ? "✏️" : itemFormMode === "solo" ? "📦" : "➕"}
                  </span>
                  <div>
                    <h4 className="font-display text-sm font-bold text-ink">
                      {editingItemId
                        ? "Edit Tariff Item"
                        : itemFormMode === "group"
                          ? "First Item in Category Group"
                          : itemFormMode === "group-add"
                            ? `Add Item to ${newItemCategory || "Category"}`
                            : "Add Solo / Standalone Item"}
                    </h4>
                    <p className="text-2xs text-muted">
                      {editingItemId
                        ? "Update rates, pricing dimensions, or volume tier breaks for this item."
                        : itemFormMode === "solo"
                          ? "Standalone product or service (not bundled under a category group)."
                          : "Define item specifications, pricing unit, and quantity break discounts."}
                    </p>
                  </div>
                </div>
                {itemFormMode !== "group" && (
                  <button
                    type="button"
                    onClick={cancelItemForm}
                    className="rounded-lg p-1 text-muted hover:text-ink hover:bg-muted/10 transition-colors cursor-pointer"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>

              {/* Pricing Type Selector (Chips) — mirrors Quotation */}
              <div>
                <p className="mb-1.5 text-2xs font-semibold uppercase tracking-wider text-muted">
                  Pricing Type &amp; Calculation Model
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {RATE_CARD_PRICING_TYPES.map((pt) => (
                    <button
                      key={pt.value}
                      type="button"
                      onClick={() => {
                        setNewItemPricingType(pt.value);
                        if (pt.value === "sqm") setNewItemUnit("m²");
                        else if (pt.value === "linear") setNewItemUnit("m");
                        else if (pt.value === "letter") setNewItemUnit("letters");
                        else if (pt.value === "lump") setNewItemUnit("lump");
                        else setNewItemUnit("pcs");
                      }}
                      className={[
                        "flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                        newItemPricingType === pt.value
                          ? "border-action/60 bg-action/10 text-action"
                          : "border-line/60 bg-background/50 text-muted hover:border-action/30 hover:text-ink",
                      ].join(" ")}
                    >
                      <span>{pt.icon}</span>
                      <span>{pt.label}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-[11px] text-muted/70">
                  {newItemPricingType === "sqm"
                    ? "Width × Height × Qty × rate per m²"
                    : newItemPricingType === "linear"
                      ? "Running length × Qty × rate per metre"
                      : newItemPricingType === "letter"
                        ? "Letters / characters × rate per character"
                        : newItemPricingType === "lump"
                          ? "Fixed package / lump sum rate"
                          : newItemPricingType === "apparel"
                            ? "Garments / uniforms × rate per piece"
                            : "Quantity × unit selling rate"}
                </p>
              </div>

              {/* Context-sensitive Dimensions / Specs — mirrors Quotation */}
              {newItemPricingType === "sqm" && (() => {
                const toMm = (v: string, u: "mm" | "m" | "cm" | "ft" | "in") => {
                  const n = parseFloat(v);
                  if (!Number.isFinite(n) || n <= 0) return 0;
                  if (u === "m") return n * 1000;
                  if (u === "cm") return n * 10;
                  if (u === "ft") return n * 304.8;
                  if (u === "in") return n * 25.4;
                  return n;
                };
                const wMm = toMm(rcDimW, rcDimWUnit);
                const hMm = toMm(rcDimH, rcDimHUnit);
                const areaM2 = wMm > 0 && hMm > 0 ? (wMm * hMm) / 1_000_000 : null;
                const syncAreaSpec = (w: string, h: string, wu: typeof rcDimWUnit, hu: typeof rcDimHUnit) => {
                  if (w && h) setNewItemSizeSpec(`${w}${wu} × ${h}${hu}`);
                };
                const RC_SQM_PRESETS = [
                  { label: "8×4 ft Sheet (2440×1220 mm)", w: "2440", h: "1220", wu: "mm" as const, hu: "mm" as const },
                  { label: "10×6.7 ft (3050×2050 mm)", w: "3050", h: "2050", wu: "mm" as const, hu: "mm" as const },
                  { label: "Fascia 3000×600 mm", w: "3000", h: "600", wu: "mm" as const, hu: "mm" as const },
                  { label: "Fascia 6000×1000 mm", w: "6000", h: "1000", wu: "mm" as const, hu: "mm" as const },
                  { label: "Standard Board 1200×600 mm", w: "1200", h: "600", wu: "mm" as const, hu: "mm" as const },
                  { label: "Roll-up 850×2000 mm", w: "850", h: "2000", wu: "mm" as const, hu: "mm" as const },
                  { label: "Teardrop 1×3 m", w: "1", h: "3", wu: "m" as const, hu: "m" as const },
                  { label: "1×1 m (1 m²)", w: "1", h: "1", wu: "m" as const, hu: "m" as const },
                ];
                return (
                  <div className="rounded-xl border border-line/60 bg-background/50 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                        <span className="text-action">📐</span> Standard Dimensions (Width × Height)
                      </p>
                      {areaM2 != null && (
                        <span className="rounded-lg bg-action/10 px-2.5 py-0.5 text-xs font-bold text-action border border-action/20 font-mono">
                          = {areaM2.toFixed(2)} m²
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-end gap-2.5">
                      <div>
                        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted">Width</label>
                        <div className="flex items-center gap-1">
                          <TextInput
                            value={rcDimW}
                            inputMode="decimal"
                            placeholder="e.g. 2440"
                            onChange={(e) => {
                              setRcDimW(e.target.value);
                              syncAreaSpec(e.target.value, rcDimH, rcDimWUnit, rcDimHUnit);
                            }}
                            className="w-24"
                          />
                          <Select
                            value={rcDimWUnit}
                            onChange={(e) => {
                              const u = e.target.value as typeof rcDimWUnit;
                              setRcDimWUnit(u);
                              syncAreaSpec(rcDimW, rcDimH, u, rcDimHUnit);
                            }}
                            className="w-16 text-xs"
                          >
                            {["mm", "m", "cm", "ft", "in"].map((u) => <option key={u} value={u}>{u}</option>)}
                          </Select>
                        </div>
                      </div>
                      <span className="pb-2 text-muted font-black text-sm">×</span>
                      <div>
                        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted">Height</label>
                        <div className="flex items-center gap-1">
                          <TextInput
                            value={rcDimH}
                            inputMode="decimal"
                            placeholder="e.g. 1220"
                            onChange={(e) => {
                              setRcDimH(e.target.value);
                              syncAreaSpec(rcDimW, e.target.value, rcDimWUnit, rcDimHUnit);
                            }}
                            className="w-24"
                          />
                          <Select
                            value={rcDimHUnit}
                            onChange={(e) => {
                              const u = e.target.value as typeof rcDimHUnit;
                              setRcDimHUnit(u);
                              syncAreaSpec(rcDimW, rcDimH, rcDimWUnit, u);
                            }}
                            className="w-16 text-xs"
                          >
                            {["mm", "m", "cm", "ft", "in"].map((u) => <option key={u} value={u}>{u}</option>)}
                          </Select>
                        </div>
                      </div>
                    </div>
                    <div className="pt-1.5 border-t border-line/40 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted/80 mr-0.5">Quick Sizes:</span>
                      {RC_SQM_PRESETS.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => {
                            setRcDimW(p.w);
                            setRcDimH(p.h);
                            setRcDimWUnit(p.wu);
                            setRcDimHUnit(p.hu);
                            setNewItemSizeSpec(`${p.w}${p.wu} × ${p.h}${p.hu}`);
                          }}
                          className="rounded-lg border border-line/60 bg-card px-2 py-0.5 text-[11px] font-medium text-muted hover:border-action/40 hover:text-action transition-all cursor-pointer"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {newItemPricingType === "linear" && (() => {
                const RC_LINEAR_PRESETS = [
                  { label: "1 m Run", len: "1", unit: "m" as const },
                  { label: "3 m (10 ft)", len: "3", unit: "m" as const },
                  { label: "6 m RHS Steel Pipe", len: "6", unit: "m" as const },
                  { label: "12 m Full LED Roll", len: "12", unit: "m" as const },
                  { label: "25 m Cable / Flex Reel", len: "25", unit: "m" as const },
                ];
                return (
                  <div className="rounded-xl border border-line/60 bg-background/50 p-3 space-y-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                      <span className="text-action">📏</span> Standard Running Length
                    </p>
                    <div className="flex flex-wrap items-end gap-2.5">
                      <div>
                        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted">Length</label>
                        <div className="flex items-center gap-1">
                          <TextInput
                            value={rcDimLen}
                            inputMode="decimal"
                            placeholder="e.g. 6"
                            onChange={(e) => {
                              setRcDimLen(e.target.value);
                              if (e.target.value) setNewItemSizeSpec(`${e.target.value}${rcDimLenUnit} run`);
                            }}
                            className="w-24"
                          />
                          <Select
                            value={rcDimLenUnit}
                            onChange={(e) => {
                              const u = e.target.value as typeof rcDimLenUnit;
                              setRcDimLenUnit(u);
                              if (rcDimLen) setNewItemSizeSpec(`${rcDimLen}${u} run`);
                            }}
                            className="w-16 text-xs"
                          >
                            {["m", "mm", "cm", "ft", "in"].map((u) => <option key={u} value={u}>{u}</option>)}
                          </Select>
                        </div>
                      </div>
                    </div>
                    <div className="pt-1.5 border-t border-line/40 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted/80 mr-0.5">Quick Runs:</span>
                      {RC_LINEAR_PRESETS.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => {
                            setRcDimLen(p.len);
                            setRcDimLenUnit(p.unit);
                            setNewItemSizeSpec(`${p.len}${p.unit} run`);
                          }}
                          className="rounded-lg border border-line/60 bg-card px-2 py-0.5 text-[11px] font-medium text-muted hover:border-action/40 hover:text-action transition-all cursor-pointer"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {newItemPricingType === "letter" && (
                <div className="rounded-xl border border-line/60 bg-background/50 p-3 flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Standard Letter Height:</span>
                  {["150mm height", "200mm height", "300mm height", "450mm height", "600mm height"].map((hSpec) => (
                    <button
                      key={hSpec}
                      type="button"
                      onClick={() => setNewItemSizeSpec(hSpec)}
                      className={[
                        "rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-all cursor-pointer",
                        newItemSizeSpec === hSpec
                          ? "border-action bg-action/15 text-action font-bold"
                          : "border-line/60 bg-card text-muted hover:border-action/40 hover:text-action",
                      ].join(" ")}
                    >
                      {hSpec}
                    </button>
                  ))}
                </div>
              )}

              <div className={itemFormMode === "edit" ? "grid gap-3 sm:grid-cols-2" : "grid gap-3"}>
                <Field label="Item Name *">
                  <TextInput
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    placeholder="e.g. Heavyweight Pique Cotton Polo Shirt or 3D Backlit Acrylic Letters"
                    autoFocus={itemFormMode !== "group"}
                  />
                </Field>

                {itemFormMode === "edit" && (
                  <Field label="Category *">
                    <div className="flex gap-2">
                      <TextInput
                        value={newItemCategory}
                        onChange={(e) => setNewItemCategory(e.target.value)}
                        placeholder="e.g. Apparel & Uniforms, Signage & 3D, Large Format"
                      />
                      <Select
                        className="w-28 text-xs shrink-0"
                        value=""
                        onChange={(e) => {
                          if (e.target.value) setNewItemCategory(e.target.value);
                        }}
                      >
                        <option value="">Presets…</option>
                        <option value="Apparel & Uniforms">Apparel & Uniforms</option>
                        <option value="Signage & 3D">Signage & 3D</option>
                        <option value="Large Format & Banners">Large Format & Banners</option>
                        <option value="Promotional Items">Promotional Items</option>
                        <option value="Vehicle Graphics">Vehicle Graphics</option>
                        <option value="Print & Stationery">Print & Stationery</option>
                      </Select>
                    </div>
                  </Field>
                )}
              </div>

              <div className={newItemPricingType === "sqm" || newItemPricingType === "linear" ? (isBossOrAdmin ? "grid gap-3 sm:grid-cols-3" : "grid gap-3 sm:grid-cols-2") : (isBossOrAdmin ? "grid gap-3 sm:grid-cols-4" : "grid gap-3 sm:grid-cols-3")}>
                <Field label="Pricing Unit *">
                  <Select
                    value={newItemUnit}
                    onChange={(e) => setNewItemUnit(e.target.value)}
                  >
                    {(newItemPricingType === "sqm"
                      ? [
                          { unit: "m²", label: "Square Metres (m²)" },
                          { unit: "sheets", label: "Sheets (8×4 ft / Full)" },
                          { unit: "panels", label: "Panels" },
                          { unit: "sqft", label: "Square Feet (sqft)" },
                        ]
                      : newItemPricingType === "linear"
                        ? [
                            { unit: "m", label: "Metres (m)" },
                            { unit: "lm", label: "Linear Metres (lm)" },
                            { unit: "ft", label: "Feet (ft)" },
                            { unit: "rods", label: "Lengths / Rods" },
                          ]
                        : newItemPricingType === "letter"
                          ? [
                              { unit: "letters", label: "Letters" },
                              { unit: "characters", label: "Characters" },
                              { unit: "words", label: "Words" },
                            ]
                          : newItemPricingType === "lump"
                            ? [
                                { unit: "lump", label: "Lump Sum" },
                                { unit: "job", label: "Job / Package" },
                                { unit: "lots", label: "Lots" },
                                { unit: "hrs", label: "Hours (hrs)" },
                              ]
                            : newItemPricingType === "apparel"
                              ? [
                                  { unit: "pcs", label: "Pieces (pcs)" },
                                  { unit: "sets", label: "Sets" },
                                  { unit: "doz", label: "Dozens (doz)" },
                                  { unit: "pairs", label: "Pairs" },
                                ]
                              : [
                                  { unit: "pcs", label: "Pieces (pcs)" },
                                  { unit: "sets", label: "Sets" },
                                  { unit: "units", label: "Units" },
                                  { unit: "pairs", label: "Pairs" },
                                  { unit: "boxes", label: "Boxes" },
                                  { unit: "rolls", label: "Rolls" },
                                  { unit: "kg", label: "Kilograms (kg)" },
                                ]
                    ).map((opt) => (
                      <option key={opt.unit} value={opt.unit}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field
                  label={
                    newItemPricingType === "sqm"
                      ? `Rate per ${newItemUnit} (${ws?.company.currencyCode ?? "KES"}) *`
                      : newItemPricingType === "linear"
                        ? `Rate per ${newItemUnit} (${ws?.company.currencyCode ?? "KES"}) *`
                        : newItemPricingType === "letter"
                          ? `Rate per Letter (${ws?.company.currencyCode ?? "KES"}) *`
                          : newItemPricingType === "lump"
                            ? `Lump Sum Rate (${ws?.company.currencyCode ?? "KES"}) *`
                            : `Selling Rate / ${newItemUnit} (${ws?.company.currencyCode ?? "KES"}) *`
                  }
                >
                  <TextInput
                    value={newItemRate}
                    onChange={(e) => setNewItemRate(e.target.value)}
                    placeholder="e.g. 850 or 2,500"
                    inputMode="decimal"
                  />
                </Field>

                {canViewCosts && (
                  <Field label={`Floor Cost (${ws?.company.currencyCode ?? "KES"}) (internal)`}>
                    <TextInput
                      value={newItemFloorCost}
                      onChange={(e) => setNewItemFloorCost(e.target.value)}
                      disabled={!canEditCosts}
                      placeholder="e.g. 550"
                      inputMode="decimal"
                    />
                  </Field>
                )}

                {newItemPricingType !== "sqm" && newItemPricingType !== "linear" && (
                  <Field
                    label={
                      newItemPricingType === "apparel"
                        ? "Fabric / GSM / Sizes (optional)"
                        : "Size / Material Spec (optional)"
                    }
                  >
                    <TextInput
                      value={newItemSizeSpec}
                      onChange={(e) => setNewItemSizeSpec(e.target.value)}
                      placeholder={
                        newItemPricingType === "apparel"
                          ? "e.g. 220gsm Pique Cotton, S–XXL"
                          : "e.g. 3mm Acrylic, A4, 300gsm"
                      }
                    />
                  </Field>
                )}
              </div>

              <Field label="Description / Variant (printed on quote)">
                <TextInput
                  value={newItemDescription}
                  onChange={(e) => setNewItemDescription(e.target.value)}
                  placeholder="e.g. Red / XL / Includes 1-position chest embroidery"
                />
              </Field>

              {/* Material Costing */}
              <div className="rounded-xl border border-line bg-paper/60 p-3 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowItemBom((prev) => !prev)}
                      className={[
                        "flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition-all cursor-pointer border",
                        newItemBreakdown.length > 0 || showItemBom
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "border-line text-muted hover:border-action/40 hover:text-ink",
                      ].join(" ")}
                    >
                      <span>🧩</span>
                      <span>{showItemBom ? "Hide Material Costing" : "+ Add Material Costing"}</span>
                      {newItemBreakdown.length > 0 && (
                        <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.2 text-2xs font-extrabold text-emerald-700 dark:text-emerald-400">
                          {newItemBreakdown.length}
                        </span>
                      )}
                    </button>
                    <span className="text-2xs text-muted">
                      {newItemBreakdown.length > 0
                        ? `Costing Subtotal: ${formatCurrency(newItemBreakdown.reduce((acc, i) => acc + i.qty * i.unitPriceCents, 0), ws?.company.currencyCode, ws?.company.currencySymbol)}`
                        : "Internal recipe — calculates Floor Cost & carries into Detailed Quotes"}
                    </span>
                  </div>

                  {newItemBreakdown.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const sumCents = newItemBreakdown.reduce((acc, i) => acc + i.qty * i.unitPriceCents, 0);
                          setNewItemRate((sumCents / 100).toString());
                        }}
                        className="rounded-lg bg-action px-2 py-1 text-2xs font-bold text-on-action hover:bg-action/90 shadow-2xs transition-transform active:scale-95 cursor-pointer"
                        title="Sync selling rate to component breakdown total"
                      >
                        ✨ Set Selling Rate
                      </button>
                      {canEditCosts && (
                        <button
                          type="button"
                          onClick={() => {
                            const sumCents = newItemBreakdown.reduce((acc, i) => acc + i.qty * i.unitPriceCents, 0);
                            setNewItemFloorCost((sumCents / 100).toString());
                          }}
                          className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-2xs font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 transition-all cursor-pointer"
                          title="Sync floor cost to component breakdown total"
                        >
                          ✨ Set Floor Cost
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {(showItemBom || newItemBreakdown.length > 0) && (
                  <div className="space-y-2.5 pt-1 border-t border-line/50">
                    {/* Material quick preset chips */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-2xs font-semibold text-muted">Quick Presets:</span>
                      {[
                        { name: "Perspex / Acrylic Sheet", unit: "sheet", defaultPrice: 3600 },
                        { name: "Celluka / Foam Board", unit: "sheet", defaultPrice: 1200 },
                        { name: "Vinyl / UV Printing", unit: "m²", defaultPrice: 1500 },
                        { name: "Laser / CNC Cutting", unit: "job", defaultPrice: 1200 },
                        { name: "LED Module Lights", unit: "set", defaultPrice: 1200 },
                        { name: "Power Supply / Transformer", unit: "pcs", defaultPrice: 1500 },
                        { name: "F2 Contact Adhesive", unit: "tin", defaultPrice: 500 },
                        { name: "Insulation Tape / Foam", unit: "roll", defaultPrice: 300 },
                        { name: "Cabling & Wire", unit: "roll", defaultPrice: 800 },
                        { name: "Steel / RHS Frame", unit: "pcs", defaultPrice: 2500 },
                        { name: "Fabrication Labor", unit: "job", defaultPrice: 1500 },
                        { name: "Site Installation & Rigging", unit: "job", defaultPrice: 2000 },
                      ].map((preset) => (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => {
                            setNewItemBreakdown((prev) => [
                              ...prev,
                              {
                                id: crypto.randomUUID(),
                                name: preset.name,
                                qty: 1,
                                unit: preset.unit,
                                unitPriceCents: preset.defaultPrice * 100,
                              },
                            ]);
                          }}
                          className="rounded-full border border-line bg-card px-2 py-0.5 text-2xs font-medium text-muted hover:border-action/40 hover:text-action hover:bg-action/5 transition-all cursor-pointer"
                        >
                          + {preset.name.split("/")[0]?.trim()}
                        </button>
                      ))}
                    </div>

                    {/* Component rows */}
                    <div className="space-y-1.5">
                      {newItemBreakdown.map((bItem, bIdx) => (
                        <div key={bItem.id || bIdx} className="flex flex-wrap sm:flex-nowrap items-center gap-2 rounded-lg border border-line bg-card p-2 text-xs">
                          <span className="text-action font-bold">★</span>
                          <input
                            type="text"
                            value={bItem.name}
                            placeholder="Material / Step"
                            onChange={(e) => {
                              const val = e.target.value;
                              setNewItemBreakdown((prev) =>
                                prev.map((item, i) => (i === bIdx ? { ...item, name: val } : item))
                              );
                            }}
                            className="flex-1 min-w-32 rounded border border-line bg-paper px-2 py-1 text-xs text-ink"
                          />
                          <div className="w-16">
                            <input
                              type="number"
                              value={bItem.qty}
                              min={0}
                              placeholder="Qty"
                              onChange={(e) => {
                                const val = Math.max(0, parseFloat(e.target.value) || 0);
                                setNewItemBreakdown((prev) =>
                                  prev.map((item, i) => (i === bIdx ? { ...item, qty: val } : item))
                                );
                              }}
                              className="w-full rounded border border-line bg-paper px-2 py-1 text-xs text-ink text-center"
                            />
                          </div>
                          <div className="w-20">
                            <input
                              type="text"
                              value={bItem.unit}
                              placeholder="Unit"
                              onChange={(e) => {
                                const val = e.target.value;
                                setNewItemBreakdown((prev) =>
                                  prev.map((item, i) => (i === bIdx ? { ...item, unit: val } : item))
                                );
                              }}
                              className="w-full rounded border border-line bg-paper px-2 py-1 text-xs text-ink text-center"
                            />
                          </div>
                          <div className="w-28 flex items-center gap-1">
                            <span className="text-muted text-2xs">{ws?.company.currencyCode ?? "KES"}</span>
                            <input
                              type="text"
                              value={bItem.unitPriceCents > 0 ? (bItem.unitPriceCents / 100).toString() : ""}
                              placeholder="0.00"
                              inputMode="decimal"
                              onChange={(e) => {
                                const val = Math.round((parseFloat(e.target.value) || 0) * 100);
                                setNewItemBreakdown((prev) =>
                                  prev.map((item, i) => (i === bIdx ? { ...item, unitPriceCents: val } : item))
                                );
                              }}
                              className="w-full rounded border border-line bg-paper px-2 py-1 text-xs font-mono text-ink text-right"
                            />
                          </div>
                          <div className="w-24 text-right font-mono font-bold text-ink">
                            {formatCurrency(bItem.qty * bItem.unitPriceCents, ws?.company.currencyCode, ws?.company.currencySymbol)}
                          </div>
                          <button
                            type="button"
                            onClick={() => setNewItemBreakdown((prev) => prev.filter((_, i) => i !== bIdx))}
                            className="text-muted hover:text-danger p-1 text-xs font-bold cursor-pointer"
                            title="Remove component"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setNewItemBreakdown((prev) => [
                            ...prev,
                            { id: crypto.randomUUID(), name: "", qty: 1, unit: "pcs", unitPriceCents: 0 },
                          ])
                        }
                        className="rounded-lg border border-line bg-paper px-2.5 py-1 text-2xs font-bold text-action hover:bg-action/10 hover:border-action/40 transition-all cursor-pointer"
                      >
                        + Add Material / Step
                      </button>

                      {newItemBreakdown.length > 0 && (
                        <span className="text-xs font-semibold text-muted">
                          Costing Subtotal: <strong className="text-ink font-mono font-bold">{formatCurrency(newItemBreakdown.reduce((acc, i) => acc + i.qty * i.unitPriceCents, 0), ws?.company.currencyCode, ws?.company.currencySymbol)}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Optional Advanced Tariff Options (MOQ, Lead Time, Volume Tiers) */}
              <details className="rounded-xl border border-line bg-paper/40 p-3" open={newItemTiers.length > 0 || Number(newItemMoq) > 1 || Boolean(newItemLeadTime)}>
                <summary className="flex items-center justify-between text-xs font-semibold text-muted cursor-pointer hover:text-ink select-none">
                  <span>⚙️ Advanced Tariff Options (MOQ, Lead Time &amp; Volume Tiers)</span>
                  <span className="text-[11px] text-muted">
                    {newItemTiers.length > 0 ? `${newItemTiers.length} tier${newItemTiers.length > 1 ? "s" : ""}` : "Optional"}
                  </span>
                </summary>
                <div className="mt-3 space-y-3 border-t border-line/50 pt-3">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Min Order Qty (MOQ)">
                      <TextInput
                        type="number"
                        value={newItemMoq}
                        onChange={(e) => setNewItemMoq(e.target.value)}
                        placeholder="1"
                      />
                    </Field>
                    <Field label="Lead Time (days)">
                      <TextInput
                        type="number"
                        value={newItemLeadTime}
                        onChange={(e) => setNewItemLeadTime(e.target.value)}
                        placeholder="e.g. 3"
                      />
                    </Field>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-ink">Volume Discount Tier Breaks</p>
                        <p className="text-2xs text-muted">
                          Tiered rates for larger batches (e.g. 50+ pcs, 200+ pcs).
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setNewItemTiers((prev) => [...prev, { minQty: 50, rate: "" }])}
                        className="text-2xs font-bold flex items-center gap-1"
                      >
                        <Plus className="size-3" />
                        <span>Add Tier Break</span>
                      </Button>
                    </div>

                    {newItemTiers.length === 0 ? (
                      <p className="text-2xs text-muted italic">No volume breaks configured (flat rate for all quantities).</p>
                    ) : (
                      <div className="space-y-2">
                        {newItemTiers.map((tier, idx) => {
                          const baseCents = parseKes(newItemRate) || 0;
                          const tierCents = parseKes(tier.rate) || 0;
                          const discPct = baseCents > 0 && tierCents > 0 && tierCents < baseCents
                            ? Math.round(((baseCents - tierCents) / baseCents) * 100)
                            : null;
                          return (
                            <div key={idx} className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="text-muted w-14 text-2xs font-semibold">Batch ≥</span>
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  value={tier.minQty}
                                  min={2}
                                  onChange={(e) => {
                                    const val = parseInt(e.target.value) || 2;
                                    setNewItemTiers((prev) =>
                                      prev.map((t, i) => (i === idx ? { ...t, minQty: val } : t))
                                    );
                                  }}
                                  className="w-20 rounded-lg border border-line bg-card px-2 py-1 text-xs font-mono text-ink text-center"
                                />
                                <span className="text-muted text-2xs font-mono">{newItemUnit || "pcs"}</span>
                              </div>
                              <span className="text-muted">→</span>
                              <div className="flex items-center gap-1">
                                <span className="text-muted text-2xs">{ws?.company.currencyCode ?? "KES"}</span>
                                <input
                                  type="text"
                                  value={tier.rate}
                                  placeholder="Discount rate"
                                  inputMode="decimal"
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setNewItemTiers((prev) =>
                                      prev.map((t, i) => (i === idx ? { ...t, rate: val } : t))
                                    );
                                  }}
                                  className="w-28 rounded-lg border border-line bg-card px-2 py-1 text-xs font-mono font-bold text-ink"
                                />
                              </div>
                              {discPct !== null && (
                                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                  -{discPct}%
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => setNewItemTiers((prev) => prev.filter((_, i) => i !== idx))}
                                className="text-muted hover:text-danger text-xs p-1 cursor-pointer"
                                title="Remove tier"
                              >
                                ✕
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </details>
              </div>
              {(itemFormMode === "group" || itemFormMode === "group-add") && (
                <div className="pt-1 flex items-center justify-center border-t border-action/20">
                  <button
                    type="button"
                    onClick={() => {
                      if (newItemName.trim() && (parseKes(newItemRate) || 0) > 0) {
                        const targetCat = newItemCategory.trim() || "General";
                        void handleSaveItem().then(() => startAddItem(targetCat, "group-add"));
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold text-muted hover:text-action hover:bg-action/10 transition-all cursor-pointer"
                    title="Save this item and add another to this group"
                  >
                    <span>+ Add item to this package</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Always show bottom Section Group vs Solo continuation bar below active form when no items exist yet */}
          {cardItems.length === 0 && showInlineItemForm && (
            <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => startAddItem("", "group")}
                className="w-full sm:flex-1 flex items-center justify-center gap-2 rounded-xl border border-dashed border-action/60 bg-action/5 hover:bg-action/15 py-2.5 px-4 text-xs font-extrabold text-action transition-all cursor-pointer shadow-2xs"
              >
                <span>📑</span>
                <span>+ Add Deliverable Section Group</span>
              </button>
              <button
                type="button"
                onClick={() => startAddItem("General", "solo")}
                className="w-full sm:flex-1 flex items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-card hover:border-action/40 hover:text-ink py-2.5 px-4 text-xs font-bold text-muted transition-all cursor-pointer shadow-2xs"
              >
                <span>📦</span>
                <span>+ Add Solo / Standalone Item</span>
              </button>
            </div>
          )}

          {cardItems.length === 0 ? (
            showInlineItemForm ? null : (
            /* ── Empty state: clean chooser directly matching Quotation UI ── */
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl border-2 border-action/40 bg-action/[0.04] p-4 sm:p-5 shadow-xs">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-xl bg-action text-black text-base font-black shrink-0 shadow-2xs">
                  ⚡
                </span>
                <div>
                  <p className="text-sm font-extrabold text-ink">
                    Add Items or Category Tariff:
                  </p>
                  <p className="text-xs text-muted">
                    Choose <strong>Category Group</strong> to bundle items by category, <strong>Solo Item</strong> for individual products, or <strong>Import Excel</strong> spreadsheet.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => startAddItem("", "group")}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl bg-action text-black font-black px-4 py-2.5 text-xs hover:bg-action/90 shadow-2xs transition-all cursor-pointer"
                >
                  <span>📑</span>
                  <span>+ Category Group</span>
                </button>
                <button
                  type="button"
                  onClick={() => startAddItem("General", "solo")}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl border border-line bg-card text-ink font-bold px-4 py-2.5 text-xs hover:border-action/50 transition-all cursor-pointer shadow-2xs"
                >
                  <span>📦</span>
                  <span>+ Solo / Standalone Item</span>
                </button>
                <button
                  type="button"
                  onClick={() => setImportModalOpen(true)}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl border border-line bg-card text-ink font-bold px-4 py-2.5 text-xs hover:border-action/50 transition-all cursor-pointer shadow-2xs"
                >
                  <FileSpreadsheet className="size-3.5 text-action" />
                  <span>Import Excel (.xlsx)</span>
                </button>
              </div>
            </div>
            )
          ) : (
            /* ── Items exist: Category Group Cards ── */
            <div className="space-y-4">
              {categories.map((cat, catIdx) => {
                const catItems = cardItems.filter((i) => (i.category || "General") === cat);
                const catSubtotal = catItems.reduce((acc, i) => acc + i.baseRateCents, 0);
                const isSoloBucket = cat === "General";
                return (
                  <div
                    key={cat || `solo-${catIdx}`}
                    className={
                      isSoloBucket
                        ? "space-y-2.5"
                        : "rounded-2xl border-2 border-action/30 bg-action/[0.03] p-3.5 sm:p-5 space-y-3 shadow-xs"
                    }
                  >
                    {/* Category Group Header (hidden for Solo / General items) */}
                    {!isSoloBucket && (
                    <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-action/20">
                      <span className="flex size-6 items-center justify-center rounded-lg bg-action text-black font-black text-xs shrink-0 shadow-2xs">
                        §
                      </span>
                      <span className="text-xs font-black uppercase tracking-wider text-action">
                        {cat}
                      </span>
                      <span className="rounded-full bg-action/15 px-2 py-0.5 text-[10px] font-bold text-action">
                        {catItems.length} {catItems.length === 1 ? "item" : "items"}
                      </span>
                      {catSubtotal > 0 && catItems.length > 0 && (
                        <span className="text-xs font-bold text-action bg-card rounded-lg px-2.5 py-1 border border-action/30 shadow-2xs font-mono">
                          avg {formatCurrency(Math.round(catSubtotal / catItems.length), ws?.company.currencyCode, ws?.company.currencySymbol)}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => startAddItem(cat, "group-add")}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-muted hover:text-action hover:bg-action/10 transition-all cursor-pointer"
                      >
                        <span>+ Add item to this group</span>
                      </button>
                    </div>
                    )}

                    {/* Item Cards inside category */}
                    <div className="grid gap-2.5">
                      {catItems.map((item) => {
                        const pricingIcon = item.pricingType === "sqm" ? "📐" : item.pricingType === "linear" ? "📏" : item.pricingType === "letter" ? "🔤" : item.pricingType === "lump" ? "💰" : item.pricingType === "apparel" ? "👕" : "📦";
                        const marginPct = item.baseRateCents && item.floorCostCents && item.floorCostCents > 0
                          ? Math.round(((item.baseRateCents - item.floorCostCents) / item.baseRateCents) * 100)
                          : null;
                        return (
                          <div
                            key={item.id}
                            className="rounded-xl border border-line bg-card shadow-2xs hover:border-action/30 transition-all"
                          >
                            {/* Item Card Header */}
                            <div className="flex items-start justify-between gap-2 border-b border-line/50 px-4 py-3">
                              <div className="flex items-start gap-2.5 flex-1 min-w-0">
                                <span className="text-base mt-0.5 shrink-0">{pricingIcon}</span>
                                <div className="flex-1 min-w-0">
                                  <p className="font-semibold text-ink text-sm leading-tight">{item.name}</p>
                                  {item.description && (
                                    <p className="text-2xs text-muted mt-0.5 line-clamp-1">{item.description}</p>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                                  {item.sizeSpec && (
                                    <span className="rounded bg-muted/15 px-1.5 py-0.5 text-2xs font-mono text-muted">
                                      {item.sizeSpec}
                                    </span>
                                  )}
                                  <span className="rounded-full bg-action/10 border border-action/20 px-2 py-0.5 text-[10px] font-bold text-action font-mono">
                                    {item.unit}
                                  </span>
                                  <span className="font-mono font-black text-action text-sm">{formatCurrency(item.baseRateCents, ws?.company.currencyCode, ws?.company.currencySymbol)}</span>
                                </div>
                              </div>
                              {canManagePricing && <div className="flex items-center gap-1 shrink-0 mt-0.5">
                                <button
                                  type="button"
                                  onClick={() => startEditItem(item)}
                                  className="rounded-lg p-1.5 text-muted hover:text-action hover:bg-action/10 transition-colors cursor-pointer"
                                  title="Edit item"
                                >
                                  <Pencil className="size-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteItem(item.id)}
                                  className="rounded-lg p-1.5 text-muted hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-colors cursor-pointer"
                                  title="Remove item"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              </div>}
                            </div>

                            {/* Item details row: tiers, BOM, margin, MOQ */}
                            {((item.tiers && item.tiers.length > 0) || (item.breakdownItems && item.breakdownItems.length > 0) || (item.minOrderQty ?? 1) > 1 || item.leadTimeDays || (isBossOrAdmin && marginPct !== null)) && (
                              <div className="px-4 py-2.5 flex flex-wrap items-center gap-2 text-2xs text-muted">
                                {item.tiers && item.tiers.length > 0 && (
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-semibold text-muted">Tiers:</span>
                                    {item.tiers.map((t, idx) => (
                                      <span key={idx} className="inline-flex items-center gap-1 rounded bg-action/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-ink">
                                        {t.minQty}+ → <span className="text-action font-bold">{formatCurrency(t.rateCents, ws?.company.currencyCode, ws?.company.currencySymbol)}</span>
                                      </span>
                                    ))}
                                  </div>
                                )}
                                {item.breakdownItems && item.breakdownItems.length > 0 && (
                                  <span
                                    className="inline-flex items-center gap-1 rounded bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400"
                                    title={item.breakdownItems.map(b => `${b.name} (${formatCurrency(b.unitPriceCents * b.qty, ws?.company.currencyCode, ws?.company.currencySymbol)})`).join(", ")}
                                  >
                                    🧩 {item.breakdownItems.length} BOM
                                  </span>
                                )}
                                {(item.minOrderQty ?? 1) > 1 && (
                                  <span className="font-mono text-muted">MOQ: {item.minOrderQty}</span>
                                )}
                                {item.leadTimeDays ? (
                                  <span className="font-mono text-muted">{item.leadTimeDays}d lead</span>
                                ) : null}
                                {isBossOrAdmin && marginPct !== null && (
                                  <span className={[
                                    "rounded-full border px-2 py-0.5 text-[10px] font-bold ml-auto",
                                    marginPct >= 40 ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                                      : marginPct >= 25 ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30"
                                      : "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30"
                                  ].join(" ")}>
                                    +{marginPct}% margin
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Bottom continuation — Add Category | Add Solo | Import Excel */}
              <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => startAddItem("", "group")}
                  className="w-full sm:flex-1 flex items-center justify-center gap-2 rounded-xl border border-dashed border-action/60 bg-action/5 hover:bg-action/15 py-3 px-4 text-xs font-extrabold text-action transition-all cursor-pointer shadow-2xs active:scale-[0.99]"
                >
                  <span>📑</span>
                  <span>+ Add Deliverable Section Group</span>
                </button>
                <button
                  type="button"
                  onClick={() => startAddItem("General", "solo")}
                  className="w-full sm:flex-1 flex items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-card hover:border-action/40 hover:text-ink py-3 px-4 text-xs font-bold text-muted transition-all cursor-pointer shadow-2xs active:scale-[0.99]"
                >
                  <span>📦</span>
                  <span>+ Add Solo / Standalone Item</span>
                </button>
                <button
                  type="button"
                  onClick={() => setImportModalOpen(true)}
                  className="w-full sm:flex-1 flex items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-card hover:border-action/40 hover:text-ink py-3 px-4 text-xs font-bold text-muted transition-all cursor-pointer shadow-2xs active:scale-[0.99]"
                >
                  <FileSpreadsheet className="size-3.5 text-action" />
                  <span>+ Import Excel (.xlsx)</span>
                </button>
              </div>
            </div>
          )}

          {/* Import Spreadsheet into THIS rate card BottomSheet */}
          <BottomSheet
            isOpen={importModalOpen}
            onClose={() => setImportModalOpen(false)}
            title={`Import into ${title.trim() || card.title || "New Rate Card"}`}
          >
            <div className="grid gap-4 max-h-[80vh] overflow-y-auto pr-1 text-xs">
              <div className="rounded-xl border border-action/30 bg-action/5 p-3 text-muted space-y-1">
                <p className="font-semibold text-ink">Smart Parser for Excel (.xlsx) and CSV / TSV</p>
                <p>
                  Auto-detects categories, items, sizes, units, selling rates, and floor costs. Uploading directly into{" "}
                  <strong className="text-ink">{card.title}</strong>.
                </p>
              </div>

              {/* Upload Dropzone */}
              <div
                onClick={() => importFileRef.current?.click()}
                className="cursor-pointer rounded-2xl border-2 border-dashed border-line hover:border-action/60 bg-paper/60 hover:bg-action/5 p-6 text-center transition-all flex flex-col items-center justify-center gap-2"
              >
                <input
                  ref={importFileRef}
                  type="file"
                  accept=".xlsx,.xls,.csv,.tsv,.txt,.docx"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImportFile(f);
                  }}
                />
                <div className="rounded-full bg-action/10 p-3 text-action">
                  <FileSpreadsheet className="size-6" />
                </div>
                <div>
                  <p className="font-bold text-ink text-sm">
                    {importFile ? importFile.name : "Click to select or drag and drop file"}
                  </p>
                  <p className="text-2xs text-muted mt-0.5">
                    Supports Excel (.xlsx, .xls), Word (.docx tables), and CSV (.csv, .tsv) files
                  </p>
                </div>
                {importFile && (
                  <span className="rounded bg-muted/10 px-2 py-0.5 text-2xs font-mono text-muted">
                    {(importFile.size / 1024).toFixed(1)} KB
                  </span>
                )}
              </div>

              {importError && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-rose-700 dark:text-rose-400 font-medium">
                  ⚠️ {importError}
                </div>
              )}

              {importParsed && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-2xs text-muted">
                    <span className="font-bold text-ink">
                      ✓ Parsed {importParsed.length} items across{" "}
                      {new Set(importParsed.map((p) => p.category)).size} categories
                    </span>
                    <span>Previewing first 5 rows</span>
                  </div>
                  <div className="rounded-xl border border-line bg-background/50 p-3 text-xs text-muted">
                    <p>
                      {importReview.matchingExistingRows.length} imported item(s) match this card and will be updated in Merge mode; {importReview.newItemCount} are new.
                    </p>
                    <p className="mt-1">
                      Merge updates matching Category + Item names. Replace removes every existing item and saved internal cost first.
                    </p>
                  </div>
                  {importReview.duplicateRows.length > 0 && (
                    <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-400">
                      Duplicate items occur in import rows {importReview.duplicateRows.join(", ")}. Correct the file before importing.
                    </p>
                  )}

                  {/* Preview Table */}
                  <div className="overflow-x-auto rounded-xl border border-line bg-card max-h-48 overflow-y-auto">
                    <table className="w-full text-2xs">
                      <thead className="bg-muted/10 sticky top-0">
                        <tr>
                          <th className="px-2.5 py-1.5 text-left font-bold">Category</th>
                          <th className="px-2.5 py-1.5 text-left font-bold">Item Name</th>
                          <th className="px-2.5 py-1.5 text-left font-bold">Size/Spec</th>
                          <th className="px-2.5 py-1.5 text-center font-bold">Unit</th>
                          <th className="px-2.5 py-1.5 text-right font-bold">Selling Rate</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importParsed.slice(0, 5).map((row, idx) => (
                          <tr key={idx} className="border-t border-line/60">
                            <td className="px-2.5 py-1.5 text-action font-semibold">{row.category}</td>
                            <td className="px-2.5 py-1.5 font-medium text-ink">{row.name}</td>
                            <td className="px-2.5 py-1.5 text-muted">{row.sizeSpec || "—"}</td>
                            <td className="px-2.5 py-1.5 text-center font-mono">{row.unit}</td>
                            <td className="px-2.5 py-1.5 text-right font-mono font-bold text-ink">
                              {row.baseRateCents > 0 ? (
                                formatCurrency(row.baseRateCents, ws?.company.currencyCode, ws?.company.currencySymbol)
                              ) : (
                                <span className="text-muted font-normal italic">Unpriced</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Informational badge if unpriced items exist */}
                  {importParsed.some((r) => r.baseRateCents === 0) && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-2xs text-amber-300">
                      <span className="font-bold">ℹ️ Tender RFQ Notice:</span> Items with no rate will be ingested with {ws?.company.currencyCode ?? "KES"} 0.00 base rate. You can price them in the matrix editor or generate quotes from them.
                    </div>
                  )}

                  {/* Ingestion Mode */}
                  <div className="flex gap-4 p-3 rounded-xl border border-line bg-card">
                    <label className="flex items-center gap-2 cursor-pointer font-medium text-ink">
                      <input
                        type="radio"
                        name="detailIngestMode"
                        checked={importMode === "merge"}
                        onChange={() => setImportMode("merge")}
                        className="accent-action"
                      />
                      <span>Merge (Keep existing, add new)</span>
                    </label>
                    <label className={`flex items-center gap-2 font-medium ${canEditCosts ? "cursor-pointer text-ink" : "cursor-not-allowed text-muted"}`}>
                      <input
                        type="radio"
                        name="detailIngestMode"
                        checked={importMode === "replace"}
                        disabled={!canEditCosts}
                        onChange={() => setImportMode("replace")}
                        className="accent-action"
                      />
                      <span>Replace (Overwrite all items in this card)</span>
                    </label>
                  </div>
                  {!canEditCosts && (
                    <p className="text-xs text-muted">
                      Replace is restricted because it also removes saved internal cost data. Merge keeps existing costs unchanged.
                    </p>
                  )}

                  {/* Action Buttons */}
                  <div className="pt-2 flex justify-end gap-2 border-t border-line">
                    <Button variant="ghost" onClick={() => setImportModalOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      variant="gold"
                      onClick={() => void handleImportSubmit()}
                      disabled={importLoading || importReview.duplicateRows.length > 0}
                      className="font-bold flex items-center gap-1.5"
                    >
                      <FileSpreadsheet className="size-4" />
                      <span>{importLoading ? "Importing…" : `Ingest ${importParsed.length} Items into Rate Card`}</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </BottomSheet>
        </div>
      )}

      {/* ── Tab 3: Formal Paper Layout View ── */}
      {activeTab === "paper" && (
        <div className="space-y-4">
          <div className="no-print sticky top-[52px] z-20 -mx-4 flex flex-wrap items-center justify-between gap-2 border-b border-line/60 bg-card/95 px-4 py-2 backdrop-blur-md shadow-xs sm:-mx-6 sm:px-6">
            <span className="text-xs font-semibold text-muted">
              🏷️ Official Rate Card Letterhead
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <RcPrintOptionsDropdown
                opts={rcPrintOpts}
                onChange={setRcPrintOpts}
                canViewCosts={isBossOrAdmin}
              />
              <SaveDropdown
                onSavePdf={() => triggerSavePdf()}
                onSaveWord={() =>
                  ws &&
                  void downloadDocumentDocx({
                    docTitle: "Rate Card",
                    docNumber: code || title || "Tariff",
                    company: ws.company,
                    clientName: clients.find((c) => c.id === clientId)?.name,
                    meta: [
                      ["Division", division],
                      ["Agreement", cardKind === "client" ? "Client Framework SLA" : "Master Standard Tariff"],
                      ["Effective From", validFrom || "—"],
                      ["Valid Until", validUntil || "—"],
                    ],
                    columns: ["Category", "Item", "Unit", "Unit Price"],
                    rows: cardItems.map((it) => [
                      it.category || "General",
                      it.name,
                      it.unit,
                      formatCurrency(it.baseRateCents, ws.company.currencyCode, ws.company.currencySymbol),
                    ]),
                    notes: terms,
                  })
                }
              />
              {rateCardId !== "new" && (
                <>
                  <GenerateDropdown
                    options={[
                      {
                        id: "quote",
                        icon: "📄",
                        label: "Quotation",
                        description: "Create a quote from this Rate Card",
                        onClick: () => setActiveTab("estimator"),
                      },
                    ]}
                  />
                  <CopyLinkButton kind="ratecard" docId={card.id} title={card.title} />
                  <SendDialog
                    kind="ratecard"
                    entity="rate_card"
                    docId={card.id}
                    title={`Rate Card - ${card.title}`}
                    clientId={card.clientId}
                  />
                </>
              )}
            </div>
          </div>
          {ws && <RateCardPaper company={ws.company} card={card} {...rcPrintOpts} />}
        </div>
      )}
    </div>
  );
}

