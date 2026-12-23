import { parseCsvRecords } from "../csv-import.ts";
import type { PricingType, VatCategory } from "./calc.ts";
import type { Company, Division } from "./types.ts";
import { parseDivisionLabel } from "./division-labels.ts";

export const MAX_CATALOG_IMPORT_ROWS = 500;

export type CatalogImportValues = {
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
  breakdownItems: {
    id: string;
    name: string;
    qty: number;
    unit: string;
    unitPriceCents: number;
  }[];
  active: boolean;
};

export type CatalogImportRow = {
  rowNumber: number;
  values: CatalogImportValues;
  issues: string[];
};

export type ReviewedCatalogImportRow = CatalogImportRow & {
  status: "ready" | "duplicate" | "invalid";
  duplicateReason?: string;
};

export type CatalogImportExisting = Pick<CatalogImportValues, "division" | "name">;
type DivisionLabelFields = Pick<Company, "divisionBrandingLabel" | "divisionSignageLabel">;
type CatalogCsvField =
  keyof CatalogImportValues | "defaultPrice" | "defaultCost" | "setupFee" | "bom";

const HEADER_FIELDS: Record<string, CatalogCsvField> = {
  division: "division",
  brand: "division",
  "business division": "division",
  name: "name",
  "item name": "name",
  "product name": "name",
  "material name": "name",
  description: "description",
  specifications: "description",
  category: "category",
  "product category": "category",
  "pricing type": "pricingType",
  "pricing method": "pricingType",
  unit: "unit",
  "unit of measure": "unit",
  "default price": "defaultPrice",
  "unit price": "defaultPrice",
  price: "defaultPrice",
  "default cost": "defaultCost",
  "unit cost": "defaultCost",
  "vat category": "vatCategory",
  "setup fee": "setupFee",
  bom: "bom",
  components: "bom",
  "bill of materials": "bom",
  active: "active",
  status: "active",
};

const PRICING_FIELD = new Set(["piece", "sqm", "letter", "linear", "lump", "apparel"]);
const VAT_FIELD = new Set(["standard", "zero", "exempt"]);

function normalizedHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function normalizedName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function catalogItemImportKey(division: Division, name: string): string {
  return `${division}\u0000${normalizedName(name)}`;
}

function moneyCents(
  value: unknown,
  field: string,
  issues: string[],
  fromCsv: boolean,
  required: boolean,
): number {
  if (fromCsv) {
    if (value === undefined || value === null) {
      if (required) issues.push(`${field} is required.`);
      return 0;
    }
    if (typeof value !== "string") {
      issues.push(`${field} must be a non-negative amount with up to two decimal places.`);
      return 0;
    }
    const text = value.trim();
    if (!text) {
      if (required) issues.push(`${field} is required.`);
      return 0;
    }
    if (!/^\d+(?:\.\d{1,2})?$/.test(text)) {
      issues.push(`${field} must be a non-negative amount with up to two decimal places.`);
      return 0;
    }
    const cents = Math.round(Number(text) * 100);
    if (!Number.isSafeInteger(cents)) {
      issues.push(`${field} is too large.`);
      return 0;
    }
    return cents;
  }

  if (value === undefined || value === null || value === "") {
    if (required) issues.push(`${field} is required.`);
    return 0;
  }
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    issues.push(`${field} must be a non-negative whole number of cents.`);
    return 0;
  }
  return value;
}

