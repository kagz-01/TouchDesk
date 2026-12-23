export function parseCsvRecords(text: string): string[][] {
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
