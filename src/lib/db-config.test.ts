import assert from "node:assert/strict";
import { test } from "node:test";
import { assertDatabaseConfiguredForDeployment } from "./db-config.ts";

test("requires a persistent database on Vercel", () => {
  assert.throws(
    () => assertDatabaseConfiguredForDeployment(undefined, "1"),
    /DATABASE_URL must be configured/,
  );
  assert.throws(
    () => assertDatabaseConfiguredForDeployment("  ", "1"),
    /DATABASE_URL must be configured/,
  );
});

test("allows local PGLite and configured Vercel databases", () => {
  assert.doesNotThrow(() => assertDatabaseConfiguredForDeployment(undefined, undefined));
  assert.doesNotThrow(() =>
    assertDatabaseConfiguredForDeployment("postgresql://db.example/app", "1"),
  );
});
