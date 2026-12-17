import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  FileCheck2,
  FileText,
  Receipt,
  Shield,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { PageTitle, Shell } from "@/components/shell";
import { DeliveryPaper, InvoicePaper, QuotePaper, ReceiptPaper } from "@/components/paper";
import { CompanyAuthority, DatedSignStamp, RoundSeal, stampDate } from "@/components/stamps";
import { PrintButton } from "@/components/print-dialog";
import { Field, TextInput } from "@/components/ui";
import { calculate } from "@/lib/touchline/calc";
import { amountInWords, addDays, todayNairobi } from "@/lib/touchline/money";
import { getWorkspace } from "@/lib/touchline/api";
import type { Company, DeliveryNote, DocLine, Invoice, Quotation } from "@/lib/touchline/types";

export const Route = createFileRoute("/stamps")({ component: StampsPage });

const DOCS = [
  { id: "invoice", label: "Tax Invoice", icon: Receipt },
  { id: "quote", label: "Quotation", icon: FileText },
  { id: "delivery", label: "Delivery Note", icon: Truck },
  { id: "receipt", label: "Official Receipt", icon: FileCheck2 },
  { id: "cheque", label: "Cheque & Voucher", icon: Building2 },
] as const;

type DocKind = (typeof DOCS)[number]["id"];

function StampsPage() {
  return (
    <Shell>
      <StampDesk />
    </Shell>
  );
}

