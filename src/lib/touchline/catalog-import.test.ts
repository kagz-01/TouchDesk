import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_CATALOG_IMPORT_ROWS,
  parseCatalogCsv,
  reviewCatalogImport,
  validateCatalogImportPayload,
} from "./catalog-import.ts";

const labels = {
  divisionBrandingLabel: "Creative",
  divisionSignageLabel: "Outdoor Signs",
};

test("parses catalog CSV with company division labels, quoted fields, and currency amounts", () => {
  const rows = parseCatalogCsv(
    "\uFEFFDivision,Item name,Description,Category,Pricing type,Unit,Default price,VAT category,Setup fee,Active\r\n" +
      '"Outdoor Signs","Aluminium, tray","Made to size\nwith edge returns",Panels,sqm,sqm,1200.50,standard,50.25,yes\r\n',
    labels,
  );

  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].issues, []);
  assert.deepEqual(rows[0].values, {
    division: "signage",
    name: "Aluminium, tray",
    description: "Made to size\nwith edge returns",
    category: "Panels",
    pricingType: "sqm",
    unit: "sqm",
    defaultPriceCents: 120050,
    defaultCostCents: 0,
    vatCategory: "standard",
    setupFeeCents: 5025,
    breakdownItems: [],
    active: true,
  });
});

test("parses optional internal costs and BOM components without exposing malformed rows", () => {
  const rows = parseCatalogCsv(
    "Division,Name,Pricing type,Unit,Default price,Default cost,BOM\n" +
      'Branding,Printed panel,piece,each,120,45.50,"[{""name"":""Aluminium sheet"",""qty"":2,""unit"":""pcs"",""unitPrice"":12.25}]"\n' +
      'Branding,Blank panel,piece,each,120,,"[]"\n',
    labels,
  );

  assert.equal(rows[0].issues.length, 0);
  assert.equal(rows[0].values.defaultCostCents, 4550);
  assert.deepEqual(rows[0].values.breakdownItems, [
    {
      id: "component-1",
      name: "Aluminium sheet",
      qty: 2,
      unit: "pcs",
      unitPriceCents: 1225,
    },
  ]);
  assert.equal(rows[1].issues.length, 0);
  assert.equal(rows[1].values.defaultCostCents, 0);
  assert.deepEqual(rows[1].values.breakdownItems, []);

  const invalid = parseCatalogCsv(
    "Division,Name,Pricing type,Unit,Default price,BOM\n" +
      'Branding,Bad BOM,piece,each,120,"[{""name"":"""",""qty"":0,""unit"":""pcs"",""unitPrice"":-1}]"\n',
    labels,
  );
  assert.match(invalid[0].issues.join(" "), /BOM component 1 name is required/i);
  assert.match(invalid[0].issues.join(" "), /quantity must be a positive number/i);
  assert.match(invalid[0].issues.join(" "), /BOM component 1 cost must be a non-negative amount/i);
});

test("rejects missing headers and flags invalid catalog row values", () => {
  assert.throws(() => parseCatalogCsv("Category,Price\nPanels,120"), /Item name/);
  assert.throws(() => parseCatalogCsv("Name,Price\nPanels,120"), /Division column/);

  const rows = parseCatalogCsv(
    "Division,Name,Pricing type,Unit,Default price,Active\n" +
      "Unknown,Panel,magic,each,-5,maybe\n",
    labels,
  );
  assert.equal(rows[0].issues.length, 4);
  assert.match(rows[0].issues.join(" "), /Division must match/);
  assert.match(rows[0].issues.join(" "), /Pricing type must be/);
  assert.match(rows[0].issues.join(" "), /Default price must be/);
  assert.match(rows[0].issues.join(" "), /Active must be/);
});

test("marks existing and in-file catalog names as duplicates within their division", () => {
  const candidates = parseCatalogCsv(
    "Division,Name,Pricing type,Unit,Default price\n" +
      "Creative,Existing, piece,each,120\n" +
      "branding,New,piece,each,120\n" +
      "Branding,New,piece,each,150\n" +
      "Outdoor Signs,New,piece,each,120\n",
    labels,
  );
  const reviewed = reviewCatalogImport(candidates, [{ division: "branding", name: "Existing" }]);

  assert.deepEqual(
    reviewed.map((row) => row.status),
    ["duplicate", "ready", "duplicate", "ready"],
  );
  assert.match(reviewed[0].duplicateReason ?? "", /already exists/);
  assert.match(reviewed[2].duplicateReason ?? "", /Duplicate catalog item in this file/);
});

test("revalidates canonical catalog payloads at the server boundary", () => {
  const rows = validateCatalogImportPayload([
    {
      rowNumber: 8,
      values: {
        division: "all",
        name: "Panel",
        description: "",
        category: "",
        pricingType: "piece",
        unit: "each",
        defaultPriceCents: 1200.5,
        defaultCostCents: 500,
        vatCategory: "standard",
        setupFeeCents: 0,
        breakdownItems: [
          {
            id: "client-chosen-id",
            name: "Aluminium",
            qty: 2,
            unit: "pcs",
            unitPriceCents: 125,
          },
        ],
        active: true,
      },
    },
  ]);

  assert.equal(rows[0].rowNumber, 8);
  assert.match(rows[0].issues.join(" "), /Division must match/);
  assert.match(rows[0].issues.join(" "), /whole number of cents/);
  assert.equal(rows[0].values.defaultCostCents, 500);
  assert.equal(rows[0].values.breakdownItems[0].id, "component-1");
  assert.throws(() => validateCatalogImportPayload([]), /at least one catalog row/);
  assert.throws(
    () => validateCatalogImportPayload(Array.from({ length: MAX_CATALOG_IMPORT_ROWS + 1 })),
    /up to 500 catalog items/,
  );
});

test("enforces the CSV row limit before accepting an import preview", () => {
  const rows = Array.from(
    { length: MAX_CATALOG_IMPORT_ROWS + 1 },
    (_, index) => `Branding,Item ${index + 1},piece,each,100`,
  );
  assert.throws(
    () => parseCatalogCsv(`Division,Name,Pricing type,Unit,Default price\n${rows.join("\n")}`),
    /up to 500 catalog items/,
  );
});
