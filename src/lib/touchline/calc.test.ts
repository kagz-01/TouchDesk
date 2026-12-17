import assert from "node:assert/strict";
import { test } from "node:test";
import {
  calculate,
  marginBps,
  marginPct,
  markupBps,
  sqmFromMm,
  sqmFromSpec,
  type CalcLine,
} from "./calc.ts";
import { amountInWords, dimensionToMm, formatCurrency, formatKes, parseKes } from "./money.ts";

function kes(shillings: number): number {
  return shillings * 100;
}

function line(partial: Partial<CalcLine> & Pick<CalcLine, "id">): CalcLine {
  return {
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
    ...partial,
  };
}

const base = {
  vatMode: "exclusive" as const,
  vatRateBps: 1600,
  discountKind: "none" as const,
  discountValue: 0,
  selectedOptions: ["A"],
  withholdingBps: 0,
  withholdingVatBps: 0,
  paymentsCents: 0,
  creditsCents: 0,
};

test("worked example 11.3 — subtotal 119,000 VAT 19,040 total 138,040", () => {
  const result = calculate({
    ...base,
    lines: [
      line({
        id: "fascia",
        pricingType: "sqm",
        widthMm: 4000,
        heightMm: 1000,
        qtyMilli: 1000,
        unitPriceCents: kes(6500),
      }),
      line({
        id: "install",
        pricingType: "lump",
        qtyMilli: 1000,
        unitPriceCents: kes(8000),
      }),
      line({
        id: "polos",
        pricingType: "apparel",
        qtyMilli: 100_000,
        unitPriceCents: kes(850),
      }),
    ],
  });
  assert.equal(result.subtotalCents, kes(119_000));
  assert.equal(result.discountCents, 0);
  assert.equal(result.taxableNetCents, kes(119_000));
  assert.equal(result.vatCents, kes(19_040));
  assert.equal(result.grandCents, kes(138_040));
  assert.equal(formatKes(result.grandCents), "138,040.00");
  assert.equal(
    amountInWords(result.grandCents),
    "Kenya Shillings One Hundred Thirty Eight Thousand and Forty Only",
  );
});

test("50% deposit leaves an equal balance", () => {
  const result = calculate({
    ...base,
    paymentsCents: kes(69_020),
    lines: [
      line({ id: "a", pricingType: "lump", unitPriceCents: kes(119_000) }),
    ],
  });
  assert.equal(result.grandCents, kes(138_040));
  assert.equal(result.balanceCents, kes(69_020));
});

test("VAT-inclusive reverse calculation", () => {
  const result = calculate({
    ...base,
    vatMode: "inclusive",
    lines: [line({ id: "a", pricingType: "lump", unitPriceCents: kes(116_000) })],
  });
  assert.equal(result.byVat.standard.netCents, kes(100_000));
  assert.equal(result.vatCents, kes(16_000));
  assert.equal(result.grandCents, kes(116_000));
});

test("discount reduces taxable amount before VAT", () => {
  const result = calculate({
    ...base,
    discountKind: "percent",
    discountValue: 1000,
    lines: [line({ id: "a", pricingType: "lump", unitPriceCents: kes(1000) })],
  });
  assert.equal(result.subtotalCents, kes(1000));
  assert.equal(result.discountCents, kes(100));
  assert.equal(result.taxableNetCents, kes(900));
  assert.equal(result.vatCents, kes(144));
  assert.equal(result.grandCents, kes(1044));
});

test("document and line percentage discounts must stay between 0% and 100%", () => {
  const lines = [line({ id: "a", pricingType: "lump", unitPriceCents: kes(1000) })];

  const fullDiscount = calculate({
    ...base,
    lines,
    discountKind: "percent",
    discountValue: 10_000,
  });
  assert.equal(fullDiscount.grandCents, 0);

  assert.throws(
    () => calculate({ ...base, lines, discountKind: "percent", discountValue: 10_001 }),
    /discount must be between 0% and 100%/,
  );
  assert.throws(
    () => calculate({ ...base, lines, discountKind: "percent", discountValue: -1 }),
    /discount must be between 0% and 100%/,
  );
  assert.throws(
    () => calculate({
      ...base,
      lines: [line({
        id: "a",
        pricingType: "lump",
        unitPriceCents: kes(1000),
        lineDiscountKind: "percent",
        lineDiscountValue: 10_001,
      })],
    }),
    /line discount must be between 0% and 100%/,
  );
});

test("mixed VAT categories stay separate and share a pro-rata discount", () => {
  const result = calculate({
    ...base,
    discountKind: "percent",
    discountValue: 1000,
    lines: [
      line({ id: "std", pricingType: "lump", unitPriceCents: kes(1000), vatCategory: "standard" }),
      line({ id: "ex", pricingType: "lump", unitPriceCents: kes(500), vatCategory: "exempt" }),
    ],
  });
  assert.equal(result.byVat.standard.netCents, kes(900));
  assert.equal(result.byVat.standard.vatCents, kes(144));
  assert.equal(result.byVat.exempt.netCents, kes(450));
  assert.equal(result.byVat.exempt.vatCents, 0);
  assert.equal(result.grandCents, kes(1494));
});

test("rounding is half-up at the VAT total, not per fuzzy float", () => {
  const one = calculate({
    ...base,
    lines: [line({ id: "a", pricingType: "lump", unitPriceCents: 1 })],
  });
  const ten = calculate({
    ...base,
    lines: [line({ id: "a", pricingType: "lump", unitPriceCents: 10 })],
  });
  assert.equal(one.vatCents, 0);
  assert.equal(ten.vatCents, 2);
});

test("per square metre and feet convert without floats", () => {
  assert.equal(dimensionToMm("4", "m"), 4000);
  assert.equal(dimensionToMm("100", "cm"), 1000);
  assert.equal(dimensionToMm("1.5", "ft"), 457);
  const result = calculate({
    ...base,
    lines: [
      line({
        id: "banner",
        pricingType: "sqm",
        widthMm: dimensionToMm("2.5", "m") ?? 0,
        heightMm: dimensionToMm("1", "m") ?? 0,
        qtyMilli: 2000,
        unitPriceCents: kes(1000),
      }),
    ],
  });
  assert.equal(result.subtotalCents, kes(5000));
});

test("withholding and credits reduce the balance, optional lines do not", () => {
  const result = calculate({
    ...base,
    withholdingBps: 500,
    paymentsCents: kes(50_000),
    creditsCents: kes(1_000),
    lines: [
      line({ id: "a", pricingType: "lump", unitPriceCents: kes(100_000) }),
      line({ id: "opt", pricingType: "lump", unitPriceCents: kes(9_000), optional: true }),
    ],
  });
  assert.equal(result.taxableNetCents, kes(100_000));
  assert.equal(result.vatCents, kes(16_000));
  assert.equal(result.grandCents, kes(116_000));
  assert.equal(result.withholdingCents, kes(5_000));
  assert.equal(result.balanceCents, kes(60_000));
  assert.equal(result.lines.find((l) => l.id === "opt")?.included, false);
});

test("letter and linear pricing", () => {
  const letters = calculate({
    ...base,
    vatRateBps: 0,
    lines: [
      line({
        id: "letters",
        pricingType: "letter",
        letterCount: 8,
        qtyMilli: 1000,
        unitPriceCents: kes(100),
      }),
    ],
  });
  assert.equal(letters.subtotalCents, kes(800));
  const linear = calculate({
    ...base,
    vatRateBps: 0,
    lines: [
      line({
        id: "strip",
        pricingType: "linear",
        lengthMm: 2500,
        qtyMilli: 2000,
        unitPriceCents: kes(400),
      }),
    ],
  });
  assert.equal(linear.subtotalCents, kes(2000));
});

test("each supported pricing type derives its chargeable quantity", () => {
  const result = calculate({
    ...base,
    vatRateBps: 0,
    lines: [
      line({ id: "piece", pricingType: "piece", qtyMilli: 2500, unitPriceCents: 1000 }),
      line({ id: "sqm", pricingType: "sqm", widthMm: 1000, heightMm: 1000, unitPriceCents: 1000 }),
      line({ id: "letter", pricingType: "letter", letterCount: 4, unitPriceCents: 1000 }),
      line({ id: "linear", pricingType: "linear", lengthMm: 2000, unitPriceCents: 1000 }),
      line({ id: "apparel", pricingType: "apparel", qtyMilli: 3000, unitPriceCents: 1000 }),
      line({ id: "lump", pricingType: "lump", unitPriceCents: 1000 }),
    ],
  });

  assert.deepEqual(
    result.lines.map(({ id, measureMilli, netCents }) => ({ id, measureMilli, netCents })),
    [
      { id: "piece", measureMilli: 2500, netCents: 2500 },
      { id: "sqm", measureMilli: 1000, netCents: 1000 },
      { id: "letter", measureMilli: 4000, netCents: 4000 },
      { id: "linear", measureMilli: 2000, netCents: 2000 },
      { id: "apparel", measureMilli: 3000, netCents: 3000 },
      { id: "lump", measureMilli: 1000, netCents: 1000 },
    ],
  );
  assert.equal(result.subtotalCents, 13_500);
});

test("line discounts, setup fees, and a document discount calculate in order", () => {
  const result = calculate({
    ...base,
    discountKind: "fixed",
    discountValue: 10_000,
    lines: [
      line({
        id: "percent",
        pricingType: "lump",
        unitPriceCents: kes(1000),
        lineDiscountKind: "percent",
        lineDiscountValue: 1000,
        setupFeeCents: kes(50),
      }),
      line({
        id: "fixed",
        pricingType: "lump",
        unitPriceCents: kes(500),
        lineDiscountKind: "fixed",
        lineDiscountValue: kes(600),
        setupFeeCents: kes(10),
      }),
    ],
  });

  assert.equal(result.subtotalCents, kes(960));
  assert.equal(result.discountCents, kes(100));
  assert.equal(result.taxableNetCents, kes(860));
  assert.equal(result.vatCents, kes(137.6));
  assert.equal(result.grandCents, kes(997.6));
});

test("option groups include only the selected alternative and exclude optional lines", () => {
  const result = calculate({
    ...base,
    vatRateBps: 0,
    selectedOptions: ["B"],
    lines: [
      line({ id: "option-a", pricingType: "lump", unitPriceCents: 10_000, optionGroup: "A" }),
      line({ id: "option-b", pricingType: "lump", unitPriceCents: 20_000, optionGroup: "B" }),
      line({ id: "optional", pricingType: "lump", unitPriceCents: 30_000, optional: true }),
      line({ id: "base", pricingType: "lump", unitPriceCents: 5_000 }),
    ],
  });

  assert.deepEqual(result.lines.map((item) => item.included), [false, true, false, true]);
  assert.equal(result.subtotalCents, 25_000);
});

test("amount in words and shilling parsing", () => {
  assert.equal(parseKes("1,380.40"), 138040);
  assert.equal(parseKes("850"), 85000);
  assert.equal(amountInWords(kes(101)), "Kenya Shillings One Hundred One Only");
  assert.equal(amountInWords(50), "Kenya Shillings Zero and Fifty Cents Only");
  assert.equal(formatCurrency(25118000, "KES", "KSh"), "KSh 251,180.00");
  assert.equal(formatCurrency(123, "KES"), "Ksh 1.23");
  assert.equal(formatCurrency(123, "USD"), "US$ 1.23");
  assert.equal(amountInWords(5050, "USD"), "US Dollars Fifty and Fifty Cents Only");
});

test("dual-layer rate card math: margin, markup, and dimensions", () => {
  // Margin & Markup: Selling 5000, Cost 3000 -> Profit 2000
  // Margin = 2000 / 5000 = 40% (4000 bps)
  // Markup = 2000 / 3000 = 66.67% (6667 bps)
  assert.equal(marginBps(500000, 300000), 4000);
  assert.equal(markupBps(500000, 300000), 6667);
  assert.equal(marginPct(500000, 300000), "40.0%");

  // Negative margin (selling below floor cost)
  assert.equal(marginBps(200000, 300000), -5000);

  // Area dimensional math: 2000mm x 1000mm = 2.0 sqm
  assert.equal(sqmFromMm(2000, 1000), 2.0);
  // Spec parsing: "2000 x 1000 mm"
  assert.equal(sqmFromSpec("2000 x 1000 mm"), 2.0);
  // Spec parsing in meters: "2m x 1m"
  assert.equal(sqmFromSpec("2m x 1m"), 2.0);
});
