import assert from "node:assert/strict";
import test from "node:test";
import {
  parseClientCsv,
  reviewClientImport,
  validateClientImportPayload,
} from "./client-import.ts";

test("parses quoted CSV values, escaped quotes, and embedded newlines", () => {
  const rows = parseClientCsv(
    '\uFEFFCompany name,Address,Contact name,Email\r\n"Acme, Ltd.","Unit ""A"", West Road","Jane\nDoe",jane@example.com\r\n',
  );

  assert.equal(rows.length, 1);
  assert.equal(rows[0].rowNumber, 2);
  assert.equal(rows[0].values.name, "Acme, Ltd.");
  assert.equal(rows[0].values.physicalAddress, 'Unit "A", West Road');
  assert.equal(rows[0].values.contactName, "Jane\nDoe");
  assert.deepEqual(rows[0].issues, []);
});

test("rejects CSVs without a client-name header or with malformed quoting", () => {
  assert.throws(
    () => parseClientCsv("Town,Email\nNairobi,client@example.com"),
    /Client name or Company name/,
  );
  assert.throws(
    () => parseClientCsv('Company name,Email\n"Acme,client@example.com'),
    /unclosed quoted field/,
  );
});

test("validates imported email and payment terms without coercing bad values", () => {
  const rows = parseClientCsv("Name,Email,Payment terms days\nAcme,not-an-email,30.5\n");

  assert.deepEqual(rows[0].issues, [
    "Email address is invalid.",
    "Payment terms must be a whole number from 0 to 3650 days.",
  ]);
});

test("marks existing and in-file name or KRA PIN matches as duplicates", () => {
  const candidates = parseClientCsv(
    "Name,KRA PIN\nExisting Ltd,P051234567A\nNew Ltd,P052345678B\nNew Ltd,P053456789C\nAnother Ltd,P052345678B\nFresh Ltd,\n",
  );
  const reviewed = reviewClientImport(candidates, [
    { name: "Existing Ltd", kraPin: "" },
    { name: "Other Ltd", kraPin: "P 052 345 678 B" },
  ]);

  assert.deepEqual(
    reviewed.map((row) => row.status),
    ["duplicate", "duplicate", "duplicate", "duplicate", "ready"],
  );
  assert.match(reviewed[0].duplicateReason ?? "", /name already exists/);
  assert.match(reviewed[1].duplicateReason ?? "", /KRA PIN already exists/);
  assert.match(reviewed[2].duplicateReason ?? "", /Duplicate client in this file/);
  assert.match(reviewed[3].duplicateReason ?? "", /Duplicate client in this file/);
});

test("revalidates client import payloads at the server boundary", () => {
  const rows = validateClientImportPayload([
    {
      rowNumber: 8,
      values: {
        name: "Acme",
        tradingName: "",
        kraPin: "",
        clientType: "Corporate",
        physicalAddress: "",
        postalAddress: "",
        town: "Nairobi",
        industry: "",
        notes: "",
        paymentTermsDays: 30,
        contactName: "",
        phone: "",
        email: "invalid",
      },
    },
  ]);

  assert.equal(rows[0].rowNumber, 8);
  assert.deepEqual(rows[0].issues, ["Email address is invalid."]);
  assert.throws(() => validateClientImportPayload([]), /at least one client row/);
});
