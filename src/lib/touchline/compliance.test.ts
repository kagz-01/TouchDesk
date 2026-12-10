import assert from "node:assert/strict";
import test from "node:test";
import { complianceWriteMode } from "./compliance.ts";
import { companyScopedWriteMode } from "./company-ownership.ts";

test("company-scoped writes distinguish inserts, owned updates, and foreign IDs", () => {
  assert.equal(companyScopedWriteMode(null, "company-a", "Contact"), "insert");
  assert.equal(companyScopedWriteMode("company-a", "company-a", "Contact"), "update");
  assert.throws(
    () => companyScopedWriteMode("company-b", "company-a", "Contact"),
    /Contact not found/,
  );
});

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
