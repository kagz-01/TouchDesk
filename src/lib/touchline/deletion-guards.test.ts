import assert from "node:assert/strict";
import test from "node:test";
import { clientDeletionBlockers, quoteDeletionBlockers } from "./deletion-guards.ts";

test("an isolated unissued draft can be deleted", () => {
  assert.deepEqual(
    quoteDeletionBlockers({
      status: "draft",
      revisionFamilyCount: 1,
      jobs: 0,
      invoices: 0,
      deliveries: 0,
      jobCards: 0,
      requests: 0,
      files: 0,
      shareLinks: 0,
    }),
    [],
  );
});

test("issued quotations and quotation history cannot be hard-deleted", () => {
  const blockers = quoteDeletionBlockers({
    status: "sent",
    revisionFamilyCount: 2,
    jobs: 0,
    invoices: 0,
    deliveries: 1,
    jobCards: 0,
    requests: 0,
    files: 0,
    shareLinks: 1,
  });

  assert.ok(blockers.includes("only unissued draft quotations can be deleted"));
  assert.ok(blockers.includes("quotation revision history must be preserved"));
  assert.ok(blockers.includes("1 linked delivery note(s)"));
  assert.ok(blockers.includes("1 linked share link(s)"));
});

test("client deletion blocks financial, operational, and pricing references", () => {
  const blockers = clientDeletionBlockers({
    quotations: 0,
    invoices: 0,
    jobs: 0,
    deliveries: 0,
    jobCards: 0,
    payments: 1,
    receipts: 0,
    creditNotes: 0,
    files: 0,
    rateCards: 1,
    shareLinks: 1,
  });

  assert.deepEqual(blockers, ["1 linked payment(s)", "1 linked rate card(s)", "1 linked share link record(s)"]);
});
