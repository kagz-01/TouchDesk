import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useBlocker, useNavigate } from "@tanstack/react-router";
import { calculate, emptyLine, measureMilli } from "@/lib/touchline/calc";
import type { PricingType, VatCategory } from "@/lib/touchline/calc";
import {
  amountInWords,
  dimensionToMm,
  formatKes,
  formatMilli,
  mmToDimension,
  mulDivRound,
  parseKes,
  parseMilli,
  type DimUnit,
} from "@/lib/touchline/money";
import {
  createInvoice,
  createDeliveryFromQuote,
  createJobCardFromQuote,
  createRateCardFromQuote,
  deleteQuote,
  duplicateQuote,
  getClient,
  getClientActiveRateCard,
  getJobCard,
  getQuote,
  listCatalog,
  listClients,
  listJobCards,
  listQuotes,
  openJob,
  reviseQuote,
  saveClient,
  saveContact,
  saveQuote,
  setQuoteStatus,
} from "@/lib/touchline/api";
import type { CatalogItem, Client, Company, DocLine, Quotation, RateCard } from "@/lib/touchline/types";
import { QuotePaper } from "./paper";
import { CopyLinkButton, SendDialog } from "./send-dialog";
import { triggerSavePdf } from "./print-dialog";
import { Button, Field, Money, Panel, Select, TextArea, TextInput, run } from "./ui";
import { ConfirmDeleteDialog } from "./confirm-delete";
import { downloadQuotationDocx } from "@/lib/touchline/docx-export";

// ─── Standard Measurement Presets for Branding & Signage ──────────────────────

const SIGNAGE_DIM_PRESETS = [
  { label: "8×4 ft Sheet (2440×1220 mm)", w: "2440", h: "1220", wUnit: "mm" as const, hUnit: "mm" as const },
  { label: "10×6.7 ft (3050×2050 mm)", w: "3050", h: "2050", wUnit: "mm" as const, hUnit: "mm" as const },
  { label: "Fascia 3000×600 mm", w: "3000", h: "600", wUnit: "mm" as const, hUnit: "mm" as const },
  { label: "Fascia 6000×1000 mm", w: "6000", h: "1000", wUnit: "mm" as const, hUnit: "mm" as const },
  { label: "Standard Board 1200×600 mm", w: "1200", h: "600", wUnit: "mm" as const, hUnit: "mm" as const },
  { label: "Directional 600×450 mm", w: "600", h: "450", wUnit: "mm" as const, hUnit: "mm" as const },
  { label: "Roll-up 850×2000 mm", w: "850", h: "2000", wUnit: "mm" as const, hUnit: "mm" as const },
  { label: "Teardrop/Feather 1×3 m", w: "1", h: "3", wUnit: "m" as const, hUnit: "m" as const },
  { label: "A1 Poster 841×594 mm", w: "841", h: "594", wUnit: "mm" as const, hUnit: "mm" as const },
  { label: "A0 Poster 1189×841 mm", w: "1189", h: "841", wUnit: "mm" as const, hUnit: "mm" as const },
  { label: "1×1 m (1 m²)", w: "1", h: "1", wUnit: "m" as const, hUnit: "m" as const },
];

const LINEAR_DIM_PRESETS = [
  { label: "1 m Run", len: "1", unit: "m" as const },
  { label: "3 m (10 ft)", len: "3", unit: "m" as const },
  { label: "6 m RHS Steel Pipe", len: "6", unit: "m" as const },
  { label: "12 m Full LED Roll", len: "12", unit: "m" as const },
  { label: "25 m Cable / Flex Reel", len: "25", unit: "m" as const },
];

const UNIT_OPTIONS_BY_PRICING_TYPE: Record<PricingType, { unit: string; label: string }[]> = {
  piece: [
    { unit: "pcs", label: "Pieces (pcs)" },
    { unit: "sets", label: "Sets (sets)" },
    { unit: "pairs", label: "Pairs (pairs)" },
    { unit: "boxes", label: "Boxes / Packs" },
    { unit: "rolls", label: "Rolls" },
    { unit: "sheets", label: "Sheets" },
    { unit: "kg", label: "Kilograms (kg)" },
    { unit: "units", label: "Units" },
  ],
  sqm: [
    { unit: "m²", label: "Square Metres (m²)" },
    { unit: "sheets", label: "Sheets (8×4 ft / Full)" },
    { unit: "panels", label: "Panels" },
    { unit: "sqft", label: "Square Feet (sqft)" },
  ],
  linear: [
    { unit: "m", label: "Metres (m)" },
    { unit: "lm", label: "Linear Metres (lm)" },
    { unit: "ft", label: "Feet (ft)" },
    { unit: "rods", label: "Rods / Bars (6m)" },
  ],
  letter: [
    { unit: "letters", label: "Letters" },
    { unit: "characters", label: "Characters" },
    { unit: "words", label: "Words" },
    { unit: "digits", label: "Digits / Numbers" },
  ],
  lump: [
    { unit: "job", label: "Whole Job (job)" },
    { unit: "lot", label: "Lot / Package (lot)" },
    { unit: "service", label: "Service" },
    { unit: "project", label: "Project" },
    { unit: "trip", label: "Site Trip / Mobilization" },
    { unit: "hrs", label: "Hours (hrs)" },
  ],
  apparel: [
    { unit: "pcs", label: "Pieces (pcs)" },
    { unit: "sets", label: "Sets (2-piece / Uniforms)" },
    { unit: "pairs", label: "Pairs (Boots / Gloves)" },
    { unit: "suits", label: "Suits" },
  ],
};

// ─── Reusable Smart Dimension Input ──────────────────────────────────────────

function DimInput({
  label,
  value,
  unit,
  onValueChange,
  onUnitChange,
  placeholder,
}: {
  label: string;
  value: string;
  unit: DimUnit;
  onValueChange: (val: string) => void;
  onUnitChange: (unit: DimUnit) => void;
  placeholder?: string;
}) {
  return (
    <div className="flex-1 min-w-[130px]">
      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
        {label}
      </label>
      <div className="flex rounded-xl border border-line bg-card focus-within:border-action/60 focus-within:ring-1 focus-within:ring-action/30 transition-all shadow-2xs overflow-hidden">
        <input
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          placeholder={placeholder || "0"}
          className="w-full bg-transparent px-3 py-1.5 text-xs font-semibold text-ink focus:outline-none placeholder:text-muted/40 font-mono"
        />
        <select
          value={unit}
          onChange={(e) => onUnitChange(e.target.value as DimUnit)}
          className="border-l border-line/60 bg-paper/60 px-2 py-1.5 text-xs font-bold text-muted focus:outline-none cursor-pointer hover:text-ink transition-colors font-mono"
          title="Select unit of measurement for this dimension"
        >
          <option value="mm">mm</option>
          <option value="cm">cm</option>
          <option value="m">m</option>
          <option value="ft">ft</option>
          <option value="in">in</option>
        </select>
      </div>
    </div>
  );
}

// ─── Draft type ──────────────────────────────────────────────────────────────

type Draft = {
  id: string;
  description: string;
  spec: string;
  pricingType: PricingType;
  qty: string;
  price: string;
  width: string;
  height: string;
  length: string;
  letters: string;
  dimUnit: DimUnit;
  widthUnit?: DimUnit;
  heightUnit?: DimUnit;
  lengthUnit?: DimUnit;
  unit: string;
  vatCategory: VatCategory;
  optional: boolean;
  optionGroup: string;
  setup: string;
  cost: string;
  siteName: string;
  sectionTitle?: string;
  breakdownItems?: { id: string; name: string; qty: number; unit: string; unitPriceCents: number }[];
};

function blank(): Draft {
  return {
    id: crypto.randomUUID(),
    description: "",
    spec: "",
    pricingType: "piece",
    qty: "1",
    price: "",
    width: "",
    height: "",
    length: "",
    letters: "",
    dimUnit: "mm",
    widthUnit: "mm",
    heightUnit: "mm",
    lengthUnit: "m",
    unit: "pcs",
    vatCategory: "standard",
    optional: false,
    optionGroup: "",
    setup: "",
    cost: "",
    siteName: "",
    sectionTitle: "",
    breakdownItems: [],
  };
}

function fromDoc(line: DocLine): Draft {
  return {
    id: line.id,
    description: line.description,
    spec: line.spec,
    pricingType: line.pricingType,
    qty: formatMilli(line.qtyMilli),
    price: formatKes(line.unitPriceCents),
    width: line.widthMm ? formatMilli(line.widthMm) : "",
    height: line.heightMm ? formatMilli(line.heightMm) : "",
    length: line.lengthMm ? formatMilli(line.lengthMm) : "",
    letters: line.letterCount ? String(line.letterCount) : "",
    dimUnit: "mm",
    widthUnit: "mm",
    heightUnit: "mm",
    lengthUnit: "mm",
    unit: line.unit,
    vatCategory: line.vatCategory,
    optional: line.optional,
    optionGroup: line.optionGroup,
    setup: line.setupFeeCents ? formatKes(line.setupFeeCents) : "",
    cost: line.unitCostCents ? formatKes(line.unitCostCents) : "",
    siteName: line.siteName,
    sectionTitle: line.sectionTitle || "",
    breakdownItems: line.breakdownItems ? line.breakdownItems.map((b) => ({ ...b })) : [],
  };
}

function toDoc(draft: Draft): DocLine {
  const qty = parseMilli(draft.qty) ?? 0;
  const width =
    draft.pricingType === "sqm"
      ? (dimensionToMm(draft.width || "0", draft.widthUnit || draft.dimUnit || "mm") ?? 0)
      : 0;
  const height =
    draft.pricingType === "sqm"
      ? (dimensionToMm(draft.height || "0", draft.heightUnit || draft.dimUnit || "mm") ?? 0)
      : 0;
  const length =
    draft.pricingType === "linear"
      ? (dimensionToMm(draft.length || "0", draft.lengthUnit || draft.dimUnit || "m") ?? 0)
      : 0;
  return {
    ...emptyLine(draft.id),
    description: draft.description,
    spec: draft.spec,
    pricingType: draft.pricingType,
    qtyMilli: qty,
    unitPriceCents: parseKes(draft.price) ?? 0,
    widthMm: width,
    heightMm: height,
    lengthMm: length,
    letterCount: Number(draft.letters) || 0,
    unit: draft.unit,
    vatCategory: draft.vatCategory,
    optional: draft.optional,
    optionGroup: draft.optionGroup,
    setupFeeCents: parseKes(draft.setup) ?? 0,
    unitCostCents: parseKes(draft.cost) ?? 0,
    siteName: draft.siteName,
    siteId: "",
    apparel: [],
    sectionTitle: draft.sectionTitle?.trim() || undefined,
    breakdownItems: draft.breakdownItems && draft.breakdownItems.length > 0 ? draft.breakdownItems : undefined,
  };
}

// ─── Pricing type config ──────────────────────────────────────────────────────

const PRICING_TYPES: { value: PricingType; label: string; icon: string; hint: string }[] = [
  { value: "piece", label: "Per Piece / Set", icon: "📦", hint: "Quantity × unit price" },
  { value: "sqm", label: "Per m² (Area)", icon: "📐", hint: "Width × Height × Qty × unit price" },
  { value: "letter", label: "Per Letter / Character", icon: "🔤", hint: "Letter count × Qty × unit price" },
  { value: "linear", label: "Per Metre (Linear)", icon: "📏", hint: "Length × Qty × unit price" },
  { value: "lump", label: "Lump Sum", icon: "💰", hint: "Fixed total amount" },
  { value: "apparel", label: "Apparel / Uniforms", icon: "👕", hint: "Qty × unit price (sizes tracked separately)" },
];

