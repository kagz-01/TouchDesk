import assert from "node:assert/strict";
import test from "node:test";
import {
  assertCanApproveQuotation,
  assertCanCreateFieldLead,
  assertQuotationApprover,
  assertQuotationStatusMutable,
} from "./field-sales.ts";

test("field leads are limited to sales and office approval roles", () => {
  assert.doesNotThrow(() => assertCanCreateFieldLead("sales"));
  assert.doesNotThrow(() => assertCanCreateFieldLead("admin"));
  assert.throws(() => assertCanCreateFieldLead("operations"), /Only boss, admin, or sales/);
  assert.throws(() => assertCanCreateFieldLead("finance"), /Only boss, admin, or sales/);
});

test("only boss or admin can approve quotations", () => {
  assert.doesNotThrow(() => assertCanApproveQuotation("boss"));
  assert.doesNotThrow(() => assertCanApproveQuotation("admin"));
  assert.throws(() => assertCanApproveQuotation("sales"), /Only a boss or admin/);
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
