import assert from "node:assert/strict";
import test from "node:test";
import {
  assertCanApproveQuotation,
  assertCanCreateFieldLead,
  assertQuotationApprover,
  assertQuotationStatusMutable,
  assertRequestConvertible,
  assertQuoteSplitAllocation,
  remainingJobLineQuantity,
  canSetQuotationStatus,
  canTransitionQuotationStatus,
} from "./field-sales.ts";
import { presetPermissions } from "./dynamic-roles.ts";

test("field leads are limited to sales and office approval roles", () => {
  assert.doesNotThrow(() => assertCanCreateFieldLead("sales"));
  assert.doesNotThrow(() => assertCanCreateFieldLead("admin"));
  assert.throws(() => assertCanCreateFieldLead("operations"), /cannot record a field lead/);
  assert.throws(() => assertCanCreateFieldLead("finance"), /cannot record a field lead/);
});

test("custom roles need write and request access to record field leads", () => {
  const permissions = presetPermissions("viewer");
  permissions.viewRequests = true;
  assert.throws(() => assertCanCreateFieldLead(permissions), /cannot record a field lead/);

  permissions.write = true;
  assert.doesNotThrow(() => assertCanCreateFieldLead(permissions));

  permissions.viewRequests = false;
  assert.throws(() => assertCanCreateFieldLead(permissions), /cannot record a field lead/);
});

test("only boss or admin can approve quotations", () => {
  assert.doesNotThrow(() => assertCanApproveQuotation("boss"));
  assert.doesNotThrow(() => assertCanApproveQuotation("admin"));
  assert.throws(() => assertCanApproveQuotation("sales"), /Only a boss or admin/);
});

test("quotation status choices match server approval and sales rules", () => {
  assert.equal(canSetQuotationStatus("boss", "approved"), true);
  assert.equal(canSetQuotationStatus("admin", "rejected"), true);
  assert.equal(canSetQuotationStatus("sales", "sent"), true);
  assert.equal(canSetQuotationStatus("sales", "viewed"), false);
  assert.equal(canSetQuotationStatus("operations-lead", "viewed"), true);
  assert.equal(canSetQuotationStatus("operations-lead", "approved"), false);
  assert.equal(canSetQuotationStatus("boss", "accepted"), false);
});

test("approved and accepted quotations cannot be downgraded to reopen edits", () => {
  assert.equal(canTransitionQuotationStatus("boss", "approved", "approved"), true);
  assert.equal(canTransitionQuotationStatus("boss", "approved", "draft"), false);
  assert.equal(canTransitionQuotationStatus("admin", "approved", "sent"), false);
  assert.equal(canTransitionQuotationStatus("boss", "accepted", "draft"), false);
  assert.equal(canTransitionQuotationStatus("boss", "draft", "sent"), true);
  assert.equal(canTransitionQuotationStatus("sales", "draft", "approved"), false);
  assert.throws(() => assertQuotationStatusMutable("approved"), /Create a revision/);
});

test("admin approval can be capped while boss approval remains unrestricted", () => {
  assert.doesNotThrow(() => assertQuotationApprover("admin", 50000, 100000));
  assert.doesNotThrow(() => assertQuotationApprover("admin", 100000, 100000));
  assert.doesNotThrow(() => assertQuotationApprover("admin", 150000, 0));
  assert.throws(() => assertQuotationApprover("admin", 150000, 100000), /exceeds the admin approval limit/);
  assert.doesNotThrow(() => assertQuotationApprover("boss", 150000, 100000));
});

test("accepted quotations cannot be reclassified outside a revision", () => {
  assert.doesNotThrow(() => assertQuotationStatusMutable("sent"));
  assert.throws(() => assertQuotationStatusMutable("accepted"), /Create a revision/);
});

test("converted requests cannot create duplicate quotations", () => {
  assert.doesNotThrow(() => assertRequestConvertible(""));
  assert.doesNotThrow(() => assertRequestConvertible(null));
  assert.throws(
    () => assertRequestConvertible("quote-123"),
    /already linked to a quotation/,
  );
});

test("quote split deliveries cannot exceed remaining line quantities", () => {
  const lines = [{ id: "line-1", description: "Fabrication", qtyMilli: 10_000 }];

  assert.doesNotThrow(() =>
    assertQuoteSplitAllocation(lines, { "line-1": 4_000 }, [
      { sourceLineId: "line-1", qtyMilli: 6_000 },
    ]),
  );
  assert.throws(
    () =>
      assertQuoteSplitAllocation(lines, { "line-1": 4_000 }, [
        { sourceLineId: "line-1", qtyMilli: 6_001 },
      ]),
    /remaining quantity/,
  );
  assert.throws(
    () => assertQuoteSplitAllocation(lines, {}, [
      { sourceLineId: "unknown", qtyMilli: 1_000 },
    ]),
    /not billable/,
  );
});

test("job remaining quantities respect split allocations and prior deliveries", () => {
  assert.deepEqual(remainingJobLineQuantity(10_000, 6_000, 2_500), {
    orderedMilli: 6_000,
    qtyMilli: 3_500,
  });
  assert.deepEqual(remainingJobLineQuantity(10_000, 4_000, 5_000), {
    orderedMilli: 4_000,
    qtyMilli: 0,
  });
  assert.deepEqual(remainingJobLineQuantity(10_000, undefined, 2_500), {
    orderedMilli: 10_000,
    qtyMilli: 7_500,
  });
});