function breakdownItems(
  value: unknown,
  issues: string[],
  fromCsv: boolean,
): CatalogImportValues["breakdownItems"] {
  if (value === undefined || value === null || value === "") return [];

  let items: unknown = value;
  if (fromCsv) {
    if (typeof value !== "string" || value.length > 30_000) {
      issues.push("BOM must be a JSON array no larger than 30,000 characters.");
      return [];
    }
    try {
      items = JSON.parse(value);
    } catch {
      issues.push("BOM must be valid JSON.");
      return [];
    }
  }
  if (!Array.isArray(items)) {
    issues.push("BOM must be a JSON array.");
    return [];
  }
  if (items.length > 100) {
    issues.push("BOM can contain at most 100 components per catalog item.");
    return [];
  }

  return items.map((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      issues.push(`BOM component ${index + 1} must be an object.`);
      return { id: `component-${index + 1}`, name: "", qty: 0, unit: "", unitPriceCents: 0 };
    }
    const raw = item as Record<string, unknown>;
    const name = typeof raw.name === "string" ? raw.name.trim() : "";
    const unit = typeof raw.unit === "string" ? raw.unit.trim() : "";
    const qty = raw.qty;
    if (!name) issues.push(`BOM component ${index + 1} name is required.`);
    else if (name.length > 240)
      issues.push(`BOM component ${index + 1} name must be 240 characters or fewer.`);
    if (!unit) issues.push(`BOM component ${index + 1} unit is required.`);
    else if (unit.length > 24)
      issues.push(`BOM component ${index + 1} unit must be 24 characters or fewer.`);
    if (typeof qty !== "number" || !Number.isFinite(qty) || qty <= 0 || qty > 1_000_000) {
      issues.push(
        `BOM component ${index + 1} quantity must be a positive number no greater than 1,000,000.`,
      );
    }

    const costIssues: string[] = [];
    const rawCost = fromCsv
      ? typeof raw.unitPrice === "number"
        ? String(raw.unitPrice)
        : raw.unitPrice
      : raw.unitPriceCents;
    const unitPriceCents = moneyCents(
      rawCost,
      `BOM component ${index + 1} cost`,
      costIssues,
      fromCsv,
      true,
    );
    issues.push(...costIssues);
    return {
      id: `component-${index + 1}`,
      name: name.slice(0, 240),
      qty: typeof qty === "number" && Number.isFinite(qty) ? qty : 0,
      unit: unit.slice(0, 24),
      unitPriceCents,
    };
  });
}

function validateCandidate(
  rowNumber: number,
  raw: Record<string, unknown>,
  labels: DivisionLabelFields | undefined,
  fromCsv: boolean,
  initialIssues: string[] = [],
): CatalogImportRow {
  const issues = [...initialIssues];
  const text = (field: string, required: boolean, limit: number) => {
    const value = raw[field];
    if (value !== undefined && value !== null && typeof value !== "string") {
      issues.push(`${field} must be text.`);
      return "";
    }
    const normalized = typeof value === "string" ? value.trim() : "";
    if (required && !normalized) issues.push(`${field} is required.`);
    if (normalized.length > limit) {
      issues.push(`${field} must be ${limit} characters or fewer.`);
    }
    return normalized;
  };

  const rawDivision = raw.division;
  const division = typeof rawDivision === "string" ? parseDivisionLabel(rawDivision, labels) : null;
  if (!division) issues.push("Division must match one of the configured division labels.");

  const name = text("name", true, 240);
  const description = text("description", false, 400);
  const category = text("category", false, 80);
  const pricingTypeText = text("pricingType", true, 24).toLowerCase();
  const pricingType = PRICING_FIELD.has(pricingTypeText) ? (pricingTypeText as PricingType) : null;
  if (!pricingType) {
    issues.push("Pricing type must be piece, sqm, letter, linear, lump, or apparel.");
  }
  const unit = text("unit", true, 24);

  const defaultPriceCents = moneyCents(
    fromCsv ? raw.defaultPrice : raw.defaultPriceCents,
    "Default price",
    issues,
    fromCsv,
    true,
  );
  const defaultCostCents = moneyCents(
    fromCsv ? raw.defaultCost : raw.defaultCostCents,
    "Default cost",
    issues,
    fromCsv,
    false,
  );
  const setupFeeCents = moneyCents(
    fromCsv ? raw.setupFee : raw.setupFeeCents,
    "Setup fee",
    issues,
    fromCsv,
    false,
  );
  const components = breakdownItems(fromCsv ? raw.bom : raw.breakdownItems, issues, fromCsv);

  const vatCategoryText =
    raw.vatCategory === undefined || raw.vatCategory === null || raw.vatCategory === ""
      ? "standard"
      : typeof raw.vatCategory === "string"
        ? raw.vatCategory.trim().toLowerCase()
        : "";
  const vatCategory = VAT_FIELD.has(vatCategoryText) ? (vatCategoryText as VatCategory) : null;
  if (!vatCategory) issues.push("VAT category must be standard, zero, or exempt.");

  const rawActive = raw.active;
  let active = true;
  if (fromCsv && typeof rawActive === "string") {
    const normalized = rawActive.trim().toLowerCase();
    if (normalized && ["true", "yes", "1", "active"].includes(normalized)) {
      active = true;
    } else if (normalized && ["false", "no", "0", "inactive"].includes(normalized)) {
      active = false;
    } else if (normalized) {
      issues.push("Active must be true or false.");
    }
  } else if (rawActive !== undefined && rawActive !== null) {
    if (typeof rawActive !== "boolean") {
      issues.push("Active must be a boolean.");
    } else {
      active = rawActive;
    }
  }

  return {
    rowNumber,
    values: {
      division: division ?? "branding",
      name,
      description,
      category,
      pricingType: pricingType ?? "piece",
      unit,
      defaultPriceCents,
      defaultCostCents,
      vatCategory: vatCategory ?? "standard",
      setupFeeCents,
      breakdownItems: components,
      active,
    },
    issues,
  };
}

