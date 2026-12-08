import assert from "node:assert/strict";
import test from "node:test";
import { resolveActiveTenantMembership, selectedTenantCompanyId } from "./tenant-membership.ts";

test("missing tenant selection has no selected company", () => {
  assert.equal(selectedTenantCompanyId(undefined), undefined);
  assert.equal(selectedTenantCompanyId({ company_id: null }), undefined);
  assert.equal(selectedTenantCompanyId({ company_id: "company-a" }), "company-a");
});

test("active tenant membership uses an explicit or default company", () => {
  const memberships = [
    { companyId: "company-a", role: "viewer" as const },
    { companyId: "company-b", role: "boss" as const },
  ];
  assert.equal(resolveActiveTenantMembership(memberships, "company-b").role, "boss");
  assert.equal(resolveActiveTenantMembership(memberships, "", "company-a").role, "viewer");
});

test("tenant selection rejects unavailable companies", () => {
  assert.throws(
    () => resolveActiveTenantMembership([{ companyId: "company-a", role: "admin" }], "company-b"),
    /not a member/,
  );
  assert.throws(() => resolveActiveTenantMembership([], "", ""), /does not belong/);
});
