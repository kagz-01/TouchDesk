import assert from "node:assert/strict";
import test from "node:test";
import { complianceWriteMode } from "./compliance.ts";

test("new compliance documents are inserted", () => {
  assert.equal(complianceWriteMode(null, "company-a"), "insert");
});

test("same-company compliance documents are updated", () => {
  assert.equal(complianceWriteMode("company-a", "company-a"), "update");
});

test("cross-company compliance IDs fail closed", () => {
  assert.throws(
    () => complianceWriteMode("company-b", "company-a"),
    /Compliance document not found/,
  );
});
