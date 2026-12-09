import assert from "node:assert/strict";
import { test } from "node:test";
import { customerVisibleBreakdownItems, quotationVatLabel } from "./quote-document.ts";

test("customer quote breakdowns retain descriptions and quantities but omit internal costs", () => {
  const visible = customerVisibleBreakdownItems([
    {
      id: "material-1",
      name: "Aluminium sheet",
      qty: 2,
      unit: "sheets",
      unitPriceCents: 12_500,
    },
  ]);

  assert.deepEqual(visible, [{
    id: "material-1",
    name: "Aluminium sheet",
    qty: 2,
    unit: "sheets",
  }]);
  assert.equal("unitPriceCents" in (visible[0] ?? {}), false);
});

test("quotation VAT labels use the configured company rate and respect exemptions", () => {
  assert.equal(quotationVatLabel("exclusive", 1600), "VAT (16%):");
  assert.equal(quotationVatLabel("inclusive", 875), "Of which VAT (8.75%):");
  assert.equal(quotationVatLabel("exempt", 1600), "");
});
