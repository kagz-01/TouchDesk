import assert from "node:assert/strict";
import test from "node:test";
import { escapeCsvCell, serializeCsv } from "./csv-export.ts";

test("CSV cells quote commas, quotes, and line breaks", () => {
  assert.equal(escapeCsvCell('Client, "A"\nSecond line'), '"Client, ""A""\nSecond line"');
});

test("CSV cells neutralize spreadsheet formulas, including after whitespace", () => {
  assert.equal(escapeCsvCell("=1+1"), "\"'=1+1\"");
  assert.equal(escapeCsvCell("  +SUM(A1:A2)"), "\"'  +SUM(A1:A2)\"");
  assert.equal(escapeCsvCell("\t@SUM(A1)"), "\"'\t@SUM(A1)\"");
  assert.equal(escapeCsvCell("-1+1"), "\"'-1+1\"");
});

test("CSV cells preserve numeric values and negative numeric text", () => {
  assert.equal(escapeCsvCell(-12.5), '"-12.5"');
  assert.equal(escapeCsvCell("-12.50"), '"-12.50"');
  assert.equal(escapeCsvCell("Touchline"), '"Touchline"');
});

test("CSV serializer writes a header and escaped rows", () => {
  assert.equal(
    serializeCsv(["Client", "Amount"], [["=Client", 12.5]]),
    '"Client","Amount"\r\n"\'=Client","12.5"',
  );
});