// Status config
const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  draft:    { label: "Draft",    color: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-300/40" },
  sent:     { label: "Sent",     color: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-300/40" },
  viewed:   { label: "Viewed",   color: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-400 border-indigo-300/40" },
  accepted: { label: "Accepted", color: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-300/40" },
  approved: { label: "Approved", color: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-300/40" },
  rejected: { label: "Rejected", color: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-300/40" },
  expired:  { label: "Expired",  color: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-300/40" },
};

// ─── Line card helpers ────────────────────────────────────────────────────────

/** Compute live line total cents from a draft line (mirrors calc.ts lineRawCents + setup) */
function lineTotalCents(draft: Draft): number {
  const doc = toDoc(draft);
  const measure = measureMilli(doc);
  const price = parseKes(draft.price) ?? 0;
  const setup = parseKes(draft.setup) ?? 0;
  const raw = measure > 0 && price > 0 ? mulDivRound(measure, price, 1000) : 0;
  return Math.max(0, raw) + Math.max(0, setup);
}

/** Compute area in m² for sqm lines */
function computeAreaM2(draft: Draft): number | null {
  if (draft.pricingType !== "sqm") return null;
  const w = dimensionToMm(draft.width || "0", draft.widthUnit || draft.dimUnit || "mm") ?? 0;
  const h = dimensionToMm(draft.height || "0", draft.heightUnit || draft.dimUnit || "mm") ?? 0;
  if (w <= 0 || h <= 0) return null;
  return (w * h) / 1_000_000;
}

/** Compute linear metres for linear lines */
function computeLinearM(draft: Draft): number | null {
  if (draft.pricingType !== "linear") return null;
  const l = dimensionToMm(draft.length || "0", draft.lengthUnit || draft.dimUnit || "m") ?? 0;
  if (l <= 0) return null;
  return l / 1_000;
}

function fmt2(n: number): string {
  return n % 1 === 0 ? n.toFixed(0) : n.toFixed(2).replace(/\.?0+$/, "");
}

// ─── Line Card Component ──────────────────────────────────────────────────────

function LineCard({
  line,
  index,
  indexLabel,
  role,
  onChange,
  onRemove,
}: {
  line: Draft;
  index: number;
  indexLabel?: string;
  role: string;
  onChange: (patch: Partial<Draft>) => void;
  onRemove: () => void;
}) {
  const [showMoreOptions, setShowMoreOptions] = useState(
    Boolean(line.siteName || line.vatCategory !== "standard" || line.optional || line.optionGroup || line.cost)
  );
  const [showBreakdown, setShowBreakdown] = useState(Boolean(line.breakdownItems && line.breakdownItems.length > 0));

  const pricingConfig = PRICING_TYPES.find((p) => p.value === line.pricingType) ?? PRICING_TYPES[0]!;
  const lineTotal = lineTotalCents(line);
  const areaM2 = computeAreaM2(line);
  const linearM = computeLinearM(line);
  const qty = parseMilli(line.qty) ?? 0;

  const totalQtyArea = areaM2 != null && qty > 0 ? areaM2 * (qty / 1000) : null;
  const totalQtyLinear = linearM != null && qty > 0 ? linearM * (qty / 1000) : null;

  const breakdownSum = (line.breakdownItems || []).reduce(
    (acc, item) => acc + (item.qty * item.unitPriceCents),
    0
  );

  return (
    <div
      className={[
        "rounded-2xl border bg-card shadow-2xs transition-all",
        line.optional
          ? "border-dashed border-line/60 opacity-80"
          : "border-line",
      ].join(" ")}
    >
      {/* Card header */}
      <div className="flex items-start justify-between gap-2 border-b border-line/50 px-4 py-3">
        <div className="flex items-start gap-2.5 flex-1 min-w-0">
          <span className="flex size-7 mt-0.5 shrink-0 items-center justify-center rounded-full bg-action/15 text-[11px] font-extrabold text-action font-mono">
            {indexLabel ?? String(index + 1)}
          </span>
          <span className="text-lg mt-0.5">{pricingConfig.icon}</span>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-0.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted/80">
                {line.sectionTitle ? "Component / Sub-Deliverable Name" : "Item Name"}
              </p>
              {line.sectionTitle ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-action/10 px-2 py-0.5 text-[10px] font-bold text-action tracking-wide border border-action/20">
                  <span>📑 In: {line.sectionTitle}</span>
                  <button
                    type="button"
                    onClick={() => onChange({ sectionTitle: "" })}
                    className="ml-1 text-muted hover:text-danger cursor-pointer font-bold"
                    title="Detach from section to make standalone item"
                  >
                    ✕
                  </button>
                </span>
              ) : null}
              {line.breakdownItems && line.breakdownItems.length > 0 && (
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 tracking-wide font-mono">
                  🧩 {line.breakdownItems.length} Materials · KES {(breakdownSum / 100).toLocaleString("en-KE", { minimumFractionDigits: 2 })}
                </span>
              )}
            </div>
            <TextInput
              value={line.description}
              placeholder={line.sectionTitle ? "e.g. 3mm Opal Perspex Face, Laser-Cut Acrylic, LED Modules, Installation" : "e.g. Dustcoats, 3D Sign, Vehicle Wrap, Banners"}
              onChange={(e) => onChange({ description: e.target.value })}
              className="border-0 bg-transparent p-0 text-sm font-semibold text-ink shadow-none focus:ring-0 placeholder:text-muted/50"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="text-xs font-semibold text-danger hover:text-danger/70 transition-colors"
          aria-label="Remove line"
        >
          ✕ Remove
        </button>
      </div>

      <div className="grid gap-4 p-4">
        {/* Pricing type selector — pill buttons */}
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
            Pricing type
          </p>
          <div className="flex flex-wrap gap-1.5">
            {PRICING_TYPES.map((pt) => (
              <button
                key={pt.value}
                type="button"
                onClick={() => {
                  const patch: Partial<Draft> = { pricingType: pt.value };
                  if (pt.value === "sqm" && (!line.unit || line.unit === "pcs")) {
                    patch.unit = "m²";
                  } else if (pt.value === "linear" && (!line.unit || line.unit === "pcs" || line.unit === "m²")) {
                    patch.unit = "m";
                  } else if (pt.value === "letter" && (!line.unit || line.unit === "pcs")) {
                    patch.unit = "letters";
                  } else if (pt.value === "lump" && (!line.unit || line.unit === "pcs")) {
                    patch.unit = "job";
                  } else if ((pt.value === "piece" || pt.value === "apparel") && (line.unit === "m²" || line.unit === "m" || line.unit === "letters" || line.unit === "job")) {
                    patch.unit = "pcs";
                  }
                  onChange(patch);
                }}
                className={[
                  "flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  line.pricingType === pt.value
                    ? "border-action/60 bg-action/10 text-action"
                    : "border-line/60 bg-background/50 text-muted hover:border-action/30 hover:text-ink",
                ].join(" ")}
              >
                <span>{pt.icon}</span>
                <span>{pt.label}</span>
              </button>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-muted/70">{pricingConfig.hint}</p>
        </div>

        {/* Dimension inputs — sqm */}
        {line.pricingType === "sqm" && (
          <div className="rounded-xl border border-line/60 bg-background/50 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                <span className="text-action">📐</span> Physical Dimensions (Width × Height)
              </p>
              {areaM2 != null && (
                <div className="rounded-lg bg-action/10 px-2.5 py-1 text-xs font-bold text-action border border-action/20 font-mono">
                  = {fmt2(areaM2)} m² each
                  {totalQtyArea != null && qty !== 1000 && (
                    <span className="ml-1.5 opacity-75">({fmt2(totalQtyArea)} m² total)</span>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-end gap-2.5">
              <DimInput
                label="Width"
                value={line.width}
                unit={line.widthUnit || line.dimUnit || "mm"}
                onValueChange={(val) => onChange({ width: val })}
                onUnitChange={(u) => onChange({ widthUnit: u })}
                placeholder="e.g. 3000"
              />
              <span className="pb-2 text-muted font-black text-sm">×</span>
              <DimInput
                label="Height"
                value={line.height}
                unit={line.heightUnit || line.dimUnit || "mm"}
                onValueChange={(val) => onChange({ height: val })}
                onUnitChange={(u) => onChange({ heightUnit: u })}
                placeholder="e.g. 600"
              />
            </div>

            {/* Quick dimension presets for Branding & Signage */}
            <div className="pt-1.5 border-t border-line/40 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted/80 mr-0.5">
                Quick Sizes:
              </span>
              {SIGNAGE_DIM_PRESETS.map((preset, pIdx) => (
                <button
                  key={pIdx}
                  type="button"
                  onClick={() =>
                    onChange({
                      width: preset.w,
                      height: preset.h,
                      widthUnit: preset.wUnit,
                      heightUnit: preset.hUnit,
                    })
                  }
                  className="rounded-lg border border-line/60 bg-card px-2 py-0.5 text-[11px] font-medium text-muted hover:border-action/40 hover:text-action transition-all cursor-pointer"
                  title={`Apply ${preset.w}${preset.wUnit} × ${preset.h}${preset.hUnit}`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Dimension inputs — linear */}
        {line.pricingType === "linear" && (
          <div className="rounded-xl border border-line/60 bg-background/50 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                <span className="text-action">📏</span> Running Length
              </p>
              {linearM != null && (
                <div className="rounded-lg bg-action/10 px-2.5 py-1 text-xs font-bold text-action border border-action/20 font-mono">
                  = {fmt2(linearM)} m each
                  {totalQtyLinear != null && qty !== 1000 && (
                    <span className="ml-1.5 opacity-75">({fmt2(totalQtyLinear)} m total)</span>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-end gap-2.5">
              <DimInput
                label="Length"
                value={line.length}
                unit={line.lengthUnit || line.dimUnit || "m"}
                onValueChange={(val) => onChange({ length: val })}
                onUnitChange={(u) => onChange({ lengthUnit: u })}
                placeholder="e.g. 6"
              />
            </div>

            {/* Quick length presets */}
            <div className="pt-1.5 border-t border-line/40 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted/80 mr-0.5">
                Quick Runs:
              </span>
              {LINEAR_DIM_PRESETS.map((preset, pIdx) => (
                <button
                  key={pIdx}
                  type="button"
                  onClick={() =>
                    onChange({
                      length: preset.len,
                      lengthUnit: preset.unit,
                    })
                  }
                  className="rounded-lg border border-line/60 bg-card px-2 py-0.5 text-[11px] font-medium text-muted hover:border-action/40 hover:text-action transition-all cursor-pointer"
                  title={`Apply ${preset.len} ${preset.unit}`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Letter count */}
        {line.pricingType === "letter" && (
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
              Number of letters / characters
            </label>
            <TextInput
              value={line.letters}
              inputMode="numeric"
              placeholder="e.g. 12"
              onChange={(e) => onChange({ letters: e.target.value })}
              className="max-w-32"
            />
          </div>
        )}

        {/* Quantity + Unit + Price row */}
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-[110px_160px_1fr_auto]">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
              {line.pricingType === "lump" ? "Sets / Qty" : "Quantity"}
            </label>
            <TextInput
              type="text"
              inputMode="decimal"
              value={line.qty}
              placeholder="1"
              onChange={(e) => onChange({ qty: e.target.value })}
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
              Unit
            </label>
            <Select
              value={line.unit}
              onChange={(e) => onChange({ unit: e.target.value })}
              title="Unit of measure"
            >
              {(UNIT_OPTIONS_BY_PRICING_TYPE[line.pricingType] || UNIT_OPTIONS_BY_PRICING_TYPE.piece).map((opt) => (
                <option key={opt.unit} value={opt.unit}>
                  {opt.label}
                </option>
              ))}
              {!((UNIT_OPTIONS_BY_PRICING_TYPE[line.pricingType] || UNIT_OPTIONS_BY_PRICING_TYPE.piece).some((o) => o.unit === line.unit)) && line.unit ? (
                <option value={line.unit}>{line.unit}</option>
              ) : null}
            </Select>
          </div>

          <div className="col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between mb-1">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted">
                Unit price (KES)
              </label>
              {line.vatCategory !== "standard" && (
                <span className="rounded-full bg-amber-500/10 px-2 py-0.2 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 border border-amber-500/20">
                  {line.vatCategory === "zero" ? "Zero-rated" : "Exempt"}
                </span>
              )}
            </div>
            <TextInput
              value={line.price}
              inputMode="decimal"
              placeholder="0.00"
              onChange={(e) => onChange({ price: e.target.value })}
            />
          </div>

          {/* Live line total */}
          <div className="col-span-2 sm:col-span-1 flex flex-col items-end justify-end sm:min-w-32">
            <p className="mb-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              Line total
            </p>
            <p
              className={[
                "font-display text-lg font-black tabular-nums",
                lineTotal > 0 ? "text-ink" : "text-muted/40",
              ].join(" ")}
            >
              {lineTotal > 0 ? (
                <Money cents={lineTotal} />
              ) : (
                <span>—</span>
              )}
            </p>
          </div>
        </div>

        {/* Variant / description row */}
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
            Description / Variant
            <span className="ml-1 normal-case font-normal opacity-60">— colour, size, material (printed on quote)</span>
          </label>
          <TextInput
            value={line.spec}
            placeholder="e.g. Red / XL / Small, Full colour, 2.4m × 1.2m"
            onChange={(e) => onChange({ spec: e.target.value })}
          />
        </div>

        {/* Card Actions Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line/40">
          <div className="flex flex-wrap items-center gap-2">
            {!line.sectionTitle && (
              <button
                type="button"
                onClick={() => setShowBreakdown((v) => !v)}
                className={[
                  "text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-all border flex items-center gap-1.5 cursor-pointer",
                  showBreakdown || (line.breakdownItems && line.breakdownItems.length > 0)
                    ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold"
                    : "border-line/60 bg-background/50 text-muted hover:text-ink hover:border-line",
                ].join(" ")}
              >
                <span>🧩</span>
                <span>
                  {showBreakdown
                    ? `Hide Recipe BOM${line.breakdownItems?.length ? ` (${line.breakdownItems.length})` : ""}`
                    : `Recipe Breakdown (BOM)${line.breakdownItems?.length ? ` (${line.breakdownItems.length})` : ""}`}
                </span>
              </button>
            )}

            {/* Active option badges with remove pills */}
            {line.siteName ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-paper border border-line px-2 py-0.5 text-2xs font-medium text-muted">
                <span>📍 {line.siteName}</span>
                <button
                  type="button"
                  onClick={() => onChange({ siteName: "" })}
                  className="text-muted hover:text-danger cursor-pointer ml-0.5 font-bold"
                  title="Remove site"
                >
                  ✕
                </button>
              </span>
            ) : null}

            {line.vatCategory !== "standard" ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 text-2xs font-bold text-amber-700 dark:text-amber-400">
                <span>🏷️ {line.vatCategory === "zero" ? "Zero VAT" : "Exempt"}</span>
                <button
                  type="button"
                  onClick={() => onChange({ vatCategory: "standard" })}
                  className="text-muted hover:text-danger cursor-pointer ml-0.5 font-bold"
                  title="Reset to standard VAT"
                >
                  ✕
                </button>
              </span>
            ) : null}

            {line.optional ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-action/10 border border-action/30 px-2 py-0.5 text-2xs font-bold text-action">
                <span>Option {line.optionGroup || "Line"}</span>
                <button
                  type="button"
                  onClick={() => onChange({ optional: false, optionGroup: "" })}
                  className="text-muted hover:text-danger cursor-pointer ml-0.5 font-bold"
                  title="Make line billable"
                >
                  ✕
                </button>
              </span>
            ) : null}

            {role === "boss" && line.cost ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 text-2xs font-mono font-bold text-amber-700 dark:text-amber-400">
                <span>🔒 Cost: KES {line.cost}</span>
                <button
                  type="button"
                  onClick={() => onChange({ cost: "", setup: "" })}
                  className="text-muted hover:text-danger cursor-pointer ml-0.5 font-bold"
                  title="Clear internal cost"
                >
                  ✕
                </button>
              </span>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => setShowMoreOptions((v) => !v)}
            className="text-2xs font-semibold text-muted hover:text-action transition-colors px-2 py-1 rounded-lg border border-line/40 hover:border-line bg-card cursor-pointer"
          >
            {showMoreOptions ? "− Hide Advanced" : "⚙️ Advanced Line Options"}
          </button>
        </div>

        {/* Advanced Line Options (Collapsible) */}
        {showMoreOptions && (
          <div className="rounded-xl border border-line/60 bg-paper/40 p-3 grid gap-3 sm:grid-cols-2 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-muted mb-1">
                📍 Site / Branch (optional)
              </label>
              <TextInput
                value={line.siteName}
                placeholder="e.g. Westlands Branch, City Center"
                onChange={(e) => onChange({ siteName: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-muted mb-1">
                🏷️ Tax Treatment
              </label>
              <Select
                value={line.vatCategory}
                onChange={(e) => onChange({ vatCategory: e.target.value as VatCategory })}
              >
                <option value="standard">Standard 16% VAT</option>
                <option value="zero">Zero-rated (0% VAT)</option>
                <option value="exempt">VAT Exempt</option>
              </Select>
            </div>
            <div>
              <label className="flex items-center gap-2 mb-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={line.optional}
                  onChange={(e) => onChange({ optional: e.target.checked })}
                  className="rounded"
                />
                <span className="font-semibold text-muted">Optional Line (not in total)</span>
              </label>
              {line.optional && (
                <TextInput
                  value={line.optionGroup}
                  placeholder="Option Group (e.g. A, B)"
                  onChange={(e) => onChange({ optionGroup: e.target.value })}
                  className="max-w-28 text-xs"
                />
              )}
            </div>
            {role === "boss" && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-amber-700 dark:text-amber-400 mb-1">
                    🔒 Cost KES
                  </label>
                  <TextInput
                    value={line.cost}
                    inputMode="decimal"
                    placeholder="0.00"
                    onChange={(e) => onChange({ cost: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-amber-700 dark:text-amber-400 mb-1">
                    🔒 Setup KES
                  </label>
                  <TextInput
                    value={line.setup}
                    inputMode="decimal"
                    placeholder="0.00"
                    onChange={(e) => onChange({ setup: e.target.value })}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Component / Material Breakdown (BOM) — Solo items only */}
        {!line.sectionTitle && showBreakdown && (
          <div className="rounded-xl border border-action/25 bg-background/60 p-3.5 grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-line/40">
              <div>
                <p className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <span className="text-action">🧩</span> Raw Materials & Fabrication Breakdown (BOM)
                </p>
                <p className="text-[11px] text-muted">
                  Itemized materials (Perspex, Vinyl, LED, Steel) & fabrication steps for this item.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono font-bold text-action bg-card px-2.5 py-1 rounded-lg border border-action/30">
                  Total Recipe: KES {(breakdownSum / 100).toLocaleString("en-KE", { minimumFractionDigits: 2 })}
                </span>
                {breakdownSum > 0 && (
                  <button
                    type="button"
                    onClick={() => onChange({ price: (breakdownSum / 100).toFixed(2) })}
                    className="rounded-lg bg-action px-2.5 py-1 text-xs font-black text-black hover:bg-action/90 shadow-xs transition-all cursor-pointer"
                    title="Calculate sum of all breakdown components and set as line unit price"
                  >
                    ✨ Set Selling Price: KES {(breakdownSum / 100).toLocaleString("en-KE", { minimumFractionDigits: 2 })}
                  </button>
                )}
                {breakdownSum > 0 && role === "boss" && (
                  <button
                    type="button"
                    onClick={() => onChange({ cost: (breakdownSum / 100).toFixed(2) })}
                    className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-xs font-bold text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 transition-all cursor-pointer"
                    title="Set total material breakdown as internal base cost"
                  >
                    🔒 Set Base Cost: KES {(breakdownSum / 100).toLocaleString("en-KE", { minimumFractionDigits: 2 })}
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              {(line.breakdownItems || []).map((item, bIdx) => (
                <div key={item.id || bIdx} className="flex flex-wrap sm:flex-nowrap items-center gap-2 rounded-lg border border-line/60 bg-card p-2 text-xs">
                  <span className="text-action font-bold">★</span>
                  <TextInput
                    value={item.name}
                    placeholder="Material / Step (e.g. ABS, Printing, Cutting)"
                    onChange={(e) => {
                      const next = [...(line.breakdownItems || [])];
                      next[bIdx] = { ...item, name: e.target.value };
                      onChange({ breakdownItems: next });
                    }}
                    className="flex-1 min-w-32 text-xs py-1"
                  />
                  <div className="w-16">
                    <TextInput
                      type="number"
                      value={item.qty}
                      placeholder="Qty"
                      onChange={(e) => {
                        const next = [...(line.breakdownItems || [])];
                        next[bIdx] = { ...item, qty: Math.max(0, Number(e.target.value) || 0) };
                        const newSum = next.reduce((acc, i) => acc + (i.qty * i.unitPriceCents), 0);
                        const patch: Partial<Draft> = { breakdownItems: next };
                        if (!line.price || line.price === "0" || line.price === "0.00") {
                          patch.price = (newSum / 100).toFixed(2);
                        }
                        onChange(patch);
                      }}
                      className="text-xs py-1"
                    />
                  </div>
                  <div className="w-20">
                    <TextInput
                      value={item.unit}
                      placeholder="Unit"
                      onChange={(e) => {
                        const next = [...(line.breakdownItems || [])];
                        next[bIdx] = { ...item, unit: e.target.value };
                        onChange({ breakdownItems: next });
                      }}
                      className="text-xs py-1"
                    />
                  </div>
                  <div className="w-28">
                    <TextInput
                      value={item.unitPriceCents > 0 ? (item.unitPriceCents / 100).toString() : ""}
                      placeholder="Rate (KES)"
                      inputMode="decimal"
                      onChange={(e) => {
                        const val = Math.round((parseFloat(e.target.value) || 0) * 100);
                        const next = [...(line.breakdownItems || [])];
                        next[bIdx] = { ...item, unitPriceCents: val };
                        const newSum = next.reduce((acc, i) => acc + (i.qty * i.unitPriceCents), 0);
                        const patch: Partial<Draft> = { breakdownItems: next };
                        if (!line.price || line.price === "0" || line.price === "0.00") {
                          patch.price = (newSum / 100).toFixed(2);
                        }
                        onChange(patch);
                      }}
                      className="text-xs py-1 font-mono text-right"
                    />
                  </div>
                  <div className="w-24 text-right font-mono font-bold text-ink">
                    KES {((item.qty * item.unitPriceCents) / 100).toLocaleString("en-KE", { minimumFractionDigits: 2 })}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = (line.breakdownItems || []).filter((_, i) => i !== bIdx);
                      onChange({ breakdownItems: next });
                    }}
                    className="text-danger hover:text-danger/80 px-1 font-bold cursor-pointer"
                    aria-label="Remove component"
                  >
                    ✕
                  </button>
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const newItem = {
                      id: crypto.randomUUID(),
                      name: "",
                      qty: 1,
                      unit: "pcs",
                      unitPriceCents: 0,
                    };
                    onChange({ breakdownItems: [...(line.breakdownItems || []), newItem] });
                  }}
                  className="rounded-lg border border-line bg-background/80 px-2.5 py-1 text-xs font-semibold text-action hover:bg-action/10 hover:border-action/30 cursor-pointer"
                >
                  + Add Component (ABS, Printing, Cutting, etc.)
                </button>

                {line.breakdownItems && line.breakdownItems.length > 0 && (
                  <span className="text-xs font-semibold text-muted">
                    Component Subtotal: <strong className="text-ink font-mono">KES {(breakdownSum / 100).toLocaleString("en-KE", { minimumFractionDigits: 2 })}</strong>
                  </span>
                )}
              </div>

              {/* Quick material preset chips */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[
                  "Perspex", "Printing", "Cutting / CNC", "LED Lights", "F2 Adhesive",
                  "Insulation", "Celluka", "Wire & Cabling", "Steel / RHS", "Vinyl", "Labour & Install"
                ].map((chipName) => (
                  <button
                    key={chipName}
                    type="button"
                    onClick={() => {
                      const newItem = { id: crypto.randomUUID(), name: chipName, qty: 1, unit: "pcs", unitPriceCents: 0 };
                      onChange({ breakdownItems: [...(line.breakdownItems || []), newItem] });
                    }}
                    className="rounded-full border border-line bg-background/80 px-2 py-0.5 text-[11px] font-semibold text-muted hover:bg-action/10 hover:text-action hover:border-action/30 cursor-pointer transition-colors"
                  >
                    + {chipName}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Save dropdown (PDF / Word) ───────────────────────────────────────────────

function SaveDropdown({
  onSavePdf,
  onSaveWord,
}: {
  onSavePdf: () => void;
  onSaveWord: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  // Close on outside click
  React.useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <div className="inline-flex rounded-xl overflow-hidden border border-[#c4962c] shadow-xs">
        {/* Primary action: PDF */}
        <button
          type="button"
          onClick={() => { onSavePdf(); setOpen(false); }}
          className="inline-flex items-center gap-1.5 bg-[#c4962c] px-3.5 py-2 text-xs font-extrabold text-[#1c1914] hover:bg-[#b08422] transition-colors active:scale-95"
          title="Save clean 1-page PDF directly to device"
        >
          <span>⬇️</span>
          <span>Save PDF</span>
        </button>
        {/* Chevron to open dropdown */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center border-l border-[#b08422] bg-[#c4962c] px-2 py-2 text-[#1c1914] hover:bg-[#b08422] transition-colors active:scale-95"
          title="More export options"
          aria-label="Save options"
        >
          <svg className="size-3" viewBox="0 0 12 12" fill="currentColor">
            <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {open && (
        <div className="absolute right-0 top-full mt-1 z-50 min-w-[160px] rounded-xl border border-line bg-card shadow-xl overflow-hidden">
          <button
            type="button"
            onClick={() => { onSavePdf(); setOpen(false); }}
            className="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-ink hover:bg-action/10 transition-colors"
          >
            <span>📄</span>
            <span>Save as PDF</span>
          </button>
          <button
            type="button"
            onClick={() => { onSaveWord(); setOpen(false); }}
            className="flex w-full items-center gap-2.5 border-t border-line/60 px-4 py-2.5 text-xs font-bold text-ink hover:bg-action/10 transition-colors"
          >
            <span>📝</span>
            <span>Save as Word (.docx)</span>
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Main editor ──────────────────────────────────────────────────────────────

export function QuoteEditor({
  quoteId,
  initialClientId,
  initialCatalogItemId,
  company,
  role,
}: {
  quoteId: string;
  initialClientId?: string;
  initialCatalogItemId?: string;
  company: Company;
  role: string;
}) {
  const navigate = useNavigate();
  const fresh = quoteId === "new";
  const [clients, setClients] = useState<Client[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [division, setDivision] = useState<"branding" | "signage">("branding");
  const [clientId, setClientId] = useState(initialClientId || "");
  const [projectTitle, setProjectTitle] = useState("");
  const [clientRef, setClientRef] = useState("");
  const [vatMode, setVatMode] = useState<"exclusive" | "inclusive">("exclusive");
  const [discountKind, setDiscountKind] = useState<"none" | "percent" | "fixed">("none");
  const [discountValue, setDiscountValue] = useState("0");
  const [validity, setValidity] = useState("");
  const [terms, setTerms] = useState(company.defaultTerms);
  const [notes, setNotes] = useState("");
  const [costNotes, setCostNotes] = useState("");
  const [tender, setTender] = useState(false);
  const [customPaymentDate, setCustomPaymentDate] = useState("");
  const [lines, setLines] = useState<Draft[]>([blank()]);
  const [status, setStatus] = useState("draft");
  const [number, setNumber] = useState("");
  const [revision, setRevision] = useState(1);
  const [locked, setLocked] = useState(false);
  const [preview, setPreview] = useState(false);
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [showQuickClient, setShowQuickClient] = useState(false);
  const [quickClientName, setQuickClientName] = useState("");
  const [quickClientPhone, setQuickClientPhone] = useState("");
  const [quickClientSaving, setQuickClientSaving] = useState(false);
  const [pastQuotes, setPastQuotes] = useState<Awaited<ReturnType<typeof listQuotes>>>([]);
  const [jobCards, setJobCards] = useState<Awaited<ReturnType<typeof listJobCards>>>([]);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [breakdownDisplayMode, setBreakdownDisplayMode] = useState<"detailed" | "summary">("summary");
  const [showClientLogo, setShowClientLogo] = useState(true);
  const [clientRateCard, setClientRateCard] = useState<RateCard | null>(null);

  // ── LPO Modal ─────────────────────────────────────────────────────────────
  const [showLpoModal, setShowLpoModal] = useState(false);
  const [pendingLpoResolve, setPendingLpoResolve] = useState<((v: string) => void) | null>(null);
  const [lpoInput, setLpoInput] = useState("");

  // ── Dirty / save tracking ─────────────────────────────────────────────────
  // loadedRef becomes true after the initial server data populates the form,
  // so that loading a quote doesn't immediately mark the form dirty.
  const loadedRef = useRef(false);
  const [dirty, setDirty] = useState(false);
  const savedRef = useRef(false);

  // ── Data loading ──────────────────────────────────────────────────────────

  useEffect(() => {
    listClients({ data: "" }).then((rows) => setClients(rows)).catch(() => undefined);
    listCatalog().then((items) => {
      setCatalog(items);
      if (fresh && initialCatalogItemId) {
        const item = items.find((entry) => entry.id === initialCatalogItemId);
        if (item) {
          const row = blank();
          row.description = item.name;
          row.spec = item.description || "";
          row.pricingType = item.pricingType;
          row.unit = item.unit;
          row.price = formatKes(item.defaultPriceCents);
          row.cost = item.defaultCostCents ? formatKes(item.defaultCostCents) : "";
          row.setup = item.setupFeeCents ? formatKes(item.setupFeeCents) : "";
          row.vatCategory = item.vatCategory;
          if (item.breakdownItems && item.breakdownItems.length > 0) {
            row.breakdownItems = item.breakdownItems.map((b) => ({ ...b, id: Math.random().toString(36).slice(2, 9) }));
          }
          setLines([row]);
          setDivision(item.division);
        }
      }
    }).catch(() => undefined);
    if (fresh) {
      listQuotes()
        .then((rows) => setPastQuotes(rows.filter((q) => !q.isTemplate)))
        .catch(() => undefined);
      listJobCards()
        .then(setJobCards)
        .catch(() => undefined);
    }
  }, [fresh, initialCatalogItemId]);

  useEffect(() => {
    if (!clientId) {
      setContactPhone("");
      setContactEmail("");
      setClientRateCard(null);
      return;
    }
    getClientActiveRateCard({ data: clientId })
      .then((rc) => setClientRateCard(rc))
      .catch(() => setClientRateCard(null));

    getClient({ data: clientId })
      .then((payload) => {
        const primary =
          payload.client.contacts?.find((c) => c.primaryQuotes) ||
          payload.client.contacts?.[0];
        if (primary) {
          setContactPhone(primary.phone || primary.whatsapp || "");
          setContactEmail(primary.email || "");
        }
      })
      .catch(() => undefined);
  }, [clientId]);

  useEffect(() => {
    if (fresh) return;
    getQuote({ data: quoteId })
      .then((payload) => {
        const quote = payload.quote;
        setDivision(quote.division);
        setClientId(quote.clientId);
        setProjectTitle(quote.projectTitle);
        setClientRef(quote.clientRef);
        setVatMode(quote.vatMode);
        setDiscountKind(quote.discountKind);
        setDiscountValue(
          quote.discountKind === "percent"
            ? String(quote.discountValue / 100)
            : formatKes(quote.discountValue),
        );
        setValidity(quote.validityUntil);
        setTerms(quote.terms);
        setNotes(quote.internalNotes);
        setCostNotes(quote.costNotes);
        setTender(quote.tender);
        setLines(quote.lines.map(fromDoc));
        setStatus(quote.status);
        setNumber(quote.number);
        setRevision(quote.revision);
        setLocked(!quote.isTemplate && !["draft", "rejected"].includes(quote.status));
        if (quote.breakdownDisplayMode) setBreakdownDisplayMode(quote.breakdownDisplayMode);
        if (quote.showClientLogo !== undefined) setShowClientLogo(quote.showClientLogo);
      })
      .catch(() => undefined);
  }, [fresh, quoteId]);

  useEffect(() => {
    const client = clients.find((item) => item.id === clientId);
    const contact =
      client?.contacts?.find((item) => item.primaryQuotes) ?? client?.contacts?.[0];
    setContactPhone(contact?.whatsapp || contact?.phone || "");
    setContactEmail(contact?.email || "");
  }, [clients, clientId]);

  // Mark form as "loaded" one tick after data settles, then track dirty state
  useEffect(() => {
    const t = setTimeout(() => { loadedRef.current = true; }, 50);
    return () => clearTimeout(t);
  // Run once on mount
   
  }, []);

  useEffect(() => {
    if (!loadedRef.current) return;
    setDirty(true);
    savedRef.current = false;
   
  }, [projectTitle, clientId, clientRef, vatMode, discountKind, discountValue,
      validity, terms, notes, costNotes, tender, division, lines]);

  // ── LocalStorage draft autosave ───────────────────────────────────────────
  // Saves form state every 800 ms after any change. Cleared on server save.
  const draftKey = `tl-quote-draft-${quoteId}`;
  const [draftSaved, setDraftSaved] = useState(false);

  // Restore draft on mount (only for new quotes where no server data exists)
  useEffect(() => {
    if (!fresh) return;
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const saved = JSON.parse(raw) as {
        projectTitle: string; clientId: string; clientRef: string;
        vatMode: "exclusive" | "inclusive"; discountKind: "none" | "percent" | "fixed";
        discountValue: string; validity: string; terms: string; notes: string;
        costNotes: string; tender: boolean; division: "branding" | "signage"; lines: Draft[];
      };
      // Only restore if there's meaningful content
      if (saved.projectTitle || saved.lines?.some((l) => l.description)) {
        setProjectTitle(saved.projectTitle ?? "");
        setClientId(saved.clientId ?? "");
        setClientRef(saved.clientRef ?? "");
        setVatMode(saved.vatMode ?? "exclusive");
        setDiscountKind(saved.discountKind ?? "none");
        setDiscountValue(saved.discountValue ?? "0");
        setValidity(saved.validity ?? "");
        setTerms(saved.terms ?? company.defaultTerms);
        setNotes(saved.notes ?? "");
        setCostNotes(saved.costNotes ?? "");
        setTender(saved.tender ?? false);
        setDivision(saved.division ?? "branding");
        if (saved.lines?.length) setLines(saved.lines);
        setDraftSaved(true);
        import("sonner").then(({ toast }) =>
          toast.info("Draft restored from local storage", { duration: 4000 })
        ).catch(() => undefined);
      }
    } catch { /* ignore parse errors */ }
  // Run once on mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced write to localStorage when form is dirty
  useEffect(() => {
    if (!loadedRef.current || !dirty) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({
          projectTitle, clientId, clientRef, vatMode, discountKind, discountValue,
          validity, terms, notes, costNotes, tender, division, lines,
        }));
        setDraftSaved(true);
      } catch { /* quota exceeded — silently ignore */ }
    }, 800);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectTitle, clientId, clientRef, vatMode, discountKind, discountValue,
      validity, terms, notes, costNotes, tender, division, lines, dirty]);

  // Clear draft from localStorage after a successful server save
  const clearLocalDraft = () => {
    try { localStorage.removeItem(draftKey); } catch { /* ignore */ }
    setDraftSaved(false);
  };

  // ── Computed totals ───────────────────────────────────────────────────────

  const docs = useMemo(() => lines.map(toDoc), [lines]);
  const discount =
    discountKind === "percent"
      ? Math.round((Number(discountValue) || 0) * 100)
      : (parseKes(discountValue) ?? 0);
  const totals = useMemo(
    () =>
      calculate({
        lines: docs,
        vatMode,
        vatRateBps: company.vatRateBps,
        discountKind,
        discountValue: discount,
        selectedOptions: ["A", "B", "C"],
        withholdingBps: 0,
        withholdingVatBps: 0,
        paymentsCents: 0,
        creditsCents: 0,
      }),
    [docs, vatMode, company.vatRateBps, discountKind, discount],
  );

  const quoteView: Quotation = {
    id: quoteId,
    rootId: quoteId,
    number,
    revision,
    division,
    clientId,
    contactId: "",
    projectTitle,
    clientRef,
    status,
    vatMode,
    discountKind,
    discountValue: discount,
    selectedOptions: ["A"],
    validityUntil: validity,
    terms,
    internalNotes: notes,
    costNotes,
    preparedBy: "",
    lines: docs,
    totals,
    isTemplate: false,
    templateName: "",
    tender,
    updatedAt: new Date().toISOString(),
    breakdownDisplayMode,
    showClientLogo,
  };

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleQuickAddClient = async () => {
    if (!quickClientName.trim()) return;
    setQuickClientSaving(true);
    try {
      const res = await saveClient({
        data: {
          name: quickClientName.trim(),
          town: "Nairobi",
          clientType: "Direct",
          flag: "active",
          paymentTermsDays: 14,
        },
      });
      if (res?.client) {
        if (quickClientPhone.trim()) {
          await saveContact({
            data: {
              clientId: res.client.id,
              name: quickClientName.trim(),
              phone: quickClientPhone.trim(),
              whatsapp: quickClientPhone.trim(),
              primaryQuotes: true,
            },
          }).catch(() => undefined);
        }
        setClients((prev) => [...prev, res.client]);
        setClientId(res.client.id);
        if (quickClientPhone.trim()) setContactPhone(quickClientPhone.trim());
        setQuickClientName("");
        setQuickClientPhone("");
        setShowQuickClient(false);
      }
    } finally {
      setQuickClientSaving(false);
    }
  };

  const loadFromPastQuote = async (pastId: string) => {
    if (!pastId) return;
    try {
      const payload = await getQuote({ data: pastId });
      const q = payload.quote;
      setDivision(q.division);
      setProjectTitle(q.projectTitle ? `${q.projectTitle} (copy)` : "");
      setClientRef(q.clientRef);
      setVatMode(q.vatMode);
      setDiscountKind(q.discountKind);
      setDiscountValue(
        q.discountKind === "percent"
          ? String(q.discountValue / 100)
          : formatKes(q.discountValue),
      );
      setTerms(q.terms);
      setNotes(q.internalNotes);
      setCostNotes(q.costNotes);
      setLines(
        q.lines
          .map(fromDoc)
          .map((l) => ({ ...l, id: Math.random().toString(36).slice(2) })),
      );
    } catch {
      /* ignore */
    }
  };

  const loadFromJobCard = async (jobCardId: string) => {
    if (!jobCardId) return;
    try {
      const card = await getJobCard({ data: jobCardId });
      if (!card) return;
      if (card.clientId) setClientId(card.clientId);
      if (card.division) setDivision(card.division);
      setProjectTitle(
        card.repairsWorks
          ? `${card.number} — ${card.repairsWorks}`
          : `${card.number} — ${card.clientTitle || "Job Card"}`
      );
      setClientRef(card.number || "");

      let currentSectionTitle = "";
      const importedDrafts: Draft[] = [];

      for (const jLine of card.lines) {
        const rawDesc = jLine.description.trim();
        if (rawDesc.startsWith("──") && rawDesc.endsWith("──")) {
          currentSectionTitle = rawDesc.replace(/^──\s*/, "").replace(/\s*──$/, "").trim();
          continue;
        }

        let width = "";
        let height = "";
        let length = "";
        let pricingType: PricingType = "piece";
        let unit = "pcs";
        let cleanDesc = rawDesc;

        const areaMatch = cleanDesc.match(/\[(\d+)\s*[×x]\s*(\d+)\s*mm\]/i);
        const linearMatch = cleanDesc.match(/\[(\d+)\s*mm\]/i);

        if (areaMatch) {
          width = areaMatch[1]!;
          height = areaMatch[2]!;
          pricingType = "sqm";
          unit = "m²";
          cleanDesc = cleanDesc.replace(areaMatch[0], "").trim();
        } else if (linearMatch) {
          length = linearMatch[1]!;
          pricingType = "linear";
          unit = "m";
          cleanDesc = cleanDesc.replace(linearMatch[0], "").trim();
        }

        importedDrafts.push({
          ...blank(),
          id: Math.random().toString(36).slice(2),
          description: cleanDesc,
          pricingType,
          unit,
          qty: String(jLine.qty || 1),
          price: jLine.unitPriceCents ? formatKes(jLine.unitPriceCents) : "",
          width,
          height,
          length,
          dimUnit: "mm",
          sectionTitle: currentSectionTitle,
          breakdownItems: jLine.breakdownItems ? jLine.breakdownItems.map((b) => ({ ...b })) : [],
        });
      }

      if (importedDrafts.length > 0) {
        setLines(importedDrafts);
      }
    } catch {
      /* ignore */
    }
  };

  const update = (id: string, patch: Partial<Draft>) =>
    setLines((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  const addFromCatalog = (itemId: string) => {
    const item = catalog.find((entry) => entry.id === itemId);
    if (!item) return;
    const row = blank();
    row.description = item.name;
    row.spec = item.description || "";
    row.pricingType = item.pricingType;
    row.unit = item.unit;
    row.price = formatKes(item.defaultPriceCents);
    row.cost = item.defaultCostCents ? formatKes(item.defaultCostCents) : "";
    row.setup = item.setupFeeCents ? formatKes(item.setupFeeCents) : "";
    row.vatCategory = item.vatCategory;
    if (item.breakdownItems && item.breakdownItems.length > 0) {
      row.breakdownItems = item.breakdownItems.map((b) => ({ ...b, id: Math.random().toString(36).slice(2, 9) }));
    }
    setLines((rows) => [...rows.filter((line) => line.description || line.price), row]);
    setDivision(item.division);
  };

  const addFromRateCard = (itemId: string) => {
    if (!clientRateCard) return;
    const item = clientRateCard.items?.find((entry) => entry.id === itemId);
    if (!item) return;
    const row = blank();
    row.description = item.name + (item.sizeSpec ? ` (${item.sizeSpec})` : "");
    row.pricingType = item.pricingType || "piece";
    row.unit = item.unit || "pcs";
    row.qty = String(item.minOrderQty || 1);
    row.price = (item.baseRateCents / 100).toString();
    row.cost = item.floorCostCents ? (item.floorCostCents / 100).toString() : "";
    if (item.breakdownItems && item.breakdownItems.length > 0) {
      row.breakdownItems = item.breakdownItems.map((b) => ({ ...b, id: Math.random().toString(36).slice(2, 9) }));
    }
    setLines((rows) => [...rows.filter((line) => line.description || line.price), row]);
    if (clientRateCard.division === "signage") {
      setDivision("signage");
    } else if (clientRateCard.division === "branding") {
      setDivision("branding");
    }
  };

  const createDeliverableGroup = (name?: string) => {
    const existingTitles = new Set(lines.map((l) => l.sectionTitle?.trim()).filter(Boolean));
    const nextNum = existingTitles.size + 1;
    const defaultTitle = name?.trim() || `${nextNum}. Deliverable Package Name`;
    const newComponent: Draft = {
      ...blank(),
      sectionTitle: defaultTitle,
    };
    setLines((rows) => {
      if (rows.length === 1 && !rows[0]!.description && !rows[0]!.price && !rows[0]!.sectionTitle) {
        return [newComponent];
      }
      return [...rows, newComponent];
    });
  };

  const addComponentToSection = (
    sectionTitle: string,
    preset?: { name: string; pricingType: PricingType; unit: string }
  ) => {
    const newRow: Draft = {
      ...blank(),
      sectionTitle,
      description: preset?.name || "",
      pricingType: preset?.pricingType || "piece",
      unit: preset?.unit || "pcs",
    };
    setLines((rows) => [...rows, newRow]);
  };

  const save = () =>
    run("Quotation saved", async () => {
      const saved = await saveQuote({
        data: {
          id: fresh ? undefined : quoteId,
          division,
          clientId,
          projectTitle,
          clientRef,
          vatMode,
          discountKind,
          discountValue: discount,
          selectedOptions: ["A"],
          validityUntil: validity,
          terms,
          internalNotes: notes,
          costNotes,
          tender,
          lines: docs,
          breakdownDisplayMode,
          showClientLogo,
        },
      });
      if (saved && fresh)
        navigate({ to: "/quotes/$quoteId", params: { quoteId: saved.quote.id } });
      savedRef.current = true;
      clearLocalDraft();
      return saved;
    });

  // Auto-save silently when navigating away with unsaved changes
  useBlocker({
    condition: dirty && !savedRef.current && !locked,
    blockerFn: async () => {
      try {
        const saved = await saveQuote({
          data: {
            id: fresh ? undefined : quoteId,
            division,
            clientId,
            projectTitle,
            clientRef,
            vatMode,
            discountKind,
            discountValue: discount,
            selectedOptions: ["A"],
            validityUntil: validity,
            terms,
            internalNotes: notes,
            costNotes,
            tender,
            lines: docs,
          },
        });
        // If it was a new quote, update the URL so back-nav lands on the saved quote
        if (saved && fresh) {
          navigate({ to: "/quotes/$quoteId", params: { quoteId: saved.quote.id } });
        }
        savedRef.current = true;
        return false; // allow navigation
      } catch {
        // Auto-save failed — ask the user
        return !window.confirm(
          "Auto-save failed. Leave without saving?\n\nPress OK to leave, Cancel to stay.",
        );
      }
    },
  });

  const selectedClient = clients.find((c) => c.id === clientId);
  const statusCfg = STATUS_CONFIG[status] ?? STATUS_CONFIG["draft"]!;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="grid gap-4 pb-28 lg:pb-4">
      {/* ── Unified Sticky Top Header ── */}
      <div className="sticky top-0 z-30 -mx-4 -mt-4 mb-3 flex flex-wrap items-center justify-between gap-2.5 border-b border-line/70 bg-card/95 px-4 py-2.5 backdrop-blur-md shadow-2xs sm:-mx-6 sm:px-6 sm:-mt-6">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            to="/quotes"
            className="flex h-9 items-center gap-1.5 rounded-xl border border-line bg-background/60 px-3 text-xs font-bold text-ink hover:border-action/40 hover:text-action transition-all shrink-0 active:scale-95"
          >
            <span>←</span>
            <span className="hidden sm:inline">Quotations</span>
            <span className="sm:hidden">Back</span>
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="truncate font-display text-sm font-extrabold sm:text-base text-ink">
                {fresh ? "New Quotation" : number || "Quotation"}
              </h1>
              {revision > 1 && (
                <span className="text-xs font-semibold text-muted">Rev {revision}</span>
              )}
              {!fresh && (
                <span
                  className={[
                    "rounded-full border px-2 py-0.2 text-[10px] font-bold capitalize",
                    statusCfg.color,
                  ].join(" ")}
                >
                  {statusCfg.label}
                </span>
              )}
              {tender && (
                <span className="rounded-full border border-amber-400/40 bg-amber-50 px-2 py-0.2 text-[10px] font-bold text-amber-700 dark:bg-amber-900/20 dark:text-amber-400">
                  Tender
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-muted">
              {division === "signage" ? "Touchline Signage" : "Touchline Branding"}
              {selectedClient ? ` · ${selectedClient.name}` : ""}
              {projectTitle ? ` · ${projectTitle}` : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {/* Local draft badge */}
          {draftSaved && dirty && !savedRef.current && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-50/80 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:bg-amber-900/20 dark:text-amber-400">
              <span className="size-1.5 rounded-full bg-amber-500 animate-pulse" />
              <span className="hidden sm:inline">Draft saved</span>
              <button
                type="button"
                onClick={() => setDraftSaved(false)}
                className="ml-0.5 rounded-full hover:bg-amber-500/20 px-1 text-xs font-bold leading-none"
                title="Dismiss"
              >
                ✕
              </button>
            </span>
          )}

          <Button
            variant="ghost"
            className="h-9 text-xs px-3 font-bold"
            onClick={() => setPreview((v) => !v)}
          >
            {preview ? "✏️ Edit" : "👁 Preview"}
          </Button>

          {!locked && role !== "viewer" ? (
            <Button className="h-9 text-xs px-3.5 font-bold" onClick={() => void save()}>
              💾 Save
            </Button>
          ) : null}

          {/* More actions for existing quote */}
          {!fresh && (
            <div className="flex items-center gap-1">
              {locked && role !== "viewer" && (
                <Button
                  variant="ghost"
                  className="h-9 text-xs px-2.5"
                  onClick={() =>
                    void run("Revision created", () =>
                      reviseQuote({ data: quoteId }).then((q) =>
                        navigate({ to: "/quotes/$quoteId", params: { quoteId: q.quote.id } }),
                      ),
                    )
                  }
                >
                  🔄 Revise
                </Button>
              )}
              <Button
                variant="ghost"
                className="h-9 text-xs px-2.5"
                onClick={() =>
                  void run("Template copied to new quote", () =>
                    duplicateQuote({ data: quoteId }).then((q) =>
                      navigate({ to: "/quotes/$quoteId", params: { quoteId: q.quote.id } }),
                    ),
                  )
                }
                title="Copy as new quote"
              >
                📄 Copy
              </Button>
              {role !== "viewer" && (
                <Button
                  variant="ghost"
                  className="h-9 text-xs px-2.5 text-red-600 hover:text-red-700 hover:bg-red-500/10"
                  onClick={() => setShowDeleteModal(true)}
                  title="Delete quote"
                >
                  🗑
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Speed-up Pickers (New quotes only: from past quote or from job card) ── */}
      {fresh && !preview && (pastQuotes.length > 0 || jobCards.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {pastQuotes.length > 0 && (
            <div className="rounded-2xl border border-action/30 bg-action/5 p-4 flex flex-col justify-between gap-2.5">
              <div>
                <p className="text-xs font-bold text-action">⚡ Speed up — start from a past quote</p>
                <p className="text-[11px] text-muted">
                  Copy lines, dimensions &amp; specs from any previous quotation
                </p>
              </div>
              <Select
                className="w-full text-xs"
                value=""
                onChange={(e) => {
                  void loadFromPastQuote(e.target.value);
                  e.target.value = "";
                }}
              >
                <option value="">Choose a past quote to copy from…</option>
                {pastQuotes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.number || "Draft"} · {item.clientName || "Client"} ·{" "}
                    {item.projectTitle || "Project"}
                  </option>
                ))}
              </Select>
            </div>
          )}

          {jobCards.length > 0 && (
            <div className="rounded-2xl border border-action/30 bg-action/5 p-4 flex flex-col justify-between gap-2.5">
              <div>
                <p className="text-xs font-bold text-action">🛠️ Speed up — import from a Job Card</p>
                <p className="text-[11px] text-muted">
                  Import client, workshop measurements &amp; items from an active Job Card
                </p>
              </div>
              <Select
                className="w-full text-xs"
                value=""
                onChange={(e) => {
                  void loadFromJobCard(e.target.value);
                  e.target.value = "";
                }}
              >
                <option value="">Choose a Job Card to import from…</option>
                {jobCards.map((jc) => (
                  <option key={jc.id} value={jc.id}>
                    {jc.number} · {jc.clientTitle || "Client"} ·{" "}
                    {jc.repairsWorks || jc.docDate || "Job Card"}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>
      )}

      {/* ── Preview mode ── */}
      {preview ? (
        <div>
          {/* Sticky preview toolbar */}
          <div className="no-print sticky top-[52px] z-20 -mx-4 mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line/60 bg-card/95 px-4 py-2.5 backdrop-blur-md shadow-xs sm:-mx-6 sm:px-6">
            {/* Left: breakdown mode toggle */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-muted hidden sm:inline">View:</span>
              <div className="inline-flex rounded-lg border border-line bg-background p-0.5 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setBreakdownDisplayMode("summary")}
                  className={[
                    "rounded-md px-3 py-1 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer",
                    breakdownDisplayMode === "summary"
                      ? "bg-action text-black font-black shadow-xs"
                      : "text-muted hover:text-ink",
                  ].join(" ")}
                >
                  <span>📦</span>
                  <span>Summary</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBreakdownDisplayMode("detailed")}
                  className={[
                    "rounded-md px-3 py-1 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer",
                    breakdownDisplayMode === "detailed"
                      ? "bg-action text-black font-black shadow-xs"
                      : "text-muted hover:text-ink",
                  ].join(" ")}
                >
                  <span>📑</span>
                  <span>Detailed</span>
                </button>
              </div>
              <span className="text-[10px] text-muted hidden md:inline">
                {breakdownDisplayMode === "detailed"
                  ? "Showing component breakdown"
                  : "Lump-sum view (client-facing)"}
              </span>
            </div>
            {/* Right: export & send actions */}
            <div className="flex flex-wrap items-center gap-1.5">
              {/* ── Unified Save dropdown: PDF or Word ── */}
              <SaveDropdown
                onSavePdf={() => triggerSavePdf()}
                onSaveWord={() => {
                  const clientName = clients.find((c) => c.id === clientId)?.name || "Client";
                  void downloadQuotationDocx(quoteView, company, clientName);
                }}
              />
              {!fresh && (
                <>
                  <Button
                    variant="primary"
                    className="h-9 text-xs px-3"
                    onClick={() =>
                      void run("Creating delivery note", async () => {
                        const curClient = clients.find((c) => c.id === clientId);
                        const del = await createDeliveryFromQuote({
                          data: {
                            quoteId,
                            recipientName: curClient?.primaryContactName || curClient?.name || "",
                            deliveryAddress: curClient?.physicalAddress || curClient?.town || "",
                          },
                        });
                        navigate({ to: "/deliveries/$deliveryId", params: { deliveryId: del.id } });
                      })
                    }
                    title="Generate an official Delivery Note from these items"
                  >
                    <span className="sm:hidden">🚚</span>
                    <span className="hidden sm:inline">🚚 Delivery Note</span>
                  </Button>
                  <Button
                    variant="ghost"
                    className="h-9 text-xs px-3 font-bold border border-line"
                    onClick={() =>
                      void run("Creating Job Card", async () => {
                        const card = await createJobCardFromQuote({ data: quoteId });
                        navigate({ to: "/job-cards/$jobCardId", params: { jobCardId: card.id } });
                      })
                    }
                    title="Generate an official Workshop / Field Job Card from this quotation"
                  >
                    <span>🛠</span>
                    <span className="hidden sm:inline">Job Card</span>
                  </Button>
                  <CopyLinkButton
                    kind="quote"
                    docId={quoteId}
                    title={`Quotation ${number || ""}`.trim()}
                  />
                  <SendDialog
                    kind="quote"
                    entity="quotation"
                    docId={quoteId}
                    title={`Quotation ${number || ""}`.trim()}
                    messageLine={projectTitle}
                    defaultPhone={contactPhone}
                    defaultEmail={contactEmail}
                    clientId={clientId}
                  />
                </>
              )}
            </div>
          </div>
          <QuotePaper
            company={company}
            quote={quoteView}
            words={amountInWords(totals.grandCents)}
            clientName={clients.find((c) => c.id === clientId)?.name || "Client"}
          />
        </div>
      ) : (
        <>
          {/* ════════════════════════════════════════
              PANEL 1: Header details
              ════════════════════════════════════════ */}
          <Panel>
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Division / Brand */}
              <Field label="Division / Brand">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card p-1.5 shadow-2xs">
                    <img
                      src={division === "signage" ? "/brand/signage-dark.png" : "/brand/branding-dark.png"}
                      alt={division}
                      className="theme-light-only max-h-full max-w-full object-contain"
                    />
                    <img
                      src={division === "signage" ? "/brand/signage-light.png" : "/brand/branding-light.png"}
                      alt={division}
                      className="theme-dark-only max-h-full max-w-full object-contain"
                    />
                  </div>
                  <Select
                    className="flex-1"
                    value={division}
                    onChange={(e) =>
                      setDivision(e.target.value === "signage" ? "signage" : "branding")
                    }
                  >
                    <option value="branding">Touchline Branding (Apparel, Promo, Print)</option>
                    <option value="signage">Touchline Signage (3D, LED, Boards, Outdoor)</option>
                  </Select>
                </div>
              </Field>

              {/* Client picker */}
              <div>
                <div className="flex items-center justify-between pb-1.5">
                  <label className="text-xs font-semibold text-muted uppercase tracking-wider">
                    Client
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowQuickClient((v) => !v)}
                    className="text-xs font-semibold text-action hover:underline"
                  >
                    {showQuickClient ? "Cancel" : "+ Quick Add"}
                  </button>
                </div>
                {showQuickClient ? (
                  <div className="rounded-xl border border-line bg-background/50 p-3 grid gap-2">
                    <TextInput
                      placeholder="Company or client name"
                      value={quickClientName}
                      onChange={(e) => setQuickClientName(e.target.value)}
                    />
                    <TextInput
                      type="tel"
                      placeholder="WhatsApp / phone (e.g. 0712 345 678)"
                      value={quickClientPhone}
                      onChange={(e) => setQuickClientPhone(e.target.value)}
                    />
                    <Button
                      type="button"
                      disabled={quickClientSaving || !quickClientName.trim()}
                      onClick={() => void handleQuickAddClient()}
                      className="text-xs py-1.5 h-auto"
                    >
                      {quickClientSaving ? "Saving…" : "Save & Select Client"}
                    </Button>
                  </div>
                ) : (
                  <Select value={clientId} onChange={(e) => setClientId(e.target.value)}>
                    <option value="">— Choose client —</option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.name}
                      </option>
                    ))}
                  </Select>
                )}
                {selectedClient && (
                  <p className="mt-1.5 text-[11px] text-muted">
                    📞 {contactPhone || "No phone"} · ✉ {contactEmail || "No email"}
                  </p>
                )}
              </div>

              {/* Project title */}
              <Field label="Project / job title">
                <TextInput
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  placeholder="e.g. Fascia signage for 5 branches"
                />
              </Field>

              {/* Client reference */}
              <Field label="Client reference / LPO / tender #">
                <TextInput
                  value={clientRef}
                  onChange={(e) => setClientRef(e.target.value)}
                  placeholder="Optional"
                />
              </Field>

              {/* VAT mode */}
              <Field label="Price display mode">
                <Select
                  value={vatMode}
                  onChange={(e) =>
                    setVatMode(e.target.value === "inclusive" ? "inclusive" : "exclusive")
                  }
                >
                  <option value="exclusive">VAT exclusive (prices shown without VAT)</option>
                  <option value="inclusive">VAT inclusive (VAT already in prices)</option>
                </Select>
              </Field>

              {/* Valid until */}
              <Field label="Valid until">
                <TextInput
                  type="date"
                  value={validity}
                  onChange={(e) => setValidity(e.target.value)}
                />
              </Field>

              {/* Tender flag */}
              <div className="sm:col-span-2">
                <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={tender}
                    onChange={(e) => setTender(e.target.checked)}
                    className="rounded"
                  />
                  <span className="font-medium">This is a tender / RFQ response</span>
                </label>
              </div>
            </div>
          </Panel>

          {/* ════════════════════════════════════════
              PANEL 2: Line items
              ════════════════════════════════════════ */}
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold">Line Items</h2>
                <p className="text-xs text-muted">
                  {lines.filter((l) => !l.optional).length} active ·{" "}
                  {lines.filter((l) => l.optional).length > 0 &&
                    `${lines.filter((l) => l.optional).length} optional`}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {lines.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => createDeliverableGroup()}
                      className="rounded-xl border border-action/40 bg-action/10 px-3 py-1.5 text-xs font-bold text-action hover:bg-action/20 transition-all cursor-pointer shadow-2xs flex items-center gap-1.5"
                      title="Add another deliverable section package"
                    >
                      <span>📑</span>
                      <span className="hidden sm:inline">+ Deliverable Group</span>
                      <span className="sm:hidden">+ Group</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLines((rows) => [...rows, blank()])}
                      className="rounded-xl border border-line bg-card px-3 py-1.5 text-xs font-bold text-ink hover:border-action/40 transition-all cursor-pointer shadow-2xs flex items-center gap-1.5"
                      title="Add a standalone solo item"
                    >
                      <span>📦</span>
                      <span className="hidden sm:inline">+ Solo Item</span>
                      <span className="sm:hidden">+ Solo</span>
                    </button>
                  </>
                )}
                {clientRateCard && clientRateCard.items && clientRateCard.items.length > 0 && (
                  <Select
                    className="max-w-64 text-xs border-action/40 bg-action/5 font-semibold text-action"
                    value=""
                    onChange={(e) => {
                      addFromRateCard(e.target.value);
                      e.target.value = "";
                    }}
                  >
                    <option value="">🏷️ Add from Client Rate Card ({clientRateCard.title})…</option>
                    {clientRateCard.items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} — {formatKes(item.baseRateCents)}/{item.unit || "pc"}
                      </option>
                    ))}
                  </Select>
                )}
                {catalog.filter((item) => item.active).length > 0 && (
                  <Select
                    className="max-w-64 text-xs"
                    value=""
                    onChange={(e) => {
                      addFromCatalog(e.target.value);
                      e.target.value = "";
                    }}
                  >
                    <option value="">📋 Add from catalog…</option>
                    {catalog
                      .filter((item) => item.active)
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.division === "signage" ? "Signage" : "Branding"} · {item.name}
                        </option>
                      ))}
                  </Select>
                )}
              </div>
            </div>


            {/* Client Logo on Document Toggle */}
            {clients.find((c) => c.id === clientId)?.logoUrl && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-action/30 bg-action/5 p-3.5 sm:px-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-action text-black text-sm font-black">
                    🏢
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-ink">Client Co-branding</p>
                      <span className="rounded-full bg-action/15 px-2 py-0.2 text-[10px] font-bold text-action uppercase tracking-wider">
                        Boss Control
                      </span>
                    </div>
                    <p className="text-[11px] text-muted">
                      {showClientLogo
                        ? "Client logo prints alongside Touchline branding on the document header."
                        : "Client logo is hidden — only Touchline branding appears on the document."}
                    </p>
                  </div>
                </div>
                <div className="inline-flex rounded-xl border border-line bg-background p-1 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setShowClientLogo(true)}
                    className={[
                      "rounded-lg px-3 py-1.5 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer",
                      showClientLogo ? "bg-action text-black font-black shadow-xs" : "text-muted hover:text-ink",
                    ].join(" ")}
                  >
                    <span>🏢</span>
                    <span>Show Logo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowClientLogo(false)}
                    className={[
                      "rounded-lg px-3 py-1.5 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer",
                      !showClientLogo ? "bg-action text-black font-black shadow-xs" : "text-muted hover:text-ink",
                    ].join(" ")}
                  >
                    <span>🙈</span>
                    <span>Hide Logo</span>
                  </button>
                </div>
              </div>
            )}

            {/* If no lines: single clean chooser. If lines exist: lines list + bottom continuation */}
            {lines.length === 0 ? (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl border-2 border-action/40 bg-action/[0.04] p-4 sm:p-5 shadow-xs">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-action text-black text-base font-black shrink-0 shadow-2xs">
                    ⚡
                  </span>
                  <div>
                    <p className="text-sm font-extrabold text-ink">
                      Add Items or Deliverable Package:
                    </p>
                    <p className="text-xs text-muted">
                      Choose <strong>Deliverable Section Group</strong> to bundle signage/installation components, or <strong>Solo Item</strong> for individual products.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => createDeliverableGroup()}
                    className="flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl bg-action text-black font-black px-4 py-2.5 text-xs hover:bg-action/90 shadow-2xs transition-all cursor-pointer"
                  >
                    <span>📑</span>
                    <span>+ Deliverable Section Group</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLines([blank()])}
                    className="flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl border border-line bg-card text-ink font-bold px-4 py-2.5 text-xs hover:border-action/50 transition-all cursor-pointer shadow-2xs"
                  >
                    <span>📦</span>
                    <span>+ Solo / Standalone Item</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Lines List with Visual Section Containers */
              <div className="grid gap-4">
                {(() => {
                type Group = {
                  title: string | null;
                  items: { line: Draft; originalIndex: number }[];
                };
                const groups: Group[] = [];
                let curr: Group | null = null;
                lines.forEach((line, originalIndex) => {
                  const title = line.sectionTitle?.trim() || null;
                  if (!curr || curr.title !== title) {
                    curr = { title, items: [] };
                    groups.push(curr);
                  }
                  curr.items.push({ line, originalIndex });
                });

                return groups.map((group, groupIdx) => {
                  if (!group.title) {
                    // Standalone top-level items
                    return (
                      <div key={`standalone-${groupIdx}`} className="grid gap-3">
                        {group.items.map(({ line, originalIndex }) => (
                          <LineCard
                            key={line.id}
                            line={line}
                            index={originalIndex}
                            indexLabel={String(originalIndex + 1)}
                            role={role}
                            onChange={(patch) => update(line.id, patch)}
                            onRemove={() => setLines((rows) => rows.filter((row) => row.id !== line.id))}
                          />
                        ))}
                      </div>
                    );
                  }

                  // Deliverable Section Container
                  const sectionSubtotal = group.items
                    .filter(({ line }) => !line.optional)
                    .reduce((acc, { line }) => acc + lineTotalCents(line), 0);

                  return (
                    <div
                      key={`section-group-${group.title}-${groupIdx}`}
                      className="rounded-2xl border-2 border-action/40 bg-action/[0.04] p-3 sm:p-4.5 space-y-3.5 shadow-xs"
                    >
                      {/* Section Parent Header Banner (Zero cost of its own, container for child deliverables) */}
                      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-action/20">
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span className="flex size-7 items-center justify-center rounded-xl bg-action text-black font-black text-xs shrink-0 shadow-2xs mt-0.5">
                            §
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-black uppercase tracking-wider text-action">
                                Deliverable Package {groupIdx + 1}
                              </span>
                              <span className="rounded-full bg-action/15 px-2 py-0.2 text-[10px] font-bold text-action">
                                {group.items.length} {group.items.length === 1 ? "component" : "components"}
                              </span>
                            </div>
                            <input
                              type="text"
                              value={group.title}
                              onChange={(e) => {
                                const newTitle = e.target.value;
                                setLines((rows) =>
                                  rows.map((r) =>
                                    r.sectionTitle === group.title ? { ...r, sectionTitle: newTitle } : r
                                  )
                                );
                              }}
                              placeholder="e.g. 1. Main Fascia Signage, 3D Light Box, Reception Wall..."
                              className="w-full bg-transparent font-display font-extrabold text-base sm:text-lg text-ink border-b border-line/40 hover:border-action/60 focus:border-action focus:outline-none transition-colors py-0.5"
                            />
                            {/* Quick name suggestion chips */}
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {[
                                "Main Fascia Signage",
                                "3D Light Box & Letters",
                                "Pylon / Monolith Sign",
                                "Reception Wall Signage",
                                "Window Branding & Film",
                                "Vehicle Branding / Wrap",
                                "Site Preliminaries & Installation",
                              ].map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => {
                                    const newTitle = `${groupIdx + 1}. ${preset}`;
                                    setLines((rows) =>
                                      rows.map((r) =>
                                        r.sectionTitle === group.title ? { ...r, sectionTitle: newTitle } : r
                                      )
                                    );
                                  }}
                                  className="rounded-md border border-line bg-card/70 px-2 py-0.5 text-[10px] font-semibold text-muted hover:text-action hover:border-action/50 cursor-pointer transition-colors"
                                >
                                  {preset}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-bold text-action bg-card rounded-xl px-3 py-1.5 border border-action/30 shadow-2xs font-mono">
                            Package Subtotal: KES {(sectionSubtotal / 100).toLocaleString("en-KE", { minimumFractionDigits: 2 })}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              // Ungroup all items in this section to standalone
                              setLines((rows) =>
                                rows.map((r) =>
                                  r.sectionTitle === group.title ? { ...r, sectionTitle: "" } : r
                                )
                              );
                            }}
                            className="text-xs text-muted hover:text-ink px-2 py-1 rounded-lg border border-line bg-card transition-colors cursor-pointer"
                            title="Ungroup section (turn components into standalone items)"
                          >
                            Ungroup
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              // Delete entire package
                              setLines((rows) => rows.filter((r) => r.sectionTitle !== group.title));
                            }}
                            className="text-xs text-red-600 hover:text-red-700 hover:bg-red-500/10 px-2 py-1 rounded-lg border border-red-500/30 bg-card transition-colors cursor-pointer"
                            title="Remove entire deliverable package"
                          >
                            Remove
                          </button>
                        </div>
                      </div>

                      {/* Child items under this section */}
                      <div className="grid gap-2.5 pl-0 sm:pl-2">
                        {group.items.map(({ line, originalIndex }, itemIdx) => (
                          <LineCard
                            key={line.id}
                            line={line}
                            index={originalIndex}
                            indexLabel={`${groupIdx + 1}.${itemIdx + 1}`}
                            role={role}
                            onChange={(patch) => update(line.id, patch)}
                            onRemove={() => setLines((rows) => rows.filter((row) => row.id !== line.id))}
                          />
                        ))}

                        {/* Direct Component Builder: Fast 1-click addition into this package */}
                        <div className="rounded-xl border border-dashed border-action/40 bg-action/[0.02] p-3 space-y-2 mt-1">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-bold text-action">
                              + Build Components Downwards:
                            </p>
                            <button
                              type="button"
                              onClick={() => addComponentToSection(group.title!)}
                              className="text-xs font-bold text-action hover:underline cursor-pointer"
                            >
                              + Blank Component
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              { label: "+ Acrylic Face", name: "Acrylic / Perspex Face (3mm Opal)", pricingType: "sqm" as const, unit: "m²" },
                              { label: "+ Frame Structure", name: "Steel RHS Frame Structure", pricingType: "linear" as const, unit: "m" },
                              { label: "+ LED Modules & PSU", name: "LED Injection Modules & PSU", pricingType: "piece" as const, unit: "pcs" },
                              { label: "+ Vinyl Graphics", name: "Cast Vinyl Graphics & Overlay", pricingType: "sqm" as const, unit: "m²" },
                              { label: "+ CNC Routing", name: "CNC Cutting & Fabrication", pricingType: "linear" as const, unit: "m" },
                              { label: "+ Site Installation", name: "Site Installation & Rigging", pricingType: "lump" as const, unit: "job" },
                            ].map((preset) => (
                              <button
                                key={preset.label}
                                type="button"
                                onClick={() => addComponentToSection(group.title!, preset)}
                                className="rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-semibold text-ink hover:border-action hover:text-action cursor-pointer transition-all shadow-2xs"
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                });
              })()}

              {/* Bottom Action Continuation Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => createDeliverableGroup()}
                  className="flex-1 flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-action/40 bg-action/[0.04] py-3.5 px-4 text-xs font-bold text-action transition-all hover:bg-action/10 cursor-pointer shadow-2xs"
                >
                  <div className="flex items-center gap-2 text-sm font-extrabold">
                    <span>📑</span>
                    <span>+ Add Deliverable Section Group</span>
                  </div>
                  <span className="text-2xs font-normal text-muted">Bundle components (e.g. 3D Lightbox, Fascia, Pylon Sign)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const newLine = blank();
                    if (lines.length === 1 && !lines[0]!.description && !lines[0]!.price && !lines[0]!.sectionTitle) {
                      setLines([newLine]);
                    } else {
                      setLines((rows) => [...rows, newLine]);
                    }
                  }}
                  className="flex-1 flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-line bg-card py-3.5 px-4 text-xs font-bold text-muted transition-all hover:border-action/40 hover:text-ink cursor-pointer shadow-2xs"
                >
                  <div className="flex items-center gap-2 text-sm">
                    <span>📦</span>
                    <span>+ Add Solo / Standalone Item</span>
                  </div>
                  <span className="text-2xs font-normal text-muted">Single product listed one-by-one without header (e.g. Polos, Mugs)</span>
                </button>
              </div>
            </div>
          )}
          </div>

          {/* ════════════════════════════════════════
              PANEL 3: Discount + Totals
              ════════════════════════════════════════ */}
          <Panel title="Pricing Summary">
            {/* Discount row */}
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <div className="min-w-40">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Discount
                </label>
                <Select
                  value={discountKind}
                  onChange={(e) => setDiscountKind(e.target.value as typeof discountKind)}
                >
                  <option value="none">No discount</option>
                  <option value="percent">Percentage (%)</option>
                  <option value="fixed">Fixed amount (KES)</option>
                </Select>
              </div>
              {discountKind !== "none" ? (
                <div className="min-w-32">
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                    {discountKind === "percent" ? "Percent off (%)" : "Discount amount (KES)"}
                  </label>
                  <TextInput
                    value={discountValue}
                    inputMode="decimal"
                    onChange={(e) => setDiscountValue(e.target.value)}
                  />
                </div>
              ) : null}
            </div>

            {/* Totals breakdown */}
            <div className="rounded-xl border border-line bg-background/50 overflow-hidden">
              <div className="divide-y divide-line/50">
                {/* Subtotal (sum of all active line totals before discount) */}
                <div className="flex items-center justify-between px-4 py-3 text-sm">
                  <span className="text-muted">Subtotal</span>
                  <span className="font-semibold tabular-nums">
                    <Money cents={totals.subtotalCents} />
                  </span>
                </div>

                {/* Discount row — only shown when a discount is applied */}
                {totals.discountCents > 0 && (
                  <div className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="text-muted">
                      Discount{discountKind === "percent" ? ` (${discountValue}%)` : ""}
                    </span>
                    <span className="font-semibold text-emerald-600 tabular-nums">
                      − <Money cents={totals.discountCents} />
                    </span>
                  </div>
                )}

                {/* Net after discount — only shown when there IS a discount so the chain is clear */}
                {totals.discountCents > 0 && vatMode === "exclusive" && (
                  <div className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="text-muted">Net (after discount)</span>
                    <span className="font-semibold tabular-nums">
                      <Money cents={totals.subtotalCents - totals.discountCents} />
                    </span>
                  </div>
                )}

                {/* VAT row */}
                <div className="flex items-center justify-between px-4 py-3 text-sm">
                  <span className="text-muted">
                    VAT ({(company.vatRateBps / 100).toFixed(0)}%){" "}
                    <span className="text-[11px]">
                      {vatMode === "inclusive" ? "inclusive" : "+ exclusive"}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums">
                    {vatMode === "inclusive" ? (
                      <span className="text-muted/70">
                        (incl. <Money cents={totals.vatCents} />)
                      </span>
                    ) : (
                      <Money cents={totals.vatCents} />
                    )}
                  </span>
                </div>

                {/* Grand Total */}
                <div className="flex items-center justify-between bg-ink/5 px-4 py-4">
                  <div>
                    <p className="font-display text-xs font-bold uppercase tracking-widest text-muted">
                      Grand Total
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted/70 italic max-w-56 leading-tight">
                      {amountInWords(totals.grandCents)}
                    </p>
                  </div>
                  <p className="font-display text-2xl font-extrabold text-ink tabular-nums">
                    <Money cents={totals.grandCents} />
                  </p>
                </div>
              </div>
            </div>

            {/* Boss margin row */}
            {role === "boss" && (
              <div className="mt-3 flex flex-wrap items-center gap-4 rounded-xl border border-amber-400/30 bg-amber-50/50 px-4 py-3 dark:bg-amber-900/10">
                <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
                  🔒 Profitability
                </p>
                <p className="text-xs text-muted">
                  Margin{" "}
                  <span className="font-bold text-ink">
                    {(totals.marginBps / 100).toFixed(1)}%
                  </span>
                </p>
                <p className="text-xs text-muted">
                  Profit{" "}
                  <span className="font-bold text-ink">
                    <Money cents={totals.profitCents} />
                  </span>
                </p>
                <p className="text-xs text-muted">
                  Cost{" "}
                  <span className="font-bold text-ink">
                    <Money cents={totals.costCents} />
                  </span>
                </p>
              </div>
            )}
          </Panel>

          {/* ════════════════════════════════════════
              PANEL 4: Terms & notes
              ════════════════════════════════════════ */}
          <Panel title="Payment Terms, Tender Terms & Notes">
            <div className="grid gap-4">
              <div>
                <label className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Quick Payment Terms Preset
                </label>
                <div className="flex flex-wrap gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => {
                      setTerms("50% deposit on approval. Balance due on delivery.");
                      setTender(false);
                      setCustomPaymentDate("");
                    }}
                    className="rounded-xl border border-line bg-background/50 px-3 py-1.5 text-xs font-semibold text-muted hover:border-action/50 hover:text-ink transition-all"
                  >
                    ⚡ Standard 50% Deposit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTerms("Payment terms: 100% upon delivery and handover.");
                      setTender(false);
                      setCustomPaymentDate("");
                    }}
                    className="rounded-xl border border-line bg-background/50 px-3 py-1.5 text-xs font-semibold text-muted hover:border-action/50 hover:text-ink transition-all"
                  >
                    💵 Cash on Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTerms("Tender terms: Pre-financed supply by Touchline. Full payment strictly due within 30 days of delivery.");
                      setTender(true);
                      setCustomPaymentDate("");
                    }}
                    className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 transition-all"
                  >
                    🏛️ Net 30 Days (Tender Credit)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTerms("Tender terms: Pre-financed supply by Touchline. Full payment strictly due within 60 days of delivery.");
                      setTender(true);
                      setCustomPaymentDate("");
                    }}
                    className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 transition-all"
                  >
                    🏛️ Net 60 Days (Tender Credit)
                  </button>
                </div>

                {/* Custom Agreed Tender Payment Date */}
                <div className="rounded-xl border border-line/60 bg-card/60 p-3 mb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold text-ink">
                      📅 Custom Agreed Tender Payment Date
                    </span>
                    <span className="text-[11px] text-muted">
                      For supply-first tenders paying on an agreed milestone or future date
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <TextInput
                      type="date"
                      value={customPaymentDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCustomPaymentDate(val);
                        if (val) {
                          setTender(true);
                          setTerms(`Tender terms: Pre-financed supply by Touchline. Agreed full payment date on or before ${val}.`);
                        }
                      }}
                      className="max-w-xs"
                    />
                    {customPaymentDate ? (
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        ✓ Payment agreed on or before {customPaymentDate} (Tender flag enabled)
                      </span>
                    ) : (
                      <span className="text-xs text-muted">
                        Pick an agreed date to automatically configure tender payment terms
                      </span>
                    )}
                  </div>
                </div>

                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Terms &amp; conditions
                  <span className="ml-1 normal-case font-normal opacity-60">(printed on quote &amp; inherited by invoice)</span>
                </label>
                <TextArea value={terms} onChange={(e) => setTerms(e.target.value)} rows={4} />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Internal note
                  <span className="ml-1 normal-case font-normal opacity-60">(not printed)</span>
                </label>
                <TextArea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Notes for the team — not visible to the client"
                />
              </div>
              {role === "boss" && (
                <div className="rounded-xl border border-amber-400/30 bg-amber-50/50 p-3 dark:bg-amber-900/10">
                  <label className="mb-1.5 block text-[11px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                    🔒 Cost build-up (boss only)
                  </label>
                  <TextArea
                    value={costNotes}
                    onChange={(e) => setCostNotes(e.target.value)}
                    placeholder="Supplier costs, production notes, margins…"
                  />
                </div>
              )}
            </div>
          </Panel>

          {/* ════════════════════════════════════════
              PANEL 5: Status workflow (existing quotes)
              ════════════════════════════════════════ */}
          {!fresh && role !== "viewer" ? (
            <Panel title="Quotation Status">
              <div className="grid gap-4">
                {/* Status flow explanation */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                  {["draft", "sent", "viewed", "accepted", "approved", "rejected", "expired"].map(
                    (s, i, arr) => (
                      <span key={s} className="flex items-center gap-1.5">
                        <span
                          className={[
                            "rounded-full border px-2.5 py-0.5 font-semibold capitalize cursor-pointer transition-all",
                            status === s
                              ? (STATUS_CONFIG[s]?.color ?? "") + " ring-2 ring-action/40 ring-offset-1"
                              : (STATUS_CONFIG[s]?.color ?? "") + " opacity-60 hover:opacity-100",
                          ].join(" ")}
                          onClick={() =>
                            void run("Status updated", () =>
                              setQuoteStatus({ data: { id: quoteId, status: s } }).then(() =>
                                setStatus(s),
                              ),
                            )
                          }
                        >
                          {s}
                        </span>
                        {i < arr.length - 1 && <span className="text-line">→</span>}
                      </span>
                    ),
                  )}
                </div>

                {/* Approved or Accepted actions */}
                {(status === "approved" || status === "accepted") && (
                  <div className="rounded-xl border border-emerald-400/30 bg-emerald-50/60 p-4 dark:bg-emerald-900/10">
                    <p className="mb-3 text-sm font-bold text-emerald-700 dark:text-emerald-400">
                      {status === "accepted"
                        ? "🎉 Quote accepted online by client — what would you like to do next?"
                        : "✅ Quote approved — what would you like to do next?"}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        onClick={() =>
                          void run("Job opened", async () => {
                            const lpo = await new Promise<string>((resolve) => {
                              setLpoInput("");
                              setPendingLpoResolve(() => resolve);
                              setShowLpoModal(true);
                            });
                            const job = await openJob({ data: { quoteId, lpoNumber: lpo } });
                            navigate({ to: "/jobs/$jobId", params: { jobId: job.job.id } });
                          })
                        }
                      >
                        🗂 Open Production Job
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() =>
                          void run("Job Card ready", async () => {
                            const card = await createJobCardFromQuote({ data: quoteId });
                            navigate({ to: "/job-cards/$jobCardId", params: { jobCardId: card.id } });
                          })
                        }
                      >
                        🛠 Create Job Card
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() =>
                          void run("Invoice draft created", () =>
                            createInvoice({ data: { quoteId, kind: "full" } }).then((inv) =>
                              navigate({
                                to: "/invoices/$invoiceId",
                                params: { invoiceId: inv.invoice.id },
                              }),
                            ),
                          )
                        }
                      >
                        🧾 Create Invoice
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() =>
                          void run("Promoting to Rate Card SLA", async () => {
                            const curClient = clients.find((c) => c.id === clientId);
                            const card = await createRateCardFromQuote({
                              data: {
                                quoteId,
                                title: `${curClient?.name || "Client"} SLA — ${projectTitle || number || "Tariff"}`,
                              },
                            });
                            navigate({ to: "/rate-cards/$rateCardId", params: { rateCardId: card.id } });
                          })
                        }
                      >
                        🏷️ Lock into Client Rate Card SLA
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </Panel>
          ) : null}
        </>
      )}

      {/* ════════════════════════════════════════
          Sticky mobile action bar
          ════════════════════════════════════════ */}
      <div className="no-print fixed inset-x-0 bottom-14 z-30 flex items-center justify-between border-t border-line bg-card/95 px-4 py-3 shadow-lg backdrop-blur lg:hidden">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Total</p>
          <p className="font-display text-lg font-extrabold text-ink">
            <Money cents={totals.grandCents} />
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!locked && role !== "viewer" ? (
            <Button className="text-xs px-4 py-2 h-auto font-bold" onClick={() => void save()}>
              Save
            </Button>
          ) : null}
        </div>
      </div>
      {/* LPO Modal */}
      {showLpoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) { pendingLpoResolve?.(""); setPendingLpoResolve(null); setShowLpoModal(false); } }}
        >
          <div
            className="relative bg-card rounded-2xl shadow-2xl max-w-lg w-full mx-4 p-6"
            onKeyDown={(e) => {
              if (e.key === "Escape") { pendingLpoResolve?.(""); setPendingLpoResolve(null); setShowLpoModal(false); }
              if (e.key === "Enter") { pendingLpoResolve?.(lpoInput.trim()); setPendingLpoResolve(null); setShowLpoModal(false); }
            }}
          >
            <h2 className="text-lg font-black text-ink mb-1">🗂 Open Production Job</h2>
            <p className="text-sm text-muted mb-4 leading-snug">
              Enter the client's LPO (Local Purchase Order) number if available. This will appear on the job and invoice.
            </p>
            <input
              autoFocus
              type="text"
              value={lpoInput}
              onChange={(e) => setLpoInput(e.target.value)}
              placeholder="e.g. LPO-8821 or Tender #104"
              className="w-full rounded-xl border border-line bg-background px-3 py-2.5 text-sm font-semibold text-ink placeholder:text-muted/50 focus:outline-none focus:ring-2 focus:ring-action/40 mb-4"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => { pendingLpoResolve?.(""); setPendingLpoResolve(null); setShowLpoModal(false); }}
                className="rounded-xl border border-line px-4 py-2 text-sm font-semibold text-muted hover:bg-background/80 transition-colors cursor-pointer"
              >
                Skip (No LPO)
              </button>
              <button
                type="button"
                onClick={() => { pendingLpoResolve?.(lpoInput.trim()); setPendingLpoResolve(null); setShowLpoModal(false); }}
                className="rounded-xl bg-action px-4 py-2 text-sm font-bold text-white hover:bg-action/90 transition-colors cursor-pointer"
              >
                Open Job
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation modal for quote deletion */}
      <ConfirmDeleteDialog
        isOpen={showDeleteModal}
        title={`Delete Quotation ${number || "Draft"}?`}
        message={
          status === "draft"
            ? "This draft quotation will be permanently removed. This cannot be undone."
            : `This quotation is marked as "${status}". Deleting it will permanently erase the record.`
        }
        confirmWord={status !== "draft" ? number || "DELETE" : undefined}
        warningDetails={[
          "All line items, specifications, and client-specific pricing will be wiped.",
          "If an invoice or job was already generated from this quote, deletion will be blocked.",
        ]}
        loading={deleteLoading}
        onConfirm={async () => {
          setDeleteLoading(true);
          try {
            await run("Quotation deleted", async () => {
              await deleteQuote({ data: quoteId });
              navigate({ to: "/quotes" });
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
