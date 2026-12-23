import { parseCsvRecords } from "../csv-import.ts";

export const MAX_OPEN_JOBS_PER_IMPORT = 100;

export type OpenJobImportValues = {
  sourceJobRef: string;
  sourceQuoteRef: string;
  clientName: string;
  title: string;
  sourceStage: string;
  lpoNumber: string;
  deadline: string;
  priority: "low" | "normal" | "high" | "urgent";
  assignee: string;
  notes: string;
};

export type OpenJobImportRow = {
  rowNumber: number;
  values: OpenJobImportValues;
  issues: string[];
};

export type ReviewedOpenJobImportRow = OpenJobImportRow & {
  status: "ready" | "duplicate" | "invalid";
  duplicateReason?: string;
  resolvedClientId?: string;
  matchedQuote?: {
    id: string;
    number: string;
    lineCount: number;
  };
};

type CsvField = keyof OpenJobImportValues;

const HEADER_FIELDS: Record<string, CsvField> = {
  "source job ref": "sourceJobRef",
  "source job reference": "sourceJobRef",
  "legacy job ref": "sourceJobRef",
  "source quote ref": "sourceQuoteRef",
  "source quote reference": "sourceQuoteRef",
  "source quotation reference": "sourceQuoteRef",
  "source quotation number": "sourceQuoteRef",
  "client name": "clientName",
  "company name": "clientName",
  "job title": "title",
  title: "title",
  "source stage": "sourceStage",
  "job stage": "sourceStage",
  lpo: "lpoNumber",
  "lpo number": "lpoNumber",
  deadline: "deadline",
  "due date": "deadline",
  priority: "priority",
  assignee: "assignee",
  "assigned to": "assignee",
  notes: "notes",
};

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

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  if (Number(value.slice(0, 4)) < 1) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function validateCandidate(
  rowNumber: number,
  raw: Record<string, unknown>,
  carriedIssues: string[] = [],
): OpenJobImportRow {
  const issues = [...carriedIssues];
  const sourceJobRef = validateText(raw.sourceJobRef, "Source job reference", true, 80, issues);
  const sourceQuoteRef = validateText(raw.sourceQuoteRef, "Source quote reference", true, 80, issues);
  const clientName = validateText(raw.clientName, "Client name", true, 200, issues);
  const title = validateText(raw.title, "Job title", true, 200, issues);
  const sourceStage = validateText(raw.sourceStage, "Source stage", true, 80, issues);
  const lpoNumber = validateText(raw.lpoNumber, "LPO number", false, 80, issues);
  const deadline = validateText(raw.deadline, "Deadline", false, 10, issues);
  if (deadline && !validDate(deadline)) {
    issues.push("Deadline must be a valid date in YYYY-MM-DD format.");
  }
  const rawPriority = raw.priority;
  const priorityText =
    rawPriority === undefined || rawPriority === null || rawPriority === ""
      ? "normal"
      : typeof rawPriority === "string"
        ? rawPriority.trim().toLowerCase()
        : "";
  const priority = ["low", "normal", "high", "urgent"].includes(priorityText)
    ? (priorityText as OpenJobImportValues["priority"])
    : null;
  if (!priority) issues.push("Priority must be low, normal, high, or urgent.");
  const assignee = validateText(raw.assignee, "Source assignee", false, 120, issues);
  const notes = validateText(raw.notes, "Source notes", false, 2000, issues);

  return {
    rowNumber,
    values: {
      sourceJobRef,
      sourceQuoteRef,
      clientName,
      title,
      sourceStage,
      lpoNumber,
      deadline,
      priority: priority ?? "normal",
      assignee,
      notes,
    },
    issues,
  };
}

export function parseOpenJobCsv(source: string): OpenJobImportRow[] {
  const records = parseCsvRecords(source);
  const headerIndex = records.findIndex((record) => record.some((value) => value.trim()));
  if (headerIndex < 0) throw new Error("The CSV is empty.");
  const headers = records[headerIndex].map((header) => HEADER_FIELDS[normalizedHeader(header)]);
  const requiredHeaders: CsvField[] = [
    "sourceJobRef",
    "sourceQuoteRef",
    "clientName",
    "title",
    "sourceStage",
  ];
  if (requiredHeaders.some((field) => !headers.includes(field))) {
    throw new Error(
      "Add the required columns: Source job ref, Source quote ref, Client name, Job title, and Source stage.",
    );
  }

  const dataRecords = records
    .map((values, index) => ({ values, index }))
    .slice(headerIndex + 1)
    .filter(({ values }) => values.some((value) => value.trim()));
  if (dataRecords.length === 0) throw new Error("The CSV has headers but no job rows.");
  if (dataRecords.length > MAX_OPEN_JOBS_PER_IMPORT) {
    throw new Error(`Import up to ${MAX_OPEN_JOBS_PER_IMPORT} open jobs per batch.`);
  }

  return dataRecords.map(({ values: cells, index }) => {
    const raw: Record<string, unknown> = {};
    for (let column = 0; column < headers.length; column += 1) {
      const field = headers[column];
      if (field && raw[field] === undefined) raw[field] = cells[column] ?? "";
    }
    const issues = cells.slice(headers.length).some((value) => value.trim())
      ? ["The row has values beyond the CSV headers."]
      : [];
    return validateCandidate(index + 1, raw, issues);
  });
}

