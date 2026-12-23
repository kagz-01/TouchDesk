import { parseCsvRecords } from "../csv-import.ts";
import type { VatCategory, VatMode } from "./calc.ts";
import type { Company, Division } from "./types.ts";
import { parseDivisionLabel } from "./division-labels.ts";

export const MAX_OPEN_QUOTE_IMPORT_LINES = 500;
export const MAX_OPEN_QUOTES_PER_IMPORT = 100;
export const MAX_LINES_PER_IMPORTED_QUOTE = 200;

export type OpenQuoteImportLine = {
  description: string;
  qtyMilli: number;
  unit: string;
  unitPriceCents: number;
  vatCategory: VatCategory;
  setupFeeCents: number;
};

export type OpenQuoteImportValues = {
  sourceReference: string;
  clientName: string;
  division: Division;
  projectTitle: string;
  sourceStatus: string;
  vatMode: VatMode;
  sourceTotalCents?: number;
  lines: OpenQuoteImportLine[];
};

export type OpenQuoteImportRow = {
  rowNumber: number;
  rowNumbers: number[];
  values: OpenQuoteImportValues;
  issues: string[];
};

export type ReviewedOpenQuoteImportRow = OpenQuoteImportRow & {
  status: "ready" | "duplicate" | "invalid";
  duplicateReason?: string;
  resolvedClientId?: string;
};

type DivisionLabelFields = Pick<Company, "divisionBrandingLabel" | "divisionSignageLabel">;
type CsvField =
  | "sourceReference"
  | "clientName"
  | "division"
  | "projectTitle"
  | "sourceStatus"
  | "description"
  | "quantity"
  | "unit"
  | "unitPrice"
  | "vatMode"
  | "vatCategory"
  | "setupFee"
  | "sourceTotal";

const HEADER_FIELDS: Record<string, CsvField> = {
  "source quote ref": "sourceReference",
  "source quote reference": "sourceReference",
  "source quotation reference": "sourceReference",
  "source quotation number": "sourceReference",
  "legacy quote ref": "sourceReference",
  "client name": "clientName",
  "company name": "clientName",
  division: "division",
  "project title": "projectTitle",
  project: "projectTitle",
  "source status": "sourceStatus",
  "quote status": "sourceStatus",
  "line description": "description",
  description: "description",
  quantity: "quantity",
  qty: "quantity",
  unit: "unit",
  "unit of measure": "unit",
  "unit price": "unitPrice",
  "selling price": "unitPrice",
  "vat mode": "vatMode",
  "vat category": "vatCategory",
  "setup fee": "setupFee",
  "source total": "sourceTotal",
  "quotation total": "sourceTotal",
};

const VAT_CATEGORIES = new Set(["standard", "zero", "exempt"]);
const VAT_MODES = new Set(["exclusive", "inclusive", "exempt"]);

function normalizedHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function normalizedIdentity(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function parseAmount(value: string, field: string, issues: string[]): number {
  const text = value.trim();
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

function parseQuantity(value: string, issues: string[]): number {
  const text = value.trim();
  if (!/^\d+(?:\.\d{1,3})?$/.test(text)) {
    issues.push("Quantity must be a positive amount with up to three decimal places.");
    return 0;
  }
  const milli = Math.round(Number(text) * 1000);
  if (!Number.isSafeInteger(milli) || milli <= 0) {
    issues.push("Quantity must be greater than zero and within the supported range.");
    return 0;
  }
  return milli;
}

function validateText(
  value: unknown,
  field: string,
  required: boolean,
  limit: number,
  issues: string[],
): string {
  if (value !== undefined && value !== null && typeof value !== "string") {
    issues.push(`${field} must be text.`);
    return "";
  }
  const text = typeof value === "string" ? value.trim() : "";
  if (required && !text) issues.push(`${field} is required.`);
  if (text.length > limit) issues.push(`${field} must be ${limit} characters or fewer.`);
  return text;
}

function validateCandidate(
  rowNumber: number,
  rowNumbers: number[],
  raw: Record<string, unknown>,
  labels: DivisionLabelFields | undefined,
  carriedIssues: string[] = [],
): OpenQuoteImportRow {
  const issues = [...carriedIssues];
  const sourceReference = validateText(raw.sourceReference, "Source quote reference", true, 80, issues);
  const clientName = validateText(raw.clientName, "Client name", true, 200, issues);
  const rawDivision = raw.division;
  const division =
    typeof rawDivision === "string" ? parseDivisionLabel(rawDivision, labels) : null;
  if (!division) issues.push("Division must match one of the configured division labels.");
  const projectTitle = validateText(raw.projectTitle, "Project title", true, 200, issues);
  const sourceStatus = validateText(raw.sourceStatus, "Source status", true, 80, issues);
  const rawVatMode = raw.vatMode;
  const vatModeText =
    rawVatMode === undefined || rawVatMode === null || rawVatMode === ""
      ? "exclusive"
      : typeof rawVatMode === "string"
        ? rawVatMode.trim().toLowerCase()
        : "";
  const vatMode = VAT_MODES.has(vatModeText) ? (vatModeText as VatMode) : null;
  if (!vatMode) issues.push("VAT mode must be exclusive, inclusive, or exempt.");
  const rawSourceTotal = raw.sourceTotalCents;
  let sourceTotalCents: number | undefined;
  if (rawSourceTotal !== undefined && rawSourceTotal !== null && rawSourceTotal !== "") {
    if (
      typeof rawSourceTotal !== "number" ||
      !Number.isSafeInteger(rawSourceTotal) ||
      rawSourceTotal < 0
    ) {
      issues.push("Source total must be a non-negative whole number of cents.");
    } else {
      sourceTotalCents = rawSourceTotal;
    }
  }

  const rawLines = raw.lines;
  const lineInputs = Array.isArray(rawLines) ? rawLines : [];
  if (!Array.isArray(rawLines) || lineInputs.length === 0) {
    issues.push("At least one quotation line is required.");
  }
  if (lineInputs.length > MAX_LINES_PER_IMPORTED_QUOTE) {
    issues.push(`A quotation can contain at most ${MAX_LINES_PER_IMPORTED_QUOTE} imported lines.`);
  }

  const lines = lineInputs.slice(0, MAX_LINES_PER_IMPORTED_QUOTE).map((item, index) => {
    if (!item || typeof item !== "object") {
      issues.push(`Line ${index + 1} is invalid.`);
      return {
        description: "",
        qtyMilli: 0,
        unit: "",
        unitPriceCents: 0,
        vatCategory: "standard" as VatCategory,
        setupFeeCents: 0,
      };
    }
    const line = item as Record<string, unknown>;
    const description = validateText(line.description, `Line ${index + 1} description`, true, 400, issues);
    const unit = validateText(line.unit, `Line ${index + 1} unit`, true, 24, issues);
    const qtyMilli = line.qtyMilli;
    if (typeof qtyMilli !== "number" || !Number.isSafeInteger(qtyMilli) || qtyMilli <= 0) {
      issues.push(`Line ${index + 1} quantity must be a positive whole number of milli-units.`);
    }
    const unitPriceCents = line.unitPriceCents;
    if (
      typeof unitPriceCents !== "number" ||
      !Number.isSafeInteger(unitPriceCents) ||
      unitPriceCents < 0
    ) {
      issues.push(`Line ${index + 1} unit price must be a non-negative whole number of cents.`);
    }
    const rawVatCategory =
      line.vatCategory === undefined || line.vatCategory === null || line.vatCategory === ""
        ? "standard"
        : typeof line.vatCategory === "string"
          ? line.vatCategory.trim().toLowerCase()
          : "";
    const vatCategory = VAT_CATEGORIES.has(rawVatCategory)
      ? (rawVatCategory as VatCategory)
      : null;
    if (!vatCategory) issues.push(`Line ${index + 1} VAT category must be standard, zero, or exempt.`);
    const setupFeeCents =
      line.setupFeeCents === undefined || line.setupFeeCents === null || line.setupFeeCents === ""
        ? 0
        : line.setupFeeCents;
    if (
      typeof setupFeeCents !== "number" ||
      !Number.isSafeInteger(setupFeeCents) ||
      setupFeeCents < 0
    ) {
      issues.push(`Line ${index + 1} setup fee must be a non-negative whole number of cents.`);
    }
    return {
      description,
      qtyMilli: typeof qtyMilli === "number" ? qtyMilli : 0,
      unit,
      unitPriceCents: typeof unitPriceCents === "number" ? unitPriceCents : 0,
      vatCategory: vatCategory ?? "standard",
      setupFeeCents: typeof setupFeeCents === "number" ? setupFeeCents : 0,
    };
  });

  return {
    rowNumber,
    rowNumbers,
    values: {
      sourceReference,
      clientName,
      division: division ?? "branding",
      projectTitle,
      sourceStatus,
      vatMode: vatMode ?? "exclusive",
      ...(sourceTotalCents === undefined ? {} : { sourceTotalCents }),
      lines,
    },
    issues,
  };
}

export function parseOpenQuoteCsv(
  source: string,
  labels?: DivisionLabelFields,
): OpenQuoteImportRow[] {
  const records = parseCsvRecords(source);
  const headerIndex = records.findIndex((record) => record.some((value) => value.trim()));
  if (headerIndex < 0) throw new Error("The CSV is empty.");
  const headers = records[headerIndex].map((header) => HEADER_FIELDS[normalizedHeader(header)]);
  const requiredHeaders: CsvField[] = [
    "sourceReference",
    "clientName",
    "division",
    "projectTitle",
    "sourceStatus",
    "description",
    "quantity",
    "unit",
    "unitPrice",
  ];
  const missing = requiredHeaders.filter((field) => !headers.includes(field));
  if (missing.length > 0) {
    throw new Error(
      "Add the required columns: Source quote ref, Client name, Division, Project title, Source status, Line description, Quantity, Unit, and Unit price.",
    );
  }

  const dataRecords = records
    .map((values, index) => ({ values, index }))
    .slice(headerIndex + 1)
    .filter(({ values }) => values.some((value) => value.trim()));
  if (dataRecords.length === 0) throw new Error("The CSV has headers but no quotation lines.");
  if (dataRecords.length > MAX_OPEN_QUOTE_IMPORT_LINES) {
    throw new Error(`Import up to ${MAX_OPEN_QUOTE_IMPORT_LINES} quotation lines per file.`);
  }

  const grouped = new Map<string, OpenQuoteImportRow>();
  for (const { values: cells, index } of dataRecords) {
    const raw: Record<string, unknown> = {};
    for (let column = 0; column < headers.length; column += 1) {
      const field = headers[column];
      if (field && raw[field] === undefined) raw[field] = cells[column] ?? "";
    }
    const lineIssues: string[] = [];
    const rawDivision = typeof raw.division === "string" ? raw.division : "";
    const division = parseDivisionLabel(rawDivision, labels) ?? "branding";
    if (!parseDivisionLabel(rawDivision, labels)) {
      lineIssues.push("Division must match one of the configured division labels.");
    }
    const description = validateText(raw.description, "Line description", true, 400, lineIssues);
    const unit = validateText(raw.unit, "Unit", true, 24, lineIssues);
    const quantity = typeof raw.quantity === "string" ? raw.quantity : "";
    const qtyMilli = parseQuantity(quantity, lineIssues);
    const price = typeof raw.unitPrice === "string" ? raw.unitPrice : "";
    const unitPriceCents = parseAmount(price, "Unit price", lineIssues);
    const vatCategoryText =
      raw.vatCategory === undefined || raw.vatCategory === null || raw.vatCategory === ""
        ? "standard"
        : typeof raw.vatCategory === "string"
          ? raw.vatCategory.trim().toLowerCase()
          : "";
    const vatCategory = VAT_CATEGORIES.has(vatCategoryText)
      ? (vatCategoryText as VatCategory)
      : null;
    if (!vatCategory) lineIssues.push("VAT category must be standard, zero, or exempt.");
    const setupFeeText =
      raw.setupFee === undefined || raw.setupFee === null || raw.setupFee === ""
        ? "0"
        : typeof raw.setupFee === "string"
          ? raw.setupFee
          : "";
    const setupFeeCents = parseAmount(setupFeeText, "Setup fee", lineIssues);
    const sourceTotalText =
      raw.sourceTotal === undefined || raw.sourceTotal === null || raw.sourceTotal === ""
        ? ""
        : typeof raw.sourceTotal === "string"
          ? raw.sourceTotal
          : "";
    const sourceTotalCents = sourceTotalText
      ? parseAmount(sourceTotalText, "Source total", lineIssues)
      : undefined;
    const vatModeText =
      raw.vatMode === undefined || raw.vatMode === null || raw.vatMode === ""
        ? "exclusive"
        : typeof raw.vatMode === "string"
          ? raw.vatMode.trim().toLowerCase()
          : "";
    const vatMode = VAT_MODES.has(vatModeText) ? (vatModeText as VatMode) : null;
    if (!vatMode) lineIssues.push("VAT mode must be exclusive, inclusive, or exempt.");
    const sourceReference = validateText(
      raw.sourceReference,
      "Source quote reference",
      true,
      80,
      lineIssues,
    );
    const clientName = validateText(raw.clientName, "Client name", true, 200, lineIssues);
    const projectTitle = validateText(raw.projectTitle, "Project title", true, 200, lineIssues);
    const sourceStatus = validateText(raw.sourceStatus, "Source status", true, 80, lineIssues);
    if (cells.slice(headers.length).some((value) => value.trim())) {
      lineIssues.push("The row has values beyond the CSV headers.");
    }
    const groupKey = `${normalizedIdentity(sourceReference)}\u0000${normalizedIdentity(clientName)}`;
    const rowNumber = index + 1;
    const line = {
      description,
      qtyMilli,
      unit,
      unitPriceCents,
      vatCategory: vatCategory ?? "standard",
      setupFeeCents,
    };
    const group = grouped.get(groupKey);
    if (!group) {
      grouped.set(
        groupKey,
        validateCandidate(
          rowNumber,
          [rowNumber],
          {
            sourceReference,
            clientName,
            division,
            projectTitle,
            sourceStatus,
            vatMode: vatMode ?? "exclusive",
            ...(sourceTotalCents === undefined ? {} : { sourceTotalCents }),
            lines: [line],
          },
          labels,
          lineIssues,
        ),
      );
      continue;
    }

    const scalarFields: (keyof Pick<
      OpenQuoteImportValues,
      "division" | "projectTitle" | "sourceStatus" | "vatMode"
    >)[] = ["division", "projectTitle", "sourceStatus", "vatMode"];
    for (const field of scalarFields) {
      const previous = String(group.values[field]).trim().toLowerCase();
      const current = String(
        field === "division" ? division : field === "projectTitle" ? projectTitle : field === "sourceStatus" ? sourceStatus : vatMode,
      )
        .trim()
        .toLowerCase();
      if (previous !== current) {
        group.issues.push(`Rows for source reference "${sourceReference}" disagree on ${field}.`);
      }
    }
    if (
      sourceTotalCents !== undefined &&
      group.values.sourceTotalCents !== undefined &&
      group.values.sourceTotalCents !== sourceTotalCents
    ) {
      group.issues.push(`Rows for source reference "${sourceReference}" disagree on source total.`);
    } else if (sourceTotalCents !== undefined) {
      group.values.sourceTotalCents = sourceTotalCents;
    }
    group.rowNumbers.push(rowNumber);
    group.issues.push(...lineIssues);
    group.values.lines.push(line);
  }

  const rows = [...grouped.values()];
  if (rows.length > MAX_OPEN_QUOTES_PER_IMPORT) {
    throw new Error(`Import up to ${MAX_OPEN_QUOTES_PER_IMPORT} quotations per batch.`);
  }
  return rows.map((row) =>
    row.values.lines.length > MAX_LINES_PER_IMPORTED_QUOTE
      ? {
          ...row,
          issues: [
            ...row.issues,
            `A quotation can contain at most ${MAX_LINES_PER_IMPORTED_QUOTE} imported lines.`,
          ],
        }
      : row,
  );
}

export function validateOpenQuoteImportPayload(
  input: unknown,
  labels?: DivisionLabelFields,
): OpenQuoteImportRow[] {
  if (!Array.isArray(input) || input.length === 0) {
    throw new Error("Select at least one quotation group to import.");
  }
  if (input.length > MAX_OPEN_QUOTES_PER_IMPORT) {
    throw new Error(`Import up to ${MAX_OPEN_QUOTES_PER_IMPORT} quotations per batch.`);
  }

  const rows = input.map((item, index) => {
    if (!item || typeof item !== "object") {
      return validateCandidate(index + 2, [index + 2], {}, labels, ["Import row is invalid."]);
    }
    const record = item as Record<string, unknown>;
    const rowNumber =
      typeof record.rowNumber === "number" &&
      Number.isInteger(record.rowNumber) &&
      record.rowNumber > 0
        ? record.rowNumber
        : index + 2;
    const rowNumbers = Array.isArray(record.rowNumbers)
      ? record.rowNumbers.filter(
          (value): value is number =>
            typeof value === "number" && Number.isInteger(value) && value > 0,
        ).slice(0, MAX_OPEN_QUOTE_IMPORT_LINES)
      : [rowNumber];
    const rawValues =
      record.values && typeof record.values === "object"
        ? (record.values as Record<string, unknown>)
        : {};
    const carriedIssues = Array.isArray(record.issues)
      ? record.issues
          .filter((issue): issue is string => typeof issue === "string")
          .slice(0, 40)
          .map((issue) => issue.slice(0, 500))
      : [];
    return validateCandidate(rowNumber, rowNumbers, rawValues, labels, carriedIssues);
  });
  if (rows.reduce((total, row) => total + row.values.lines.length, 0) > MAX_OPEN_QUOTE_IMPORT_LINES) {
    throw new Error(`Import up to ${MAX_OPEN_QUOTE_IMPORT_LINES} quotation lines per batch.`);
  }
  return rows;
}

export function reviewOpenQuoteImport(
  rows: OpenQuoteImportRow[],
  clients: { id: string; name: string }[],
  existingQuotes: { clientId: string; clientRef: string }[],
): ReviewedOpenQuoteImportRow[] {
  const clientsByName = new Map<string, { id: string; name: string }[]>();
  for (const client of clients) {
    const key = normalizedIdentity(client.name);
    clientsByName.set(key, [...(clientsByName.get(key) ?? []), client]);
  }
  const existingReferences = new Set(
    existingQuotes.map(
      (quote) => `${quote.clientId}\u0000${normalizedIdentity(quote.clientRef)}`,
    ),
  );
  const seenReferences = new Set<string>();

  return rows.map((row) => {
    const issues = [...row.issues];
    const matches = clientsByName.get(normalizedIdentity(row.values.clientName)) ?? [];
    if (matches.length === 0) issues.push("No existing client matches this name.");
    if (matches.length > 1) issues.push("More than one existing client matches this name.");
    if (issues.length > 0) return { ...row, issues, status: "invalid" };

    const client = matches[0]!;
    const key = `${client.id}\u0000${normalizedIdentity(row.values.sourceReference)}`;
    const reasons: string[] = [];
    if (existingReferences.has(key)) {
      reasons.push("A quotation with this client and source reference already exists.");
    }
    if (seenReferences.has(key)) reasons.push("Duplicate source reference in this file.");
    seenReferences.add(key);
    return reasons.length
      ? {
          ...row,
          status: "duplicate",
          duplicateReason: reasons.join(" "),
          resolvedClientId: client.id,
        }
      : { ...row, status: "ready", resolvedClientId: client.id };
  });
}
