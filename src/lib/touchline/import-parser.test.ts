import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import {
  parseRateFile,
  parseCsvText,
  normalizeUnit,
  guessPricingType,
  extractSizeSpec,
  parseKesStr,
} from "./import-parser.ts";

test("extractSizeSpec parses dimension strings with metric suffixes and commas", () => {
  assert.equal(
    extractSizeSpec("Supply new fascia sign measuring 22,500mm × 900 mm ACP backing"),
    "22,500mm × 900 mm"
  );
  assert.equal(
    extractSizeSpec("ATM 20mm facelit letters on ACP backing measuring 1600mm x 400mm"),
    "1600mm x 400mm"
  );
  assert.equal(
    extractSizeSpec("Laser cut acrylic pattern measuring 3500mm x 3000mm"),
    "3500mm x 3000mm"
  );
  assert.equal(
    extractSizeSpec("Signage size 1200*600mm complete"),
    "1200*600mm"
  );
});

test("normalizeUnit maps standard and tender notation to canonical units", () => {
  assert.equal(normalizeUnit("NO"), "each");
  assert.equal(normalizeUnit("nos"), "each");
  assert.equal(normalizeUnit("PCS"), "each");
  assert.equal(normalizeUnit("SM"), "sqm");
  assert.equal(normalizeUnit("sqm"), "sqm");
  assert.equal(normalizeUnit("M2"), "sqm");
  assert.equal(normalizeUnit("LM"), "metre");
  assert.equal(normalizeUnit("meter"), "metre");
  assert.equal(normalizeUnit("SUM"), "sum");
  assert.equal(normalizeUnit("LOT"), "lot");
  assert.equal(normalizeUnit("set"), "set");
});

test("guessPricingType infers sqm, linear, lump and piece", () => {
  assert.equal(guessPricingType("sqm", ""), "sqm");
  assert.equal(guessPricingType("metre", ""), "linear");
  assert.equal(guessPricingType("sum", ""), "lump");
  assert.equal(guessPricingType("each", "1200mm x 1800mm"), "piece");
});

test("parseKesStr converts KES strings to integer cents", () => {
  assert.equal(parseKesStr("KES 14,500"), 1450000);
  assert.equal(parseKesStr("1,250.50"), 125050);
  assert.equal(parseKesStr("0"), 0);
  assert.equal(parseKesStr(""), 0);
});

test("parseCsvText parses unpriced tender RFQ format", () => {
  const csv = `NO,DESCRIPTION,QTY,UNIT
A,Supply and Installation of Main Fascia Signage,,
1,Two-sided main fascia sign measuring 22500mm x 900mm,1,NO
2,Cashpoint ATM facelit letters measuring 1600mm x 400mm,1,NO
B,Window Film Branding,,
3,Printed window film on glass,73,SM
4,Allow for preliminaries and hoisting,1,SUM`;

  const rows = parseCsvText(csv, ",");
  assert.equal(rows.length, 4);
  assert.equal(rows[0].category, "Supply and Installation of Main Fascia Signage");
  assert.equal(rows[0].unit, "each");
  assert.equal(rows[0].pricingType, "piece");
  assert.equal(rows[0].baseRateCents, 0);

  assert.equal(rows[2].category, "Window Film Branding");
  assert.equal(rows[2].unit, "sqm");
  assert.equal(rows[2].pricingType, "sqm");

  assert.equal(rows[3].unit, "sum");
  assert.equal(rows[3].pricingType, "lump");
});

test("parseRateFile handles real Family Bank RFQ spreadsheet with multiple sheets", async () => {
  const filePath = "FAMILY BANK NEW KAMUKUNJI BRANCH SIGNAGE  BRANDING RFQ .xlsx";
  if (!fs.existsSync(filePath)) return;

  const buffer = fs.readFileSync(filePath);
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const file = new File([blob], filePath, { type: blob.type });

  const rows = await parseRateFile(file);
  assert.ok(rows.length >= 30, `Expected at least 30 parsed rows, got ${rows.length}`);

  const categories = [...new Set(rows.map((r) => r.category))];
  assert.ok(categories.includes("Supply and Installation of Main Fascia Signage"));
  assert.ok(categories.some((c) => c.includes("Welcome Counter")));
  assert.ok(categories.some((c) => c.includes("Desk Signs")));

  // Verify units
  assert.ok(rows.some((r) => r.unit === "sqm" && r.pricingType === "sqm"));
  assert.ok(rows.some((r) => r.unit === "sum" && r.pricingType === "lump"));
  assert.ok(rows.some((r) => r.unit === "each" && r.pricingType === "piece"));
});
