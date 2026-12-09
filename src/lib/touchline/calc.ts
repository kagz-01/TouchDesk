import { mulDivRound } from "./money.ts";

export const DEFAULT_VAT_BPS = 1600;

export type VatCategory = "standard" | "zero" | "exempt";
export type VatMode = "exclusive" | "inclusive" | "exempt";
export type DiscountKind = "none" | "percent" | "fixed";
export type PricingType = "piece" | "sqm" | "letter" | "linear" | "lump" | "apparel";

export type CalcLine = {
  id: string;
  pricingType: PricingType;
  /** Quantity of pieces / signs / runs, in milli-units (1000 = 1). */
  qtyMilli: number;
  unitPriceCents: number;
  widthMm?: number;
  heightMm?: number;
  lengthMm?: number;
  letterCount?: number;
  vatCategory: VatCategory;
  lineDiscountKind: DiscountKind;
  /** Percent in basis points, or fixed cents. */
  lineDiscountValue: number;
  optional: boolean;
  /** Empty string means the line is not an alternative. */
  optionGroup: string;
  setupFeeCents: number;
  unitCostCents: number;
};

export type CalcInput = {
  lines: CalcLine[];
  vatMode: VatMode;
  vatRateBps: number;
  discountKind: DiscountKind;
  /** Percent in basis points, or fixed cents. */
  discountValue: number;
  selectedOptions: string[];
  /** TODO: confirm the withholding base with the accountant. Default base is the standard-rated net. */
  withholdingBps: number;
  /** TODO: confirm withholding VAT with the accountant. Applied to output VAT. */
  withholdingVatBps: number;
  paymentsCents: number;
  creditsCents: number;
};

export type LineResult = {
  id: string;
  included: boolean;
  measureMilli: number;
  netCents: number;
  grossCents: number;
  costCents: number;
};

export type VatBucket = { netCents: number; vatCents: number; grossCents: number };

export type CalcResult = {
  lines: LineResult[];
  subtotalCents: number;
  discountCents: number;
  byVat: Record<VatCategory, VatBucket>;
  taxableNetCents: number;
  vatCents: number;
  grandCents: number;
  withholdingCents: number;
  withholdingVatCents: number;
  paymentsCents: number;
  creditsCents: number;
  balanceCents: number;
  costCents: number;
  profitCents: number;
  marginBps: number;
};

function assertInt(n: number, label: string): number {
  if (!Number.isSafeInteger(n)) throw new Error(`${label} must be an integer`);
  return n;
}

function assertPercentBps(value: number, label: string): number {
  const bps = assertInt(value, label);
  if (bps < 0 || bps > 10_000) {
    throw new Error(`${label} must be between 0% and 100%`);
  }
  return bps;
}

export function measureMilli(line: CalcLine): number {
  const qty = assertInt(line.qtyMilli, "qty");
  switch (line.pricingType) {
    case "sqm": {
      const w = assertInt(line.widthMm ?? 0, "width");
      const h = assertInt(line.heightMm ?? 0, "height");
      return mulDivRound(w * h, qty, 1_000_000);
    }
    case "letter": {
      const letters = assertInt(line.letterCount ?? 0, "letters");
      return letters * qty;
    }
    case "linear": {
      const length = assertInt(line.lengthMm ?? 0, "length");
      return mulDivRound(length, qty, 1_000);
    }
    case "piece":
    case "apparel":
    case "lump":
    default:
      return qty;
  }
}

function lineRawCents(line: CalcLine, measure: number): number {
  return mulDivRound(measure, assertInt(line.unitPriceCents, "price"), 1000);
}

function applyLineDiscount(raw: number, line: CalcLine): number {
  if (line.lineDiscountKind === "percent") {
    return mulDivRound(raw, assertPercentBps(line.lineDiscountValue, "line discount"), 10_000);
  }
  if (line.lineDiscountKind === "fixed") {
    return Math.min(raw, Math.max(0, assertInt(line.lineDiscountValue, "line discount")));
  }
  return 0;
}

