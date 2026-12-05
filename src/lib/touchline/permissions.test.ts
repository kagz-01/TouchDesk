import assert from "node:assert/strict";
import { test } from "node:test";
import { hasPermission, protectQuoteLineCosts } from "./permissions.ts";

test("admin can manage finance and view costs without editing pricing or costs", () => {
  assert.equal(hasPermission("admin", "viewFinancials"), true);
  assert.equal(hasPermission("admin", "manageFinance"), true);
  assert.equal(hasPermission("admin", "viewCosts"), true);
  assert.equal(hasPermission("admin", "editCosts"), false);
  assert.equal(hasPermission("admin", "editPricing"), false);
  assert.equal(hasPermission("admin", "manageTeam"), false);
  assert.equal(hasPermission("admin", "viewAudit"), true);
});

test("viewer remains operationally read-only without financial access", () => {
  assert.equal(hasPermission("viewer", "write"), false);
  assert.equal(hasPermission("viewer", "viewFinancials"), false);
  assert.equal(hasPermission("viewer", "viewCosts"), false);
  assert.equal(hasPermission("viewer", "manageFinance"), false);
  assert.equal(hasPermission("viewer", "viewAudit"), false);
});

test("boss retains full company and pricing controls", () => {
  assert.equal(hasPermission("boss", "manageCompany"), true);
  assert.equal(hasPermission("boss", "manageTeam"), true);
  assert.equal(hasPermission("boss", "editPricing"), true);
  assert.equal(hasPermission("boss", "editCosts"), true);
});

test("admin quote edits preserve existing costs and discard costs on new lines", () => {
  const submitted = {
    unitCostCents: 500,
    breakdownItems: [{ id: "submitted", name: "New", qty: 1, unit: "pcs", unitPriceCents: 500 }],
    unitPriceCents: 1200,
  };
  const previous = {
    unitCostCents: 300,
    breakdownItems: [{ id: "saved", name: "Existing", qty: 1, unit: "pcs", unitPriceCents: 300 }],
    unitPriceCents: 1000,
  };

  assert.deepEqual(protectQuoteLineCosts("admin", submitted), {
    ...submitted,
    unitCostCents: 0,
    breakdownItems: [],
  });
  assert.deepEqual(protectQuoteLineCosts("admin", submitted, previous), {
    ...submitted,
    unitCostCents: previous.unitCostCents,
    breakdownItems: previous.breakdownItems,
  });
});

test("boss quote edits may update internal line costs", () => {
  const submitted = {
    unitCostCents: 500,
    breakdownItems: [{ id: "submitted", name: "New", qty: 1, unit: "pcs", unitPriceCents: 500 }],
  };
  assert.equal(protectQuoteLineCosts("boss", submitted), submitted);
});