export function parseCatalogCsv(source: string, labels?: DivisionLabelFields): CatalogImportRow[] {
  const records = parseCsvRecords(source);
  const headerIndex = records.findIndex((record) => record.some((value) => value.trim()));
  if (headerIndex < 0) throw new Error("The CSV is empty.");

  const headers = records[headerIndex].map((header) => HEADER_FIELDS[normalizedHeader(header)]);
  if (!headers.includes("name")) {
    throw new Error("Add an Item name, Product name, or Material name column to the CSV.");
  }
  if (!headers.includes("division")) {
    throw new Error("Add a Division column to the CSV.");
  }

  const dataRecords = records
    .map((values, index) => ({ values, index }))
    .slice(headerIndex + 1)
    .filter(({ values }) => values.some((value) => value.trim()));
  if (dataRecords.length === 0) throw new Error("The CSV has headers but no catalog rows.");
  if (dataRecords.length > MAX_CATALOG_IMPORT_ROWS) {
    throw new Error(`Import up to ${MAX_CATALOG_IMPORT_ROWS} catalog items per file.`);
  }

  return dataRecords.map(({ values: cells, index }) => {
    const raw: Record<string, unknown> = {};
    for (let column = 0; column < headers.length; column += 1) {
      const field = headers[column];
      if (field && raw[field] === undefined) raw[field] = cells[column] ?? "";
    }
    const extraCells = cells.slice(headers.length);
    const issues = extraCells.some((value) => value.trim())
      ? ["The row has values beyond the CSV headers."]
      : [];
    return validateCandidate(index + 1, raw, labels, true, issues);
  });
}

export function validateCatalogImportPayload(
  input: unknown,
  labels?: DivisionLabelFields,
): CatalogImportRow[] {
  if (!Array.isArray(input) || input.length === 0) {
    throw new Error("Select at least one catalog row to import.");
  }
  if (input.length > MAX_CATALOG_IMPORT_ROWS) {
    throw new Error(`Import up to ${MAX_CATALOG_IMPORT_ROWS} catalog items per batch.`);
  }

  return input.map((item, index) => {
    if (!item || typeof item !== "object") {
      return validateCandidate(index + 2, {}, labels, false, ["Import row is invalid."]);
    }
    const record = item as Record<string, unknown>;
    const rowNumber =
      typeof record.rowNumber === "number" &&
      Number.isInteger(record.rowNumber) &&
      record.rowNumber > 0
        ? record.rowNumber
        : index + 2;
    const values =
      record.values && typeof record.values === "object"
        ? (record.values as Record<string, unknown>)
        : {};
    return validateCandidate(rowNumber, values, labels, false);
  });
}

export function reviewCatalogImport(
  rows: CatalogImportRow[],
  existing: CatalogImportExisting[],
): ReviewedCatalogImportRow[] {
  const existingItems = new Set(
    existing.map((item) => catalogItemImportKey(item.division, item.name)),
  );
  const importedItems = new Set<string>();

  return rows.map((row) => {
    if (row.issues.length > 0) return { ...row, status: "invalid" };

    const key = catalogItemImportKey(row.values.division, row.values.name);
    const reasons: string[] = [];
    if (existingItems.has(key)) {
      reasons.push("An item with this name already exists in this division.");
    }
    if (importedItems.has(key)) reasons.push("Duplicate catalog item in this file.");
    importedItems.add(key);

    return reasons.length
      ? { ...row, status: "duplicate", duplicateReason: reasons.join(" ") }
      : { ...row, status: "ready" };
  });
}
