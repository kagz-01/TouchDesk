import assert from "node:assert/strict";
import test from "node:test";
import {
  clientDeletionBlockers,
  draftDocumentDeletionBlockers,
  quoteDeletionBlockers,
  quotePromotionBlockers,
} from "./deletion-guards.ts";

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
      shareEvents: 0,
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
    shareEvents: 0,
  });

  assert.ok(blockers.includes("only unissued draft quotations can be deleted"));
  assert.ok(blockers.includes("quotation revision history must be preserved"));
  assert.ok(blockers.includes("1 linked delivery note(s)"));
  assert.ok(blockers.includes("1 linked share link(s)"));
});

test("the latest unissued quote revision can be promoted when unlinked", () => {
  assert.deepEqual(
    quotePromotionBlockers({
      status: "draft",
      revision: 2,
      latestRevision: 2,
      familyStatuses: ["revised", "draft"],
      jobs: 0,
      invoices: 0,
      deliveries: 0,
      jobCards: 0,
      requests: 0,
      allocations: 0,
      files: 0,
      shareLinks: 0,
      shareEvents: 0,
    }),
    [],
  );
});

test("quote promotion blocks issued history and downstream records", () => {
  const blockers = quotePromotionBlockers({
    status: "draft",
    revision: 2,
    latestRevision: 2,
    familyStatuses: ["sent", "draft"],
    jobs: 1,
    invoices: 0,
    deliveries: 0,
    jobCards: 0,
    requests: 0,
    allocations: 0,
    files: 0,
    shareLinks: 0,
    shareEvents: 1,
  });

  assert.ok(blockers.includes("issued or approved quotation history must be preserved"));
  assert.ok(blockers.includes("1 linked production job(s)"));
  assert.ok(blockers.includes("1 linked share event(s)"));
});

test("only clean, unsigned draft documents can be deleted", () => {
  assert.deepEqual(
    draftDocumentDeletionBlockers({
      status: "draft",
      files: 0,
      shareLinks: 0,
    }),
    [],
  );

  const blockers = draftDocumentDeletionBlockers({
    status: "draft",
    signed: true,
    dispatched: true,
    payments: 1,
    files: 0,
    shareLinks: 0,
  });
  assert.ok(blockers.includes("signed documents must be preserved"));
  assert.ok(blockers.includes("dispatched documents must be preserved"));
  assert.ok(blockers.includes("1 linked payment(s)"));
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
