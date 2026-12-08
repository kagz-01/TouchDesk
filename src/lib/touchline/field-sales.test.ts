import assert from "node:assert/strict";
import test from "node:test";
import { assertCanApproveQuotation, assertCanCreateFieldLead } from "./field-sales.ts";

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