export function validateOpenJobImportPayload(input: unknown): OpenJobImportRow[] {
  if (!Array.isArray(input) || input.length === 0) {
    throw new Error("Select at least one job to import.");
  }
  if (input.length > MAX_OPEN_JOBS_PER_IMPORT) {
    throw new Error(`Import up to ${MAX_OPEN_JOBS_PER_IMPORT} open jobs per batch.`);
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
    const values =
      record.values && typeof record.values === "object"
        ? (record.values as Record<string, unknown>)
        : {};
    const issues = Array.isArray(record.issues)
      ? record.issues
          .filter((issue): issue is string => typeof issue === "string")
          .slice(0, 40)
          .map((issue) => issue.slice(0, 500))
      : [];
    return validateCandidate(rowNumber, values, issues);
  });
}

export function reviewOpenJobImport(
  rows: OpenJobImportRow[],
  clients: { id: string; name: string }[],
  quotes: {
    id: string;
    clientId: string;
    clientRef: string;
    number: string;
    lineCount: number;
    occupied: boolean;
  }[],
  existingSourceReferences: string[],
): ReviewedOpenJobImportRow[] {
  const clientsByName = new Map<string, { id: string; name: string }[]>();
  for (const client of clients) {
    const key = normalizedIdentity(client.name);
    clientsByName.set(key, [...(clientsByName.get(key) ?? []), client]);
  }
  const existingRefs = new Set(existingSourceReferences.map(normalizedIdentity));
  const seenRefs = new Set<string>();
  const seenQuotes = new Set<string>();

  return rows.map((row) => {
    const issues = [...row.issues];
    const clientsMatching = clientsByName.get(normalizedIdentity(row.values.clientName)) ?? [];
    if (clientsMatching.length === 0) issues.push("No existing client matches this name.");
    if (clientsMatching.length > 1) issues.push("More than one existing client matches this name.");
    if (clientsMatching.length !== 1) {
      return { ...row, issues, status: "invalid" };
    }
    const client = clientsMatching[0]!;
    const matchingQuotes = quotes.filter(
      (quote) =>
        quote.clientId === client.id &&
        normalizedIdentity(quote.clientRef) === normalizedIdentity(row.values.sourceQuoteRef),
    );
    if (matchingQuotes.length === 0) issues.push("No source quotation matches this client and reference.");
    if (matchingQuotes.length > 1) issues.push("More than one source quotation matches this client and reference.");
    const quote = matchingQuotes.length === 1 ? matchingQuotes[0] : undefined;
    if (quote?.occupied) issues.push("The source quotation already has linked work or allocations.");
    if (quote && quote.lineCount === 0) issues.push("The source quotation has no included lines to allocate.");
    if (issues.length > 0) {
      return {
        ...row,
        issues,
        status: "invalid",
        resolvedClientId: client.id,
        matchedQuote: quote
          ? { id: quote.id, number: quote.number, lineCount: quote.lineCount }
          : undefined,
      };
    }

    const reasons: string[] = [];
    const sourceRef = normalizedIdentity(row.values.sourceJobRef);
    if (existingRefs.has(sourceRef)) reasons.push("Source job reference already exists.");
    if (seenRefs.has(sourceRef)) reasons.push("Duplicate source job reference in this file.");
    if (quote && seenQuotes.has(quote.id)) {
      reasons.push("Only one imported job may be linked to each source quotation.");
    }
    seenRefs.add(sourceRef);
    if (quote) seenQuotes.add(quote.id);

    return reasons.length
      ? {
          ...row,
          status: "duplicate",
          duplicateReason: reasons.join(" "),
          resolvedClientId: client.id,
          matchedQuote: quote
            ? { id: quote.id, number: quote.number, lineCount: quote.lineCount }
            : undefined,
        }
      : {
          ...row,
          status: "ready",
          resolvedClientId: client.id,
          matchedQuote: quote
            ? { id: quote.id, number: quote.number, lineCount: quote.lineCount }
            : undefined,
        };
  });
}
