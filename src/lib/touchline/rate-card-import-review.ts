import type { ParsedRateRow } from "./import-parser.ts";

type RateCardItemName = Pick<ParsedRateRow, "category" | "name">;

function rateCardItemKey(category: string, name: string): string {
  return `${(category.trim() || "General").slice(0, 80).toLowerCase()}\u0000${name.trim().slice(0, 200).toLowerCase()}`;
}

export function duplicateRateCardImportRows(rows: readonly RateCardItemName[]): number[] {
  const seen = new Set<string>();
  const duplicateRows: number[] = [];

  rows.forEach((row, index) => {
    if (!row.name.trim()) return;
    const key = rateCardItemKey(row.category, row.name);
    if (seen.has(key)) duplicateRows.push(index + 1);
    else seen.add(key);
  });
  return duplicateRows;
}

export function reviewRateCardImport(
  rows: readonly ParsedRateRow[],
  existingItems: readonly RateCardItemName[],
) {
  const existingKeys = new Set(existingItems.map((item) => rateCardItemKey(item.category, item.name)));
  const duplicateRows = new Set(duplicateRateCardImportRows(rows));
  const matchingExistingRows: number[] = [];

  rows.forEach((row, index) => {
    if (!row.name.trim()) return;
    if (duplicateRows.has(index + 1)) return;
    const key = rateCardItemKey(row.category, row.name);
    if (existingKeys.has(key)) matchingExistingRows.push(index + 1);
  });

  return {
    duplicateRows: [...duplicateRows],
    matchingExistingRows,
    newItemCount: Math.max(0, rows.length - duplicateRows.size - matchingExistingRows.length),
  };
}
