import assert from "node:assert/strict";
import test from "node:test";
import {
  customRolePreviewIdentity,
  normalizeRoleSlug,
  parsePermissionMap,
  presetPermissions,
} from "./dynamic-roles.ts";

test("role names normalize to stable role keys", () => {
  assert.equal(normalizeRoleSlug("  Field Supervisor  "), "field-supervisor");
  assert.throws(() => normalizeRoleSlug("!"), /usable role key/);
});

test("preset roles expose a complete permission map", () => {
  assert.equal(presetPermissions("boss").manageCompany, true);
  assert.equal(presetPermissions("sales").viewFinancials, false);
  assert.equal(presetPermissions("operations").viewOperations, true);
  assert.equal(presetPermissions("sales").viewRequests, true);
  assert.equal(presetPermissions("finance").viewRequests, false);
  assert.equal(presetPermissions("sales").viewOperations, false);
  assert.equal(presetPermissions("viewer").write, false);
  assert.equal(presetPermissions("boss").manageWorkspace, true);
  assert.equal(presetPermissions("admin").manageWorkspace, true);
  assert.equal(presetPermissions("sales").manageWorkspace, false);
});

test("custom permission maps fail closed for unknown permissions", () => {
  assert.deepEqual(
    parsePermissionMap({ write: true, manageFinance: true, unknown: true }),
    {
      write: true,
      viewOperations: true,
      viewRequests: false,
      viewCommercialPricing: false,
      viewFinancials: false,
      manageFinance: true,
      viewCosts: false,
      editCosts: false,
      editPricing: false,
      manageCompany: false,
      manageWorkspace: false,
      manageTeam: false,
      viewAudit: false,
      viewForms: true,
      manageForms: true,
    },
  );
});

test("legacy custom role maps retain operations access from their existing edit grant", () => {
  assert.equal(parsePermissionMap({ write: true }).viewOperations, true);
  assert.equal(parsePermissionMap({ write: true, viewOperations: false }).viewOperations, false);
});

test("legacy custom role maps retain request access from their commercial-pricing grant", () => {
  assert.equal(parsePermissionMap({ viewCommercialPricing: true }).viewRequests, true);
  assert.equal(parsePermissionMap({ viewCommercialPricing: true, viewRequests: false }).viewRequests, false);
});

test("custom-role workspace previews use the role's exact parsed permissions", () => {
  assert.deepEqual(
    customRolePreviewIdentity({
      name: "Field Coordinator",
      slug: "field-coordinator",
      active: true,
      isSystem: false,
      permissions: { viewOperations: true, viewForms: true },
    }),
    {
      label: "Field Coordinator",
      role: "field-coordinator",
      permissions: {
        write: false,
        viewOperations: true,
        viewRequests: false,
        viewCommercialPricing: false,
        viewFinancials: false,
        manageFinance: false,
        viewCosts: false,
        editCosts: false,
        editPricing: false,
        manageCompany: false,
        manageWorkspace: false,
        manageTeam: false,
        viewAudit: false,
        viewForms: true,
        manageForms: false,
      },
    },
  );
  assert.throws(
    () => customRolePreviewIdentity({
      name: "Former Role",
      slug: "former-role",
      active: false,
      isSystem: false,
      permissions: {},
    }),
    /Only active company roles/,
  );
});
