import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_OPEN_QUOTES_PER_IMPORT,
  parseOpenQuoteCsv,
  reviewOpenQuoteImport,
  validateOpenQuoteImportPayload,
} from "./open-quote-import.ts";

const labels = {
  divisionBrandingLabel: "Creative",
  divisionSignageLabel: "Outdoor Signs",
};

test("groups source quote lines and parses company divisions, quantities, and prices", () => {
  const rows = parseOpenQuoteCsv(
    "\uFEFFSource quote ref,Client name,Division,Project title,Source status,Line description,Quantity,Unit,Unit price,VAT mode,VAT category,Setup fee,Source total\r\n" +
      'OLD-Q-21,"Acme Ltd","Creative","Retail refresh","Sent","Window graphics",2.5,sqm,120.50,exclusive,standard,25,406.25\r\n' +
      'OLD-Q-21,"Acme Ltd","Creative","Retail refresh","Sent","Installation",1,job,80,exclusive,zero,,406.25\r\n',
    labels,
  );

  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].issues, []);
  assert.deepEqual(rows[0].rowNumbers, [2, 3]);
  assert.deepEqual(rows[0].values, {
    sourceReference: "OLD-Q-21",
    clientName: "Acme Ltd",
    division: "branding",
    projectTitle: "Retail refresh",
    sourceStatus: "Sent",
    vatMode: "exclusive",
    sourceTotalCents: 40625,
    lines: [
      {
        description: "Window graphics",
        qtyMilli: 2500,
        unit: "sqm",
        unitPriceCents: 12050,
        vatCategory: "standard",
        setupFeeCents: 2500,
      },
      {
        description: "Installation",
        qtyMilli: 1000,
        unit: "job",
        unitPriceCents: 8000,
        vatCategory: "zero",
        setupFeeCents: 0,
      },
    ],
  });
});

test("flags inconsistent quote groups and rejects malformed required headers", () => {
  assert.throws(
    () => parseOpenQuoteCsv("Client name,Description,Quantity\nAcme,Panel,1"),
    /required columns/,
  );

  const rows = parseOpenQuoteCsv(
    "Source quote ref,Client name,Division,Project title,Source status,Line description,Quantity,Unit,Unit price,Source total\n" +
      "Q-1,Acme,Creative,Project,Sent,Panel,1,each,100,100\n" +
      "Q-1,Acme,Outdoor Signs,Project,Approved,Install,0,job,-5,101\n",
    labels,
  );
  assert.equal(rows.length, 1);
  assert.match(rows[0].issues.join(" "), /disagree on division/);
  assert.match(rows[0].issues.join(" "), /disagree on sourceStatus/);
  assert.match(rows[0].issues.join(" "), /disagree on source total/);
  assert.match(rows[0].issues.join(" "), /Quantity must be greater than zero/);
  assert.match(rows[0].issues.join(" "), /Unit price must be a non-negative amount/);
});

test("enforces the quotation-line cap before accepting a CSV batch", () => {
  const rows = Array.from({ length: 501 }, (_, index) =>
    `Q-1,Acme,Creative,Project,Sent,Line ${index + 1},1,each,100`,
  );
  assert.throws(
    () =>
      parseOpenQuoteCsv(
        `Source quote ref,Client name,Division,Project title,Source status,Line description,Quantity,Unit,Unit price\n${rows.join("\n")}`,
        labels,
      ),
    /up to 500 quotation lines/,
  );
});

test("reviews existing-client matches and skips duplicate source references", () => {
  const candidates = parseOpenQuoteCsv(
    "Source quote ref,Client name,Division,Project title,Source status,Line description,Quantity,Unit,Unit price\n" +
      "Q-1,Acme,Creative,Project one,Sent,Panel,1,each,100\n" +
      "Q-2,Beta,Outdoor Signs,Project two,Approved,Sign,2,each,200\n" +
      "Q-3,Unknown,Creative,Project three,Sent,Print,1,each,50\n",
    labels,
  );
  const reviewed = reviewOpenQuoteImport(
    candidates,
    [
      { id: "client-1", name: "Acme" },
      { id: "client-2", name: "Beta" },
    ],
    [{ clientId: "client-1", clientRef: "Q-1" }],
  );

  assert.deepEqual(
    reviewed.map((row) => row.status),
    ["duplicate", "ready", "invalid"],
  );
  assert.equal(reviewed[1].resolvedClientId, "client-2");
  assert.match(reviewed[2].issues.join(" "), /No existing client matches/);

  const inFileDuplicates = reviewOpenQuoteImport(
    [candidates[1], { ...candidates[1], rowNumber: 8, rowNumbers: [8] }],
    [{ id: "client-2", name: "Beta" }],
    [],
  );
  assert.deepEqual(
    inFileDuplicates.map((row) => row.status),
    ["ready", "duplicate"],
  );

  const ambiguousClient = reviewOpenQuoteImport(
    [candidates[0]],
    [
      { id: "client-1", name: "Acme" },
      { id: "client-duplicate", name: " ACME " },
    ],
    [],
  );
  assert.equal(ambiguousClient[0].status, "invalid");
  assert.match(ambiguousClient[0].issues.join(" "), /More than one existing client/);
});

test("revalidates canonical import payloads and enforces the quote batch cap", () => {
  const rows = validateOpenQuoteImportPayload(
    [
      {
        rowNumber: 5,
        rowNumbers: [5],
        values: {
          sourceReference: "Q-5",
          clientName: "Acme",
          division: "signage",
          projectTitle: "Boards",
          sourceStatus: "Approved",
          vatMode: "exclusive",
          lines: [
            {
              description: "Board",
              qtyMilli: 1000,
              unit: "each",
              unitPriceCents: 1000.5,
              vatCategory: "standard",
              setupFeeCents: 0,
            },
          ],
        },
      },
    ],
    labels,
  );

  assert.equal(rows[0].rowNumber, 5);
  assert.match(rows[0].issues.join(" "), /whole number of cents/);
  assert.throws(() => validateOpenQuoteImportPayload([]), /at least one quotation group/);
  assert.throws(
    () => validateOpenQuoteImportPayload(Array.from({ length: MAX_OPEN_QUOTES_PER_IMPORT + 1 })),
    /up to 100 quotations/,
  );
});
