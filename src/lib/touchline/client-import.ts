import { normalizeKraPin } from "./client-identity.ts";

export const MAX_CLIENT_IMPORT_ROWS = 500;

export type ClientImportValues = {
  name: string;
  tradingName: string;
  kraPin: string;
  clientType: string;
  physicalAddress: string;
  postalAddress: string;
  town: string;
  industry: string;
  notes: string;
  paymentTermsDays?: number;
  contactName: string;
  phone: string;
  email: string;
};

export type ClientImportRow = {
  rowNumber: number;
  values: ClientImportValues;
  issues: string[];
};

export type ReviewedClientImportRow = ClientImportRow & {
  status: "ready" | "duplicate" | "invalid";
  duplicateReason?: string;
};

export type ClientImportExisting = {
  name: string;
  kraPin?: string;
};

type StringClientField = Exclude<keyof ClientImportValues, "paymentTermsDays">;

const FIELD_LIMITS: Partial<Record<StringClientField, number>> = {
  name: 200,
  tradingName: 200,
  kraPin: 40,
  clientType: 80,
  physicalAddress: 300,
  postalAddress: 300,
  town: 80,
  industry: 80,
  notes: 2000,
  contactName: 160,
  phone: 40,
  email: 160,
};

const STRING_FIELDS: StringClientField[] = [
  "name",
  "tradingName",
  "kraPin",
  "clientType",
  "physicalAddress",
  "postalAddress",
  "town",
  "industry",
  "notes",
  "contactName",
  "phone",
  "email",
];

const HEADER_FIELDS: Record<string, keyof ClientImportValues> = {
  name: "name",
  "client name": "name",
  "company name": "name",
  "client company name": "name",
  "business name": "name",
  client: "name",
  company: "name",
  "trading name": "tradingName",
  "kra pin": "kraPin",
  "kra pin optional": "kraPin",
  "tax pin": "kraPin",
  "client type": "clientType",
  category: "clientType",
  "physical address": "physicalAddress",
  address: "physicalAddress",
  "postal address": "postalAddress",
  town: "town",
  city: "town",
  industry: "industry",
  notes: "notes",
  "payment terms days": "paymentTermsDays",
  "payment terms": "paymentTermsDays",
  "contact name": "contactName",
  "contact person": "contactName",
  phone: "phone",
  "contact phone": "phone",
  mobile: "phone",
  email: "email",
  "contact email": "email",
};

function normalizedHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function parseCsvRecords(text: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let cell = "";
  let inQuotes = false;
  let afterQuote = false;
  const source = text.replace(/^\uFEFF/, "");

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (inQuotes) {
      if (character === '"' && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        inQuotes = false;
        afterQuote = true;
      } else {
        cell += character;
      }
      continue;
    }

    if (character === '"') {
      if (cell.length !== 0 || afterQuote) {
        throw new Error("The CSV contains a quote in an unexpected position.");
      }
      inQuotes = true;
    } else if (character === ",") {
      record.push(cell);
      cell = "";
      afterQuote = false;
    } else if (character === "\n" || character === "\r") {
      record.push(cell);
      records.push(record);
      record = [];
      cell = "";
      afterQuote = false;
      if (character === "\r" && source[index + 1] === "\n") index += 1;
    } else if (afterQuote) {
      if (!/\s/.test(character)) {
        throw new Error("The CSV contains text after a closing quote.");
      }
    } else {
      cell += character;
    }
  }

  if (inQuotes) throw new Error("The CSV has an unclosed quoted field.");
  if (cell.length > 0 || record.length > 0 || afterQuote) {
    record.push(cell);
    records.push(record);
  }
  return records;
}

function validateCandidate(
  rowNumber: number,
  rawValues: Record<string, unknown>,
  initialIssues: string[] = [],
): ClientImportRow {
  const issues = [...initialIssues];
  const values = {} as ClientImportValues;

  for (const field of STRING_FIELDS) {
    const value = rawValues[field];
    if (value !== undefined && typeof value !== "string") {
      issues.push(`${field} must be text.`);
    }
    const normalized = typeof value === "string" ? value.trim() : "";
    const limit = FIELD_LIMITS[field];
    if (limit && normalized.length > limit) {
      issues.push(`${field} must be ${limit} characters or fewer.`);
    }
    values[field] = normalized;
  }

  if (!values.name) issues.push("Client name is required.");
  if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    issues.push("Email address is invalid.");
  }

  const terms = rawValues.paymentTermsDays;
  if (terms !== undefined && terms !== null && terms !== "") {
    if (typeof terms !== "number" || !Number.isInteger(terms) || terms < 0 || terms > 3650) {
      issues.push("Payment terms must be a whole number from 0 to 3650 days.");
    } else {
      values.paymentTermsDays = terms;
    }
  }

  return { rowNumber, values, issues };
}

