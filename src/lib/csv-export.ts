const FORMULA_PREFIX = /^[=+\-@]/;
const NEGATIVE_NUMBER = /^-\d+(?:\.\d+)?$/;

export type CsvValue = string | number | null | undefined;

export function escapeCsvCell(value: CsvValue): string {
  let text = String(value ?? "");
  if (
    typeof value !== "number" &&
    FORMULA_PREFIX.test(text.trimStart()) &&
    !NEGATIVE_NUMBER.test(text)
  ) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

export function serializeCsv(
  headers: readonly CsvValue[],
  rows: readonly (readonly CsvValue[])[],
): string {
  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\r\n");
}