function StampDesk() {
  const [company, setCompany] = useState<Company | null>(null);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"specimen" | "documents">("specimen");
  const [day, setDay] = useState(todayNairobi);
  const [kind, setKind] = useState<DocKind>("invoice");
  const [testClient, setTestClient] = useState("Safaricom PLC");
  const [testProject] = useState("Headquarters Retail Signage & Pylon Branding");

  useEffect(() => {
    getWorkspace()
      .then((ws) => setCompany(ws.company))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load the company"));
  }, []);

  const line = useMemo<DocLine>(
    () => ({
      id: "branding",
      description: "Custom 3D Fabricated LED Illuminated Logo & Pylon Signage",
      spec: "Aluminium back-tray, 10mm cast acrylic face, 12V Samsung IP68 modules with Meanwell driver",
      pricingType: "lump",
      qtyMilli: 1000,
      unitPriceCents: 43790000,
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
      unitCostCents: 0,
      siteId: "",
      siteName: "Nairobi HQ Site",
      apparel: [],
    }),
    [],
  );

  const totals = useMemo(
    () =>
      calculate({
        lines: [line],
        vatMode: "inclusive",
        vatRateBps: company?.vatRateBps || 1600,
        discountKind: "none",
        discountValue: 0,
        selectedOptions: [],
        withholdingBps: 0,
        withholdingVatBps: 0,
        paymentsCents: 0,
        creditsCents: 0,
      }),
    [company?.vatRateBps, line],
  );

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!company) return <p className="text-sm text-muted">Opening the stamps desk…</p>;

  const words = amountInWords(totals.grandCents, company.currencyCode);

  const quote: Quotation = {
    id: "sample-quote",
    rootId: "sample-quote",
    number: "TBR-Q-2026-089",
    revision: 1,
    division: "branding",
    clientId: "c-sample",
    contactId: "ct-sample",
    projectTitle: testProject,
    clientRef: "PO-REQ-9921",
    status: "approved",
    vatMode: "inclusive",
    discountKind: "none",
    discountValue: 0,
    selectedOptions: [],
    validityUntil: addDays(day, company.defaultValidityDays || 14),
    terms: company.defaultTerms,
    internalNotes: "",
    costNotes: "",
    preparedBy: "Managing Director",
    createdBy: "",
    submittedBy: "",
    approvedBy: "",
    approvedByName: "",
    approvedAt: day,
    acceptedBy: "",
    acceptedAt: "",
    acceptedLpo: "",
    acceptedNotes: "",
    lines: [line],
    totals,
    isTemplate: false,
    templateName: "",
    tender: false,
    updatedAt: day,
  };

  const invoice: Invoice = {
    id: "sample-inv",
    number: "TBR-INV-2026-042",
    kind: "tax",
    status: "issued",
    division: "branding",
    clientId: "c-sample",
    contactId: "ct-sample",
    quoteId: "sample-quote",
    jobId: "sample-job",
    projectTitle: testProject,
    lpoNumber: "LPO-SAF-4820",
    deliveryNoteNumber: "DN-2026-031",
    docDate: day,
    dueDate: addDays(day, 30),
    vatMode: "inclusive",
    discountKind: "none",
    discountValue: 0,
    lines: [line],
    totals,
    terms: company.defaultTerms,
    etimsControl: "KRA-ETIMS-VERIFIED",
    etimsQr: "",
    etimsProvider: "internal",
    voidReason: "",
    clientName: testClient,
    paidCents: 0,
    creditedCents: 0,
    balanceCents: totals.balanceCents,
  };

  const note: DeliveryNote = {
    id: "sample-dn",
    number: "TBR-DN-2026-031",
    jobId: "sample-job",
    clientId: "c-sample",
    division: "branding",
    status: "delivered",
    docDate: day,
    lpoNumber: "LPO-SAF-4820",
    invoiceNumber: "TBR-INV-2026-042",
    recipientName: "Site Engineer / Facilities Mgr",
    deliveryAddress: "Waiyaki Way, HQ Complex, Nairobi",
    lines: [{ id: "1", sourceLineId: "branding", description: line.description, qtyMilli: 1000, orderedMilli: 1000 }],
    signatureData: "",
    signedName: "Received by Client",
    signedAt: day,
    receiverTitle: "",
    stampData: "",
    goodsCondition: "",
    clientName: testClient,
  };

  return (
    <div className="grid gap-5">
      {/* ── Page Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <PageTitle title="Company Stamps &amp; Authority" />
          <p className="mt-1 text-xs text-muted max-w-2xl">
            Official authorized signature stamp and embossed corporate seal guidelines for Touchline Branding Limited.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <PrintButton variant="gold" label="Print or Export PDF" />
        </div>
      </div>

      {/* ── Tab Switcher ── */}
      <div className="no-print flex border-b border-line">
        <button
          type="button"
          onClick={() => setActiveTab("specimen")}
          className={[
            "px-4 py-2.5 text-xs font-bold transition border-b-2",
            activeTab === "specimen"
              ? "border-action text-action"
              : "border-transparent text-muted hover:text-ink",
          ].join(" ")}
        >
          Official Stamp Specimens &amp; Policy
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("documents")}
          className={[
            "px-4 py-2.5 text-xs font-bold transition border-b-2",
            activeTab === "documents"
              ? "border-action text-action"
              : "border-transparent text-muted hover:text-ink",
          ].join(" ")}
        >
          Live Document Application Previews
        </button>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* TAB 1: STAMP SPECIMENS & POLICY                                       */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {activeTab === "specimen" && (
        <div className="grid gap-6">
          {/* ── Live Date Simulator Bar ── */}
          <div className="no-print rounded-2xl border border-line bg-card p-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-bold text-ink">
                  Interactive Stamp Date Simulator
                </h3>
                <p className="text-xs text-muted">
                  The date on the rectangular chop automatically mirrors the document date in standard Kenyan notation (<code className="font-mono text-ink">DD-MM-YYYY</code>).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <TextInput
                  type="date"
                  value={day}
                  onChange={(e) => setDay(e.target.value || todayNairobi())}
                  className="w-auto text-xs py-1.5"
                />
                <button
                  type="button"
                  onClick={() => setDay(todayNairobi())}
                  className="rounded-xl border border-line px-2.5 py-1.5 text-xs font-semibold text-muted hover:text-ink transition"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setDay(addDays(todayNairobi(), -1))}
                  className="rounded-xl border border-line px-2.5 py-1.5 text-xs font-semibold text-muted hover:text-ink transition"
                >
                  Yesterday
                </button>
              </div>
            </div>
          </div>

          {/* ── The Two Chops Showcase ── */}
          <div className="grid gap-4 md:grid-cols-2">
            {/* Stamp 1: Rectangular Dated Chop */}
            <div className="rounded-3xl border border-line bg-card p-6 shadow-2xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-action">Primary Authorization</span>
                  <span className="font-mono text-xs font-bold text-action">Date: {stampDate(day)}</span>
                </div>
                <h3 className="font-display text-lg font-black text-ink mt-1">
                  1. Rectangular Dated Chop
                </h3>
                <p className="mt-1 text-xs text-muted leading-relaxed">
                  Carries the boss&apos;s authorized signature and official company endorsement. Touchline automatically renders the live date in blue security stamp ink (<code className="text-ink">#031bb8</code>) inside the designated date frame.
                </p>
              </div>

              <div className="my-6 flex justify-center py-4 bg-background/50 rounded-2xl border border-line/60">
                <DatedSignStamp date={day} />
              </div>

              <ul className="text-xs text-muted space-y-1.5 border-t border-line/60 pt-3">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                  <span>Placed on Quotations, Invoices, Delivery Releases, and Receipts</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                  <span>Date dynamically aligns with the issued document date</span>
                </li>
              </ul>
            </div>

            {/* Stamp 2: Round Corporate Seal */}
            <div className="rounded-3xl border border-line bg-card p-6 shadow-2xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-action">Corporate Seal</span>
                  <span className="text-xs font-bold text-muted">Perpetual (No Date)</span>
                </div>
                <h3 className="font-display text-lg font-black text-ink mt-1">
                  2. Round Corporate Seal
                </h3>
                <p className="mt-1 text-xs text-muted leading-relaxed">
                  The official embossed corporate seal of Touchline Branding Limited. Features the company name in the circular ring and the managing director&apos;s signature in the centre.
                </p>
              </div>

              <div className="my-6 flex justify-center py-4 bg-background/50 rounded-2xl border border-line/60">
                <RoundSeal />
              </div>

              <ul className="text-xs text-muted space-y-1.5 border-t border-line/60 pt-3">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                  <span>Has no date field — acts as perpetual corporate authority</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                  <span>Used on commercial agreements, tenders, and banking instruments</span>
                </li>
              </ul>
            </div>
          </div>

          {/* ── Paired Authority Box (How they appear together) ── */}
          <div className="rounded-3xl border border-line bg-card p-6 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-ink">
                  Official Combined Authority Placement (<code className="text-xs">CompanyAuthority</code>)
                </h3>
                <p className="mt-0.5 text-xs text-muted">
                  How the dated chop and embossed round seal interlock together at the footer of Touchline documents:
                </p>
              </div>
              <span className="rounded-xl bg-action/10 px-3 py-1 text-xs font-bold text-action">
                Standard Document Footer
              </span>
            </div>

            <div className="mt-5 flex justify-center py-8 bg-paper rounded-2xl border border-line/60 shadow-inner">
              <CompanyAuthority date={day} caption="For Touchline Branding Ltd" />
            </div>
          </div>

          {/* ── Strict Corporate Stamping Policies ── */}
          <div className="rounded-3xl border border-line bg-card p-6 shadow-2xs">
            <div className="flex items-center gap-2.5 mb-4">
              <Shield className="size-5 text-action" />
              <h3 className="font-display text-base font-black text-ink">
                Touchline Authority Rules &amp; Stamping Governance
              </h3>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-danger/20 bg-danger/5 p-4 text-xs leading-relaxed">
                <p className="font-bold text-danger flex items-center gap-1.5">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>Rule 1: Touchline Side Only</span>
                </p>
                <p className="mt-1.5 text-muted">
                  Touchline stamps only ever appear on <strong>our issuance side</strong> of the document. They are <strong>strictly forbidden</strong> from being placed inside the customer&apos;s acceptance, received-by, or site handover boxes. The customer&apos;s box is exclusively reserved for the client&apos;s own company rubber stamp and signature.
                </p>
              </div>

              <div className="rounded-2xl border border-action/20 bg-action/5 p-4 text-xs leading-relaxed">
                <p className="font-bold text-action flex items-center gap-1.5">
                  <Calendar className="size-4 shrink-0" />
                  <span>Rule 2: Automated Date Mirroring</span>
                </p>
                <p className="mt-1.5 text-muted">
                  The date on the rectangular chop is generated dynamically by TouchDesk to match the document&apos;s legal date. Staff do not manually overwrite or smudge dates. The round seal remains perpetual without a date.
                </p>
              </div>

              <div className="rounded-2xl border border-sky-500/20 bg-sky-500/5 p-4 text-xs leading-relaxed">
                <p className="font-bold text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                  <Building2 className="size-4 shrink-0" />
                  <span>Rule 3: Cheques &amp; Bank Payment Vouchers</span>
                </p>
                <p className="mt-1.5 text-muted">
                  On Family Bank cheques, the round seal goes beside the authorized signatory. It must never cover the amount in words, amount in figures, or MICR code at the bottom. The dated stamp is placed on the accompanying Payment Voucher.
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-xs leading-relaxed">
                <p className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                  <ShieldCheck className="size-4 shrink-0" />
                  <span>Rule 4: Vector Artwork Protection</span>
                </p>
                <p className="mt-1.5 text-muted">
                  The managing director&apos;s signature is embedded securely within the official artwork assets. TouchDesk renders the exact dimensions and high-resolution ink opacity to prevent forgery or low-resolution scans.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* TAB 2: LIVE DOCUMENT APPLICATION PREVIEWS                             */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {activeTab === "documents" && (
        <div className="grid gap-4">
          {/* Controls Bar */}
          <div className="no-print rounded-2xl border border-line bg-card p-4 shadow-2xs">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Document Type">
                <div className="flex flex-wrap gap-1.5">
                  {DOCS.map((doc) => {
                    const Icon = doc.icon;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => setKind(doc.id)}
                        className={[
                          "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition",
                          kind === doc.id
                            ? "bg-action text-on-action shadow-2xs"
                            : "border border-line bg-background/80 text-muted hover:text-ink",
                        ].join(" ")}
                      >
                        <Icon className="size-3.5" />
                        <span>{doc.label}</span>
                      </button>
                    );
                  })}
                </div>
              </Field>

              <Field label="Document Date">
                <TextInput
                  type="date"
                  value={day}
                  onChange={(e) => setDay(e.target.value || todayNairobi())}
                  className="text-xs py-1.5"
                />
              </Field>

              <Field label="Simulated Client Name">
                <TextInput
                  value={testClient}
                  onChange={(e) => setTestClient(e.target.value)}
                  placeholder="e.g. Safaricom PLC"
                  className="text-xs py-1.5"
                />
              </Field>
            </div>
          </div>

          {/* Document Sheet Display */}
          <div className="overflow-x-auto pb-6">
            {kind === "quote" && (
              <QuotePaper
                company={company}
                quote={quote}
                words={words}
                clientName={testClient}
              />
            )}

            {kind === "invoice" && (
              <InvoicePaper
                company={company}
                invoice={invoice}
                words={words}
              />
            )}

            {kind === "delivery" && (
              <DeliveryPaper
                company={company}
                note={note}
              />
            )}

            {kind === "receipt" && (
              <ReceiptPaper
                company={company}
                number="TBR-RCT-2026-018"
                clientName={testClient}
                amountCents={totals.grandCents}
                words={words}
                method="bank"
                reference="FT2610099421"
                paidOn={day}
                invoiceNumber="TBR-INV-2026-042"
                status="issued"
              />
            )}

            {kind === "cheque" && <ChequeAndVoucherDesk date={day} />}
          </div>
        </div>
      )}
    </div>
  );
}

