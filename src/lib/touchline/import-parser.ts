/**
 * import-parser.ts — Pure browser-side spreadsheet / CSV parser for Rate Card import.
 * Supports: .csv, .tsv (built-in), .xlsx / .xlsm / .xltx (via native DecompressionStream, zero external deps).
 * 100% client-side — multi-sheet aware, RFQ/tender-sheet aware, unpriced items supported.
 */

export type ParsedRateRow = {
  category: string;
  name: string;
  description: string;
  sizeSpec: string;
  unit: string;
  baseRateCents: number;
  floorCostCents: number;
  pricingType: "piece" | "sqm" | "linear" | "lump" | "apparel";
};

/** Parse any supported file type (.xlsx, .csv, .tsv) into ParsedRateRow[]. */
export async function parseRateFile(file: File): Promise<ParsedRateRow[]> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv") || name.endsWith(".tsv") || name.endsWith(".txt")) {
    const text = await file.text();
    return parseCsvText(text, name.endsWith(".tsv") ? "\t" : ",");
  }
  if (name.endsWith(".xlsx") || name.endsWith(".xlsm") || name.endsWith(".xltx")) {
    return parseXlsxFile(file);
  }
  if (name.endsWith(".docx")) {
    return parseDocxFile(file);
  }
  throw new Error(`Unsupported file format "${file.name}". Please upload a .xlsx, .csv, or .docx document.`);
}

/** Parse Word document (.docx) containing pricing or bill of quantities tables */
export async function parseDocxFile(file: File): Promise<ParsedRateRow[]> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const files = await unzipXlsx(buf);
  const docXml = files["word/document.xml"];
  if (!docXml) {
    throw new Error("Invalid Word file (word/document.xml not found).");
  }
  return parseDocxXml(docXml);
}

/** Extract table rows and cells from word/document.xml */
export function parseDocxXml(xml: string): ParsedRateRow[] {
  const trMatches = xml.match(/<w:tr\b[^>]*>[\s\S]*?<\/w:tr>/g) || [];
  if (trMatches.length < 2) return [];

  const grid: string[][] = [];
  for (const tr of trMatches) {
    const tcMatches = tr.match(/<w:tc\b[^>]*>[\s\S]*?<\/w:tc>/g) || [];
    const rowCells: string[] = [];
    for (const tc of tcMatches) {
      const textMatches = Array.from(tc.matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g), (m) => xmlDecode(m[1]));
      const cellText = textMatches.join(" ").trim();
      rowCells.push(cellText);
    }
    if (rowCells.some((c) => c)) {
      grid.push(rowCells);
    }
  }

  if (grid.length < 2) return [];

  // Find header row (first row with 2+ descriptive column headers)
  let headerIdx = -1;
  for (let i = 0; i < Math.min(grid.length, 15); i++) {
    const cells = grid[i];
    const hasKeyHeader = cells.some((c) =>
      /desc|item|particular|scope|work|product|qty|unit|uom|rate|price|amount/i.test(c.trim())
    );
    if (cells.filter((c) => c.trim()).length >= 2 && hasKeyHeader) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx < 0) return [];

  const headers = grid[headerIdx].map((h) => h.trim().toLowerCase());
  const colMap = detectColumns(headers);

  const rows: ParsedRateRow[] = [];
  let currentCategory = "General";

  for (let i = headerIdx + 1; i < grid.length; i++) {
    const cells = grid[i];
    if (cells.length === 0 || cells.every((c) => !c.trim())) continue;

    const rowText = cells.join(" ").toLowerCase();
    if (/grand total|sub-total|instructions to bidders|note to the vendors|name of the company|delivery period|signature/i.test(rowText)) {
      continue;
    }

    const name = colMap.name >= 0 ? (cells[colMap.name] || "").trim() : (cells[1] || cells[0] || "").trim();
    const rateStr = colMap.rate >= 0 ? cells[colMap.rate] || "" : "";
    const rateCents = parseKesStr(rateStr);

    const hasQtyOrUnit = Boolean(
      (colMap.qty >= 0 && cells[colMap.qty]?.trim()) ||
      (colMap.unit >= 0 && cells[colMap.unit]?.trim())
    );

    // Section header check
    if (!hasQtyOrUnit && rateCents <= 0) {
      const banner = (name || cells[0] || "").trim();
      if (
        banner.length > 2 &&
        !banner.match(/^\d+(\.\d+)?$/) &&
        !/bidders are instructed|samples must be approved|quote should be vat|rates should include/i.test(banner)
      ) {
        currentCategory = banner.replace(/^#\s*/, "").trim();
      }
      continue;
    }

    if (!name || name.length < 2) continue;

    const category = colMap.category >= 0 ? (cells[colMap.category] || "").trim() || currentCategory : currentCategory;
    const description = colMap.description >= 0 ? (cells[colMap.description] || "").trim() : "";
    const rawUnit = colMap.unit >= 0 ? (cells[colMap.unit] || "").trim() : "";
    const unit = normalizeUnit(rawUnit);
    let sizeSpec = colMap.size >= 0 ? (cells[colMap.size] || "").trim() : "";
    if (!sizeSpec) sizeSpec = extractSizeSpec(name);
    const floorCostCents = colMap.cost >= 0 ? parseKesStr(cells[colMap.cost] || "") : 0;

    rows.push({
      category: category || "General",
      name: name.slice(0, 150),
      description: description.slice(0, 500) || name,
      sizeSpec: sizeSpec.slice(0, 80),
      unit,
      baseRateCents: rateCents,
      floorCostCents,
      pricingType: guessPricingType(unit, sizeSpec),
    });
  }

  return rows;
}

/** Parse CSV / TSV text */
export function parseCsvText(text: string, delimiter: string): ParsedRateRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];

  // Find header row (first row with 2+ descriptive column headers)
  let headerIdx = 0;
  for (let i = 0; i < Math.min(lines.length, 15); i++) {
    const cells = splitCsvLine(lines[i], delimiter);
    const hasKeyHeader = cells.some((c) =>
      /desc|item|particular|scope|work|product|qty|unit|uom|rate|price|amount/i.test(c.trim())
    );
    if (cells.filter((c) => c.trim()).length >= 2 && hasKeyHeader) {
      headerIdx = i;
      break;
    }
  }

  const headers = splitCsvLine(lines[headerIdx], delimiter).map((h) => h.trim().toLowerCase());
  const colMap = detectColumns(headers);

  const rows: ParsedRateRow[] = [];
  let currentCategory = "General";

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i], delimiter);
    if (cells.length === 0 || cells.every((c) => !c.trim())) continue;

    const rowText = cells.join(" ").toLowerCase();
    if (/grand total|sub-total|instructions to bidders|note to the vendors|name of the company|delivery period|signature/i.test(rowText)) {
      continue;
    }

    const name = colMap.name >= 0 ? (cells[colMap.name] || "").trim() : (cells[1] || cells[0] || "").trim();
    const rateStr = colMap.rate >= 0 ? cells[colMap.rate] || "" : "";
    const rateCents = parseKesStr(rateStr);

    const hasQtyOrUnit = Boolean(
      (colMap.qty >= 0 && cells[colMap.qty]?.trim()) ||
      (colMap.unit >= 0 && cells[colMap.unit]?.trim())
    );

    // Section header check
    if (!hasQtyOrUnit && rateCents <= 0) {
      const banner = (name || cells[0] || "").trim();
      if (
        banner.length > 2 &&
        !banner.match(/^\d+(\.\d+)?$/) &&
        !/bidders are instructed|samples must be approved|quote should be vat|rates should include/i.test(banner)
      ) {
        currentCategory = banner.replace(/^#\s*/, "").trim();
      }
      continue;
    }

    if (!name || name.length < 2) continue;

    const category = colMap.category >= 0 ? (cells[colMap.category] || "").trim() || currentCategory : currentCategory;
    const description = colMap.description >= 0 ? (cells[colMap.description] || "").trim() : "";
    const rawUnit = colMap.unit >= 0 ? (cells[colMap.unit] || "").trim() : "";
    const unit = normalizeUnit(rawUnit);
    let sizeSpec = colMap.size >= 0 ? (cells[colMap.size] || "").trim() : "";
    if (!sizeSpec) sizeSpec = extractSizeSpec(name);
    const floorCostCents = colMap.cost >= 0 ? parseKesStr(cells[colMap.cost] || "") : 0;

    rows.push({
      category: category || "General",
      name: name.slice(0, 150),
      description: description.slice(0, 500) || name,
      sizeSpec: sizeSpec.slice(0, 80),
      unit,
      baseRateCents: rateCents,
      floorCostCents,
      pricingType: guessPricingType(unit, sizeSpec),
    });
  }

  return rows;
}

/** Unzip XLSX using native browser DecompressionStream (zero external dependencies) */
export async function unzipXlsx(buf: Uint8Array): Promise<Record<string, string>> {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);

  // Find End of Central Directory Record (signature 0x06054b50)
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= 0; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1) throw new Error("Invalid Excel file (ZIP directory not found).");

  const cdOffset = view.getUint32(eocd + 16, true);
  const cdTotal = view.getUint16(eocd + 10, true);

  let p = cdOffset;
  const files: Record<string, string> = {};

  for (let i = 0; i < cdTotal; i++) {
    const sig = view.getUint32(p, true);
    if (sig !== 0x02014b50) break;
    const compMethod = view.getUint16(p + 10, true);
    const compSize = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const localHeaderOffset = view.getUint32(p + 42, true);
    const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nameLen));

    // Only decompress relevant XML files to keep memory fast
    if (name.endsWith(".xml") || name.endsWith(".rels")) {
      const localNameLen = view.getUint16(localHeaderOffset + 26, true);
      const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const compData = buf.subarray(dataStart, dataStart + compSize);

      if (compMethod === 8 && compSize > 0) {
        const ds = new DecompressionStream("deflate-raw");
        const writer = ds.writable.getWriter();
        writer.write(compData as unknown as BufferSource);
        writer.close();
        const reader = ds.readable.getReader();
        const chunks: Uint8Array[] = [];
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) chunks.push(value);
        }
        const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
        const res = new Uint8Array(totalLen);
        let pos = 0;
        for (const c of chunks) {
          res.set(c, pos);
          pos += c.length;
        }
        files[name] = new TextDecoder().decode(res);
      } else if (compMethod === 0) {
        files[name] = new TextDecoder().decode(compData);
      }
    }

    p += 46 + nameLen + extraLen + commentLen;
  }

  return files;
}

/** Parse multi-sheet xlsx file and return the best item dataset */
export async function parseXlsxFile(file: File): Promise<ParsedRateRow[]> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const files = await unzipXlsx(buf);

  // Read shared strings
  const sharedStrings: string[] = [];
  const ssXml = files["xl/sharedStrings.xml"] || "";
  if (ssXml) {
    const siMatches = ssXml.match(/<si>[\s\S]*?<\/si>/g) || [];
    for (const si of siMatches) {
      const textParts = [...si.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(([, t]) => xmlDecode(t));
      sharedStrings.push(textParts.join(""));
    }
  }

  // Find all worksheet XMLs
  const sheetFiles = Object.keys(files).filter(
    (k) => k.startsWith("xl/worksheets/sheet") && k.endsWith(".xml")
  );
  if (sheetFiles.length === 0) throw new Error("No worksheets found in Excel workbook.");

  // Parse each worksheet and pick the sheet with the most items (skipping empty cover pages)
  let bestRows: ParsedRateRow[] = [];
  for (const sheetPath of sheetFiles) {
    const sheetXml = files[sheetPath];
    if (!sheetXml) continue;
    const rows = parseSheetXml(sheetXml, sharedStrings);
    if (rows.length > bestRows.length) {
      bestRows = rows;
    }
  }

  return bestRows;
}

