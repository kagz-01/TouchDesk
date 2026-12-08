import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeTenantDatabaseSecretRef,
  normalizeTenantDatabaseSlug,
  resolveTenantDatabaseUrl,
} from "./tenant-routing.ts";

test("tenant database slugs are strict and normalized", () => {
  assert.equal(normalizeTenantDatabaseSlug("  ACME-01 "), "acme-01");
  assert.throws(() => normalizeTenantDatabaseSlug("a"), /3–63/);
  assert.throws(() => normalizeTenantDatabaseSlug("acme corp"), /3–63/);
});

test("tenant database secret references are environment-key names", () => {
  assert.equal(normalizeTenantDatabaseSecretRef("TENANT_ACME_DATABASE_URL"), "TENANT_ACME_DATABASE_URL");
  assert.throws(() => normalizeTenantDatabaseSecretRef("postgres://secret"), /environment-key/);
});

test("tenant routing is fail-closed and reads credentials only from environment", () => {
  const mapping = {
    companyId: "company-1",
    databaseSlug: "acme-01",
    databaseSecretRef: "TENANT_ACME_DATABASE_URL",
    status: "active" as const,
  };
  assert.equal(
    resolveTenantDatabaseUrl(mapping, { TENANT_ACME_DATABASE_URL: "postgresql://tenant-db/acme" }),
    "postgresql://tenant-db/acme",
  );
  assert.throws(
    () => resolveTenantDatabaseUrl(mapping, {}),
    /Tenant database credential is missing/,
  );
  assert.throws(
    () => resolveTenantDatabaseUrl({ ...mapping, status: "suspended" }, {
      TENANT_ACME_DATABASE_URL: "postgresql://tenant-db/acme",
    }),
    /routing is blocked/,
  );
});
