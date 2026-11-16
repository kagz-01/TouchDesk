/**
 * import-parser.ts — Pure browser-side spreadsheet / CSV parser for Rate Card import.
 * Supports: .csv, .tsv (built-in), .xlsx / .xls (via native DecompressionStream, zero external deps).
 * 100% client-side — no server round-trip required for parsing.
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
  throw new Error(`Unsupported file format "${file.name}". Please upload a .xlsx or .csv spreadsheet.`);
}

/** Parse CSV / TSV text */
function parseCsvText(text: string, delimiter: string): ParsedRateRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];

  // Find header row (first row with 3+ non-empty cells)
  let headerIdx = 0;
  for (let i = 0; i < Math.min(lines.length, 10); i++) {
    const cells = splitCsvLine(lines[i], delimiter);
    if (cells.filter((c) => c.trim()).length >= 3) {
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
    const name = colMap.name >= 0 ? (cells[colMap.name] || "").trim() : "";
    if (!name) continue;

    const rateStr = colMap.rate >= 0 ? cells[colMap.rate] || "" : "";
    const rateCents = parseKesStr(rateStr);

    if (rateCents <= 0) {
      // Treat text row with no rate as category header
      if (name.length > 2 && !name.match(/^\d+$/)) {
        currentCategory = name;
      }
      continue;
    }

    const category = colMap.category >= 0 ? (cells[colMap.category] || "").trim() || currentCategory : currentCategory;
    const description = colMap.description >= 0 ? (cells[colMap.description] || "").trim() : "";
    const sizeSpec = colMap.size >= 0 ? (cells[colMap.size] || "").trim() : "";
    const unit = normalizeUnit(colMap.unit >= 0 ? (cells[colMap.unit] || "").trim() : "");
    const floorCostCents = colMap.cost >= 0 ? parseKesStr(cells[colMap.cost] || "") : 0;

    rows.push({
      category: category || "General",
      name: name.slice(0, 150),
      description: description.slice(0, 400),
      sizeSpec: sizeSpec.slice(0, 80),
      unit,
      baseRateCents: rateCents,
      floorCostCents,
      pricingType: guessPricingType(unit, sizeSpec),
    });
  }

  return rows;
}

/** Unzip XLSX using native browser DecompressionStream (zero dependencies) */
async function unzipXlsx(buf: Uint8Array): Promise<Record<string, string>> {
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

/** Parse xlsx file */
async function parseXlsxFile(file: File): Promise<ParsedRateRow[]> {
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

  // Find primary worksheet XML
  const sheetFile =
    Object.keys(files).find((k) => k.startsWith("xl/worksheets/sheet") && k.endsWith(".xml")) ||
    "xl/worksheets/sheet1.xml";
  const sheetXml = files[sheetFile];
  if (!sheetXml) throw new Error("No worksheet found in Excel workbook.");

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

  // Find header row (first row with 3+ non-empty string values)
  let headerRow = -1;
  const colLetters = "ABCDEFGHIJKLMNOP".split("");
  for (let r = 0; r < Math.min(grid.length, 15); r++) {
    const row = grid[r] || {};
    const vals = colLetters.map((l) => row[l] || "").filter((v) => v.trim() && isNaN(Number(v)));
    if (vals.length >= 3) {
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
    let name = (row[colMap.name] || "").trim();
    const rateStr = row[colMap.rate] || "";
    const rateCents = parseKesStr(rateStr);

    // If rate is empty or 0, check if this row is a category / section header banner
    if (rateCents <= 0) {
      const bannerText = (name || row["A"] || row["B"] || Object.values(row).find((v) => v.trim()) || "").trim();
      if (bannerText.length > 2 && !bannerText.match(/^\d+(\.\d+)?$/) && !bannerText.startsWith("PROPOSED")) {
        currentCategory = bannerText.replace(/^#\s*/, "").trim();
      }
      continue;
    }

    if (!name) {
      name = (row["A"] || row["C"] || "").trim();
    }
    if (!name) continue;

    const category = colMap.category ? (row[colMap.category] || "").trim() || currentCategory : currentCategory;
    const description = (row[colMap.description] || "").trim();
    const sizeSpec = colMap.size ? (row[colMap.size] || "").trim() : "";
    const unit = normalizeUnit(colMap.unit ? (row[colMap.unit] || "").trim() : "");
    const floorCostCents = colMap.cost ? parseKesStr(row[colMap.cost] || "") : 0;

    rows.push({
      category: category || "General",
      name: name.slice(0, 150),
      description: description.slice(0, 400),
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
    name: find("description", "item", "name", "product", "particular"),
    description: find("detail", "spec", "scope"),
    size: find("size", "dimension"),
    unit: find("uom", "unit", "measure"),
    rate: find("rate", "selling", "price", "amount", "competitive"),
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
    num: find("#", "no", "s/n"),
    name: find("description", "item", "name", "product", "particular"),
    description: find("detail", "spec", "scope"),
    size: find("size", "dimension"),
    unit: find("uom", "unit", "measure"),
    rate: find("rate", "selling", "price", "amount", "competitive"),
    cost: find("cost", "production", "floor", "cogs"),
    category: find("category", "section", "group", "type"),
  };
}

export function parseKesStr(val: string): number {
  if (!val) return 0;
  const cleaned = String(val).replace(/[,\s]/g, "").replace(/KES|Ksh|kshs?/gi, "").trim();
  const num = parseFloat(cleaned);
  if (isNaN(num) || num <= 0) return 0;
  // If the number is already cents (e.g. 1,350,000 for KES 13,500), keep it; otherwise multiply by 100
  // Rates in Excel like 13500.0 → 1350000 cents
  return Math.round(num * 100);
}

export function normalizeUnit(u: string): string {
  const lower = u.toLowerCase().trim();
  if (lower.includes("sq") || lower === "m²" || lower === "sqm" || lower.includes("square")) return "sqm";
  if (lower.includes("metre") || lower.includes("meter") || lower === "lm" || lower === "per m") return "metre";
  if (lower === "each" || lower === "pc" || lower === "pcs" || lower === "unit" || lower === "no" || lower === "nos") return "each";
  if (lower === "set") return "set";
  if (lower === "lot") return "lot";
  if (lower === "sum") return "sum";
  return u || "each";
}

export function guessPricingType(unit: string, sizeSpec: string): ParsedRateRow["pricingType"] {
  const u = unit.toLowerCase();
  const s = sizeSpec.toLowerCase();
  if (u === "sqm" || u === "m²" || s.includes("per sq") || s.includes("sqm") || s.includes("square")) return "sqm";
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
    .replace(/&#39;/g, "'");
}