function ChequeAndVoucherDesk({ date }: { date: string }) {
  return (
    <article className="document-sheet mx-auto grid max-w-3xl gap-5 rounded-2xl border border-line p-6 shadow-sm sm:p-8 bg-paper">
      <header className="border-b border-line pb-4">
        <div className="flex items-center gap-2 text-action mb-1">
          <Building2 className="size-5" />
          <span className="text-xs uppercase font-bold tracking-wider">Banking &amp; Treasury Protocol</span>
        </div>
        <h2 className="font-display text-2xl font-black text-ink">
          Family Bank Cheque &amp; Internal Payment Voucher
        </h2>
        <p className="mt-1 text-xs text-muted leading-relaxed">
          Stamping requirements for corporate commercial cheques issued by Touchline Branding Limited:
        </p>
      </header>

      <div className="grid gap-3 text-xs leading-relaxed text-muted">
        <div className="rounded-xl border border-line bg-card p-3.5">
          <p className="font-bold text-ink">1. Cheque Face (Family Bank)</p>
          <p className="mt-1">
            The <strong>Round Corporate Seal</strong> is stamped directly beside the authorized signatory&apos;s signature. It must <strong>never</strong> cover the numeric figures (KES), amount in words, or the MICR code at the base of the cheque leaf. The dated rectangular chop is not stamped onto the cheque face.
          </p>
        </div>

        <div className="rounded-xl border border-line bg-card p-3.5">
          <p className="font-bold text-ink">2. Internal Payment Voucher</p>
          <p className="mt-1">
            The <strong>Rectangular Dated Stamp</strong> is stamped on the Payment Voucher, bearing the exact date the cheque was drawn, accompanied by the supplier invoice and delivery confirmation.
          </p>
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-line/60">
        <CompanyAuthority date={date} caption="Payment Voucher Endorsement — Touchline Branding Ltd" />
      </div>
    </article>
  );
}