import assert from "node:assert/strict";
import test from "node:test";
import { reviewRateCardImport } from "./rate-card-import-review.ts";
import type { ParsedRateRow } from "./import-parser.ts";

function row(category: string, name: string): ParsedRateRow {
  return {
    category,
    name,
    description: "",
    sizeSpec: "",
    unit: "pcs",
    baseRateCents: 0,
    floorCostCents: 0,
    pricingType: "piece",
  };
}

test("import review catches case-insensitive duplicate rows within one file", () => {
  const review = reviewRateCardImport([
    row("Signs", "Acrylic Sign"),
    row("signs", " acrylic sign "),
    row("Print", "Acrylic Sign"),
  ], []);

  assert.deepEqual(review.duplicateRows, [2]);
  assert.equal(review.newItemCount, 2);
});

test("import review identifies existing category/name matches for merge", () => {
  const review = reviewRateCardImport([
    row("Signs", "Acrylic Sign"),
    row("Print", "Acrylic Sign"),
    row("Signs", "Banner"),
  ], [row("signs", "acrylic sign")]);

  assert.deepEqual(review.matchingExistingRows, [1]);
  assert.deepEqual(review.duplicateRows, []);
  assert.equal(review.newItemCount, 2);
});
