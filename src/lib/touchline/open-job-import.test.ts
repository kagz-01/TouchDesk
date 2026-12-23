import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_OPEN_JOBS_PER_IMPORT,
  parseOpenJobCsv,
  reviewOpenJobImport,
  validateOpenJobImportPayload,
} from "./open-job-import.ts";

test("parses bounded open-job migration fields without trusting source stages", () => {
  const rows = parseOpenJobCsv(
    "\uFEFFSource job ref,Source quote ref,Client name,Job title,Source stage,LPO,Deadline,Priority,Assignee,Notes\r\n" +
      'JOB-OLD-14,Q-OLD-22,"Acme Ltd","Retail refresh","In Production",PO-22,2026-12-30,high,Jane,Waiting for final artwork\r\n',
  );

  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].issues, []);
  assert.deepEqual(rows[0].values, {
    sourceJobRef: "JOB-OLD-14",
    sourceQuoteRef: "Q-OLD-22",
    clientName: "Acme Ltd",
    title: "Retail refresh",
    sourceStage: "In Production",
    lpoNumber: "PO-22",
    deadline: "2026-12-30",
    priority: "high",
    assignee: "Jane",
    notes: "Waiting for final artwork",
  });
});

test("rejects malformed deadlines, priorities, and incomplete rows", () => {
  assert.throws(
    () => parseOpenJobCsv("Client name,Job title\nAcme,Shop"),
    /required columns/,
  );
  const rows = parseOpenJobCsv(
    "Source job ref,Source quote ref,Client name,Job title,Source stage,Deadline,Priority\n" +
      "JOB-1,Q-1,Acme,Shop,Production,2026-02-30,critical\n" +
      "JOB-2,Q-2,Acme,Shop,Production,0000-01-01,normal\n",
  );
  assert.match(rows[0].issues.join(" "), /valid date in YYYY-MM-DD format/);
  assert.match(rows[0].issues.join(" "), /Priority must be low, normal, high, or urgent/);
  assert.match(rows[1].issues.join(" "), /valid date in YYYY-MM-DD format/);
});

test("matches exactly one client and linked quotation and blocks occupied or duplicate sources", () => {
  const candidates = parseOpenJobCsv(
    "Source job ref,Source quote ref,Client name,Job title,Source stage\n" +
      "JOB-1,Q-1,Acme,Shop,Production\n" +
      "JOB-2,Q-2,Beta,Boards,Ready\n" +
      "JOB-3,Q-3,Unknown,Print,Open\n" +
      "JOB-4,Q-4,Acme,Duplicate,Open\n",
  );
  const reviewed = reviewOpenJobImport(
    candidates,
    [
      { id: "c1", name: "Acme" },
      { id: "c2", name: "Beta" },
    ],
    [
      { id: "q1", clientId: "c1", clientRef: "Q-1", number: "TBR-Q-1", lineCount: 2, occupied: false },
      { id: "q2", clientId: "c2", clientRef: "Q-2", number: "TSG-Q-2", lineCount: 1, occupied: true },
    ],
    ["JOB-1"],
  );

  assert.deepEqual(
    reviewed.map((row) => row.status),
    ["duplicate", "invalid", "invalid", "invalid"],
  );
  assert.match(reviewed[0].duplicateReason ?? "", /source job reference already exists/i);
  assert.match(reviewed[1].issues.join(" "), /already has linked work/);
  assert.match(reviewed[2].issues.join(" "), /No existing client matches/);
  assert.match(reviewed[3].issues.join(" "), /No source quotation matches/);

  const ambiguousClient = reviewOpenJobImport(
    [candidates[0]],
    [
      { id: "c1", name: "Acme" },
      { id: "c1-copy", name: " ACME " },
    ],
    [{ id: "q1", clientId: "c1", clientRef: "Q-1", number: "TBR-Q-1", lineCount: 2, occupied: false }],
    [],
  );
  assert.match(ambiguousClient[0].issues.join(" "), /More than one existing client matches/);
});

test("revalidates canonical server payloads and enforces the batch limit", () => {
  const rows = validateOpenJobImportPayload([
    {
      rowNumber: 8,
      values: {
        sourceJobRef: "JOB-8",
        sourceQuoteRef: "Q-8",
        clientName: "Acme",
        title: "Sign",
        sourceStage: "Production",
        deadline: "",
        priority: "normal",
        lpoNumber: "",
        assignee: "",
        notes: "",
      },
    },
  ]);
  assert.equal(rows[0].rowNumber, 8);
  assert.deepEqual(rows[0].issues, []);
  assert.throws(() => validateOpenJobImportPayload([]), /at least one job/);
  assert.throws(
    () =>
      validateOpenJobImportPayload(
        Array.from({ length: MAX_OPEN_JOBS_PER_IMPORT + 1 }),
      ),
    /up to 100 open jobs/,
  );
});