export function parseClientCsv(text: string): ClientImportRow[] {
  const records = parseCsvRecords(text);
  const headerIndex = records.findIndex((record) => record.some((value) => value.trim()));
  if (headerIndex < 0) throw new Error("The CSV is empty.");

  const headers = records[headerIndex].map((header) => HEADER_FIELDS[normalizedHeader(header)]);
  if (!headers.includes("name")) {
    throw new Error("Add a Client name or Company name column to the CSV.");
  }

  const dataRecords = records
    .map((values, index) => ({ values, index }))
    .slice(headerIndex + 1)
    .filter(({ values }) => values.some((value) => value.trim()));
  if (dataRecords.length === 0) {
    throw new Error("The CSV has headers but no client rows.");
  }
  if (dataRecords.length > MAX_CLIENT_IMPORT_ROWS) {
    throw new Error(`Import up to ${MAX_CLIENT_IMPORT_ROWS} clients per file.`);
  }

  return dataRecords.map(({ values: cells, index }) => {
    const rawValues: Record<string, unknown> = {};
    for (let column = 0; column < headers.length; column += 1) {
      const field = headers[column];
      if (field && rawValues[field] === undefined) {
        rawValues[field] = cells[column] ?? "";
      }
    }

    const issues: string[] = [];
    if (cells.slice(headers.length).some((value) => value.trim())) {
      issues.push("The row has values beyond the CSV headers.");
    }

    const rawTerms = rawValues.paymentTermsDays;
    if (typeof rawTerms === "string" && rawTerms.trim()) {
      const parsed = Number(rawTerms.trim());
      rawValues.paymentTermsDays = Number.isInteger(parsed) ? parsed : Number.NaN;
    } else {
      delete rawValues.paymentTermsDays;
    }
    return validateCandidate(index + 1, rawValues, issues);
  });
}

export function validateClientImportPayload(input: unknown): ClientImportRow[] {
  if (!Array.isArray(input) || input.length === 0) {
    throw new Error("Select at least one client row to import.");
  }
  if (input.length > MAX_CLIENT_IMPORT_ROWS) {
    throw new Error(`Import up to ${MAX_CLIENT_IMPORT_ROWS} clients per batch.`);
  }

  return input.map((item, index) => {
    if (!item || typeof item !== "object") {
      return validateCandidate(index + 2, {}, ["Import row is invalid."]);
    }
    const record = item as Record<string, unknown>;
    const rowNumber =
      typeof record.rowNumber === "number" &&
      Number.isInteger(record.rowNumber) &&
      record.rowNumber > 0
        ? record.rowNumber
        : index + 2;
    const rawValues =
      record.values && typeof record.values === "object"
        ? (record.values as Record<string, unknown>)
        : {};
    return validateCandidate(rowNumber, rawValues);
  });
}

export function reviewClientImport(
  rows: ClientImportRow[],
  existing: ClientImportExisting[],
): ReviewedClientImportRow[] {
  const existingNames = new Set(
    existing.map((client) => client.name.trim().toLowerCase()).filter(Boolean),
  );
  const existingPins = new Set(
    existing.map((client) => normalizeKraPin(client.kraPin ?? "")).filter(Boolean),
  );
  const importedNames = new Set<string>();
  const importedPins = new Set<string>();

  return rows.map((row) => {
    if (row.issues.length > 0) return { ...row, status: "invalid" };

    const name = row.values.name.trim().toLowerCase();
    const pin = normalizeKraPin(row.values.kraPin);
    const reasons: string[] = [];
    if (existingNames.has(name)) reasons.push("Client name already exists.");
    if (pin && existingPins.has(pin)) reasons.push("KRA PIN already exists.");
    if (importedNames.has(name) || (pin && importedPins.has(pin))) {
      reasons.push("Duplicate client in this file.");
    }
    importedNames.add(name);
    if (pin) importedPins.add(pin);

    return reasons.length
      ? { ...row, status: "duplicate", duplicateReason: reasons.join(" ") }
      : { ...row, status: "ready" };
  });
}
