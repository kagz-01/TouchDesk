import assert from "node:assert/strict";
import test from "node:test";
import { normalizeKraPin } from "./client-identity.ts";

test("KRA PIN normalization ignores case and formatting separators", () => {
  assert.equal(normalizeKraPin(" ab 123-xy "), "AB123XY");
  assert.equal(normalizeKraPin(""), "");
});
