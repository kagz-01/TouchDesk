import assert from "node:assert/strict";
import test from "node:test";
import { requireInvoicePercent } from "./invoice-terms.ts";

test("invoice percentage requires an explicit whole-number percentage from 1 to 100", () => {
  assert.equal(requireInvoicePercent(35), 35);
  assert.equal(requireInvoicePercent(100), 100);
  for (const invalid of [undefined, 0, 101, 2.5, "50", Number.NaN]) {
    assert.throws(() => requireInvoicePercent(invalid), /agreed invoice percentage from 1 to 100/);
  }
});
