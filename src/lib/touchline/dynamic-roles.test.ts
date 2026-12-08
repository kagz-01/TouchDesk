import assert from "node:assert/strict";
import test from "node:test";
import { normalizeRoleSlug, parsePermissionMap, presetPermissions } from "./dynamic-roles.ts";

test("role names normalize to stable role keys", () => {
  assert.equal(normalizeRoleSlug("  Field Supervisor  "), "field-supervisor");
  assert.throws(() => normalizeRoleSlug("!"), /usable role key/);
});

test("preset roles expose a complete permission map", () => {
  assert.equal(presetPermissions("boss").manageCompany, true);
  assert.equal(presetPermissions("sales").viewFinancials, false);
  assert.equal(presetPermissions("viewer").write, false);
});

test("custom permission maps fail closed for unknown permissions", () => {
  assert.deepEqual(
    parsePermissionMap({ write: true, manageFinance: true, unknown: true }),
    {
      write: true,
      viewCommercialPricing: false,
      viewFinancials: false,
      manageFinance: true,
      viewCosts: false,
      editCosts: false,
      editPricing: false,
      manageCompany: false,
      manageTeam: false,
      viewAudit: false,
    },
  );
});