/** Parse an individual sheet XML */
export function parseSheetXml(sheetXml: string, sharedStrings: string[]): ParsedRateRow[] {
  // Parse rows
  const rowMatches = sheetXml.match(/<row[^>]*>[\s\S]*?<\/row>/g) || [];
  const grid: Array<Record<string, string>> = [];

  for (const rowXml of rowMatches) {
    const rowIdx = parseInt((rowXml.match(/r="(\d+)"/) || [])[1] || "0") - 1;
    const cells: Record<string, string> = {};
    const cellMatches = rowXml.match(/<c[^>]*>[\s\S]*?<\/c>/g) || [];
    for (const cellXml of cellMatches) {
      const ref = (cellXml.match(/r="([A-Z]+)\d+"/) || [])[1] || "";
      const type = (cellXml.match(/t="([^"]+)"/) || [])[1] || "";
      const valMatch = cellXml.match(/<v>([\s\S]*?)<\/v>/);
      let val = valMatch ? xmlDecode(valMatch[1]) : "";
      if (type === "s" && val) {
        val = sharedStrings[parseInt(val)] || val;
      }
      cells[ref] = val;
    }
    grid[rowIdx] = cells;
  }

  // Find header row (first row with 2+ descriptive column headers)
  let headerRow = -1;
  const colLetters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  for (let r = 0; r < Math.min(grid.length, 30); r++) {
    const row = grid[r] || {};
    const vals = colLetters.map((l) => row[l] || "").filter((v) => v.trim() && isNaN(Number(v)));
    const hasKeyHeader = vals.some((v) =>
      /desc|item|particular|scope|work|product|qty|unit|uom|rate|price|amount/i.test(v)
    );
    if (vals.length >= 2 && hasKeyHeader) {
      headerRow = r;
      break;
    }
  }

  if (headerRow < 0) return [];

  const hRow = grid[headerRow] || {};
  const headers: Record<string, string> = {};
  for (const l of colLetters) {
    if (hRow[l]) headers[l] = (hRow[l] || "").toLowerCase().trim();
  }

  const colMap = detectColumnsFromLetterMap(headers);
  const rows: ParsedRateRow[] = [];
  let currentCategory = "General";

  for (let r = headerRow + 1; r < grid.length; r++) {
    const row = grid[r] || {};
    if (Object.keys(row).length === 0) continue;

    const rowText = Object.values(row).join(" ").toLowerCase();
    if (/grand total|sub-total|instructions to bidders|note to the vendors|name of the company|delivery period|signature/i.test(rowText)) {
      continue;
    }

    const colA = (row["A"] || "").trim();
    const colB = (row["B"] || "").trim();
    const colC = (row["C"] || "").trim();
    const colD = (row["D"] || "").trim();
    const colE = (row["E"] || "").trim();

    const hasQtyOrUnit = Boolean(
      (colMap.qty && row[colMap.qty] && row[colMap.qty].trim()) ||
      (colMap.unit && row[colMap.unit] && row[colMap.unit].trim()) ||
      (colC && !isNaN(Number(colC))) ||
      colE ||
      colD
    );

    const rateStr = colMap.rate ? row[colMap.rate] || "" : "";
    const rateCents = parseKesStr(rateStr);

    // Section header check
    if (!hasQtyOrUnit && rateCents <= 0) {
      const banner = (colB || colA || Object.values(row).find((v) => v.trim()) || "").trim();
      if (
        banner.length > 2 &&
        !banner.match(/^\d+(\.\d+)?$/) &&
        !/bidders are instructed|samples must be approved|quote should be vat|rates should include/i.test(banner)
      ) {
        currentCategory = banner.replace(/^#\s*/, "").trim();
      }
      continue;
    }

    // Resolve Item Name & Description
    let itemName = "";
    let itemDesc = "";
    if (colB && colB.length > 5) {
      itemName = colB;
      itemDesc = colA && colA.length > 20 ? colA : "";
    } else if (colA && colA.length > 5) {
      itemName = colA;
    } else {
      itemName = (colMap.name && row[colMap.name] ? row[colMap.name] : "").trim();
    }

    if (!itemName || itemName.length < 3) continue;

    // Detect unit
    const rawUnit = (colMap.unit && row[colMap.unit] ? row[colMap.unit] : colE || colD || "").trim();
    const unit = normalizeUnit(rawUnit);

    // Extract size specification
    let sizeSpec = colMap.size && row[colMap.size] ? row[colMap.size].trim() : "";
    if (!sizeSpec) {
      sizeSpec = extractSizeSpec(itemName);
    }

    const floorCostCents = colMap.cost && row[colMap.cost] ? parseKesStr(row[colMap.cost]) : 0;
    const category = colMap.category && row[colMap.category] ? row[colMap.category].trim() || currentCategory : currentCategory;

    rows.push({
      category: category || "General",
      name: itemName.replace(/\s+/g, " ").trim().slice(0, 150),
      description: (itemDesc || itemName).trim().slice(0, 500),
      sizeSpec: sizeSpec.slice(0, 80),
      unit,
      baseRateCents: rateCents,
      floorCostCents,
      pricingType: guessPricingType(unit, sizeSpec),
    });
  }

  return rows;
}

// ── Column Detection Helpers ──────────────────────────────────────────────────

function detectColumns(headers: string[]): Record<string, number> {
  const find = (...terms: string[]) => {
    for (const t of terms) {
      const i = headers.findIndex((h) => h.includes(t));
      if (i >= 0) return i;
    }
    return -1;
  };
  return {
    num: find("#", "no", "s/n", "item_no"),
    name: find("description", "item", "name", "product", "particular", "scope", "work"),
    qty: find("qty", "quantity", "re-qty"),
    description: find("detail", "spec", "scope"),
    size: find("size", "dimension"),
    unit: find("uom", "unit", "measure"),
    rate: find("rate", "selling", "price", "amount", "cost"),
    cost: find("cost", "production", "floor", "cogs"),
    category: find("category", "section", "group", "type"),
  };
}

function detectColumnsFromLetterMap(headers: Record<string, string>): Record<string, string> {
  const find = (...terms: string[]): string => {
    for (const [letter, header] of Object.entries(headers)) {
      for (const t of terms) {
        if (header.includes(t)) return letter;
      }
    }
    return "";
  };
  return {
    num: find("#", "no", "s/n", "item_no"),
    name: find("description", "item", "name", "product", "particular", "scope", "work"),
    qty: find("qty", "quantity", "re-qty"),
    description: find("detail", "spec", "scope"),
    size: find("size", "dimension"),
    unit: find("uom", "unit", "measure"),
    rate: find("rate", "selling", "price", "amount", "cost"),
    cost: find("cost", "production", "floor", "cogs"),
    category: find("category", "section", "group", "type"),
  };
}

export function parseKesStr(val: string): number {
  if (!val) return 0;
  const cleaned = String(val).replace(/[,\s]/g, "").replace(/KES|Ksh|kshs?/gi, "").trim();
  const num = parseFloat(cleaned);
  if (isNaN(num) || num <= 0) return 0;
  return Math.round(num * 100);
}

export function extractSizeSpec(text: string): string {
  if (!text) return "";
  const m = text.match(
    /(?:measuring|size:?)\s*([0-9\s,xX*×\u00d7.-]+(?:mm|cm|m|meters|metres|in|ft)?(?:\s*[xX*×\u00d7]\s*[0-9\s,.-]+(?:mm|cm|m|meters|metres|in|ft)?)?)/i
  );
  if (m && m[1].trim().length > 1) {
    return m[1].trim();
  }
  const dim = text.match(/\b\d+(?:,\d+)?\s*(?:mm|cm|m)?\s*[xX*×\u00d7]\s*\d+(?:,\d+)?\s*(?:mm|cm|m)\b/i);
  if (dim) return dim[0].trim();
  return "";
}

export function normalizeUnit(u: string): string {
  const lower = (u || "").toLowerCase().trim();
  if (lower.includes("sq") || lower === "m²" || lower === "m2" || lower === "sqm" || lower === "sm" || lower.includes("square")) return "sqm";
  if (lower.includes("metre") || lower.includes("meter") || lower === "lm" || lower === "per m" || lower === "linear m") return "metre";
  if (lower === "each" || lower === "pc" || lower === "pcs" || lower === "unit" || lower === "no" || lower === "nos" || lower === "item" || lower === "nr") return "each";
  if (lower === "set" || lower === "sets") return "set";
  if (lower === "lot" || lower === "lots") return "lot";
  if (lower === "sum" || lower === "lump" || lower === "lumpsum" || lower === "item sum") return "sum";
  return u || "each";
}

export function guessPricingType(unit: string, sizeSpec: string): ParsedRateRow["pricingType"] {
  const u = (unit || "").toLowerCase();
  const s = (sizeSpec || "").toLowerCase();
  if (u === "sqm" || u === "m²" || u === "sm" || s.includes("per sq") || s.includes("sqm") || s.includes("square")) return "sqm";
  if (u === "metre" || u === "lm" || u === "linear" || s.includes("per lm") || s.includes("per metre")) return "linear";
  if (u === "lot" || u === "lump" || u === "sum") return "lump";
  return "piece";
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cur = "";
  let inQuote = false;
  for (const ch of line) {
    if (ch === '"') {
      inQuote = !inQuote;
      continue;
    }
    if (ch === delimiter && !inQuote) {
      cells.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

function xmlDecode(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#10;/g, "\n");
}
