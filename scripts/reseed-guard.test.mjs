import assert from "node:assert/strict";
import { test } from "node:test";
import { canRunReseed, parseReseedCompanyId } from "./reseed-guard.mjs";

test("reseed requires an explicit company confirmation", () => {
  assert.equal(parseReseedCompanyId([]), null);
  assert.equal(parseReseedCompanyId(["company-1"]), null);
  assert.equal(parseReseedCompanyId(["--confirm-company", "  "]), null);
  assert.equal(parseReseedCompanyId(["--confirm-company", "company-1"]), "company-1");
  assert.equal(parseReseedCompanyId(["--confirm-company", "company-1", "extra"]), null);
});

test("reseed requires opt-in, a loopback database, and a non-production environment", () => {
  const localDatabaseUrl = "postgres://user:pass@localhost:5432/touchdesk";
  const allowed = { TOUCHDESK_ALLOW_RESEED: "YES" };

  assert.equal(canRunReseed({}, localDatabaseUrl), false);
  assert.equal(canRunReseed(allowed, localDatabaseUrl), true);
  assert.equal(canRunReseed(allowed, "postgres://user:pass@127.0.0.1:5432/touchdesk"), true);
  assert.equal(canRunReseed(allowed, "postgres://user:pass@[::1]:5432/touchdesk"), true);
  assert.equal(canRunReseed(allowed), false);
  assert.equal(canRunReseed(allowed, "invalid"), false);
  assert.equal(canRunReseed(allowed, "http://localhost:5432/touchdesk"), false);
  assert.equal(canRunReseed(allowed, "postgres://user:pass@db.example.com:5432/touchdesk"), false);
  assert.equal(canRunReseed({ ...allowed, NODE_ENV: "production" }, localDatabaseUrl), false);
  assert.equal(canRunReseed({ ...allowed, VERCEL: "1" }, localDatabaseUrl), false);
  assert.equal(canRunReseed({ ...allowed, VERCEL_ENV: "production" }, localDatabaseUrl), false);
});