function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (total <= 0 || sum <= 0) return weights.map(() => 0);
  const exact = weights.map((w) => (total * w) / sum);
  const floors = exact.map((n) => Math.floor(n));
  let left = total - floors.reduce((a, b) => a + b, 0);
  const order = exact
    .map((n, i) => ({ i, frac: n - Math.floor(n) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; k < order.length && left > 0; k += 1) {
    floors[order[k]!.i] += 1;
    left -= 1;
  }
  return floors;
}

function emptyBucket(): VatBucket {
  return { netCents: 0, vatCents: 0, grossCents: 0 };
}

export function calculate(input: CalcInput): CalcResult {
  const rate = assertInt(input.vatRateBps, "vat");
  if (rate < 0 || rate > 10_000) throw new Error("VAT rate is out of range");
  const selected = new Set(input.selectedOptions.map((s) => s.trim()).filter(Boolean));

  const prepared = input.lines.map((line) => {
    const included =
      !line.optional && (line.optionGroup.trim() === "" || selected.has(line.optionGroup.trim()));
    const measure = measureMilli(line);
    const raw = lineRawCents(line, measure);
    const discount = applyLineDiscount(raw, line);
    const setup = Math.max(0, assertInt(line.setupFeeCents, "setup"));
    const amount = Math.max(0, raw - discount) + setup;
    const cost = mulDivRound(measure, Math.max(0, assertInt(line.unitCostCents, "cost")), 1000);
    return { line, included, measure, amount, cost };
  });

  const included = prepared.filter((p) => p.included);
  const subtotal = included.reduce((a, p) => a + p.amount, 0);
  let docDiscount = 0;
  if (input.discountKind === "percent") {
    docDiscount = mulDivRound(subtotal, assertPercentBps(input.discountValue, "discount"), 10_000);
  } else if (input.discountKind === "fixed") {
    docDiscount = Math.min(subtotal, Math.max(0, assertInt(input.discountValue, "discount")));
  }
  const shares = allocate(
    docDiscount,
    included.map((p) => p.amount),
  );
  const after = new Map<string, number>();
  included.forEach((p, i) => after.set(p.line.id, p.amount - (shares[i] ?? 0)));

  const byVat: Record<VatCategory, VatBucket> = {
    standard: emptyBucket(),
    zero: emptyBucket(),
    exempt: emptyBucket(),
  };

  for (const p of included) {
    const netOrGross = after.get(p.line.id) ?? 0;
    const bucket = byVat[p.line.vatCategory];
    if (p.line.vatCategory !== "standard" || rate === 0 || input.vatMode === "exempt") {
      bucket.netCents += netOrGross;
      bucket.grossCents += netOrGross;
      continue;
    }
    if (input.vatMode === "inclusive") {
      const net = mulDivRound(netOrGross, 10_000, 10_000 + rate);
      const vat = netOrGross - net;
      bucket.netCents += net;
      bucket.vatCents += vat;
      bucket.grossCents += netOrGross;
    } else {
      bucket.netCents += netOrGross;
    }
  }

  if (input.vatMode === "exclusive") {
    byVat.standard.vatCents = mulDivRound(byVat.standard.netCents, rate, 10_000);
    byVat.standard.grossCents = byVat.standard.netCents + byVat.standard.vatCents;
  } else if (input.vatMode === "exempt") {
    byVat.standard.vatCents = 0;
    byVat.standard.grossCents = byVat.standard.netCents;
  }

  const taxableNet = byVat.standard.netCents;
  const vat = byVat.standard.vatCents + byVat.zero.vatCents + byVat.exempt.vatCents;
  const grand = byVat.standard.grossCents + byVat.zero.grossCents + byVat.exempt.grossCents;
  const withholding = mulDivRound(taxableNet, Math.max(0, assertInt(input.withholdingBps, "wht")), 10_000);
  const withholdingVat = mulDivRound(vat, Math.max(0, assertInt(input.withholdingVatBps, "wht vat")), 10_000);
  const payments = Math.max(0, assertInt(input.paymentsCents, "payments"));
  const credits = Math.max(0, assertInt(input.creditsCents, "credits"));
  const balance = grand - withholding - withholdingVat - payments - credits;
  const cost = included.reduce((a, p) => a + p.cost, 0);
  const profit = taxableNet + byVat.zero.netCents + byVat.exempt.netCents - cost;
  const base = taxableNet + byVat.zero.netCents + byVat.exempt.netCents;
  const marginBps = base > 0 ? mulDivRound(profit, 10_000, base) : 0;

  return {
    lines: prepared.map((p) => {
      const amount = p.included ? (after.get(p.line.id) ?? 0) : 0;
      let net = amount;
      let gross = amount;
      if (p.included && p.line.vatCategory === "standard" && rate > 0) {
        if (input.vatMode === "inclusive") {
          gross = amount;
          net = mulDivRound(amount, 10_000, 10_000 + rate);
        } else {
          net = amount;
          gross = amount + mulDivRound(amount, rate, 10_000);
        }
      }
      return {
        id: p.line.id,
        included: p.included,
        measureMilli: p.measure,
        netCents: net,
        grossCents: gross,
        costCents: p.included ? p.cost : 0,
      };
    }),
    subtotalCents: subtotal,
    discountCents: docDiscount,
    byVat,
    taxableNetCents: taxableNet,
    vatCents: vat,
    grandCents: grand,
    withholdingCents: withholding,
    withholdingVatCents: withholdingVat,
    paymentsCents: payments,
    creditsCents: credits,
    balanceCents: balance,
    costCents: cost,
    profitCents: profit,
    marginBps,
  };
}

export function emptyLine(id: string): CalcLine {
  return {
    id,
    pricingType: "piece",
    qtyMilli: 1000,
    unitPriceCents: 0,
    vatCategory: "standard",
    lineDiscountKind: "none",
    lineDiscountValue: 0,
    optional: false,
    optionGroup: "",
    setupFeeCents: 0,
    unitCostCents: 0,
  };
}

// ── Dimension & Margin Helpers ──────────────────────────────────────────────

/** Convert width × height in mm to square metres, 4 decimal places. */
export function sqmFromMm(widthMm: number, heightMm: number): number {
  return Math.round(((widthMm * heightMm) / 1_000_000) * 10000) / 10000;
}

/** Attempt to parse a dimension string like "16700mm x 850mm", "8ft x 4ft", "1220 x 600mm"
 *  Returns area in SqM or null if unparseable. */
export function sqmFromSpec(spec: string): number | null {
  if (!spec) return null;
  // Convert ft to mm first (1 ft = 304.8 mm)
  const normalised = spec.replace(/(\d+(?:\.\d+)?)\s*ft/gi, (_, n) => `${Math.round(parseFloat(n) * 304.8)}mm`);
  const match = normalised.match(/(\d+(?:\.\d+)?)\s*(?:mm|cm|m)?\s*[xX×*]\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)?/);
  if (!match) return null;
  let w = parseFloat(match[1]);
  let h = parseFloat(match[2]);
  const unit = (match[3] || "mm").toLowerCase();
  if (unit === "cm") { w *= 10; h *= 10; }
  if (unit === "m") { w *= 1000; h *= 1000; }
  // If numbers are small (likely metres already, not mm), scale up
  if (w < 20 && h < 20) { w *= 1000; h *= 1000; }
  return sqmFromMm(w, h);
}

/** Gross margin in basis points (10000 = 100%). */
export function marginBps(sellingCents: number, costCents: number): number {
  if (!sellingCents || costCents <= 0) return 0;
  return Math.round(((sellingCents - costCents) / sellingCents) * 10_000);
}

/** Markup (over cost) in basis points. */
export function markupBps(sellingCents: number, costCents: number): number {
  if (!costCents || costCents <= 0) return 0;
  return Math.round(((sellingCents - costCents) / costCents) * 10_000);
}

/** Gross margin as a percentage string e.g. "47.2%" */
export function marginPct(sellingCents: number, costCents: number): string {
  return (marginBps(sellingCents, costCents) / 100).toFixed(1) + "%";
}
