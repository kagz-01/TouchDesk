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

test("reseed is opt-in and blocked in production environments", () => {
  assert.equal(canRunReseed({}), false);
  assert.equal(canRunReseed({ TOUCHDESK_ALLOW_RESEED: "YES" }), true);
  assert.equal(canRunReseed({ TOUCHDESK_ALLOW_RESEED: "YES", NODE_ENV: "production" }), false);
  assert.equal(canRunReseed({ TOUCHDESK_ALLOW_RESEED: "YES", VERCEL: "1" }), false);
  assert.equal(canRunReseed({ TOUCHDESK_ALLOW_RESEED: "YES", VERCEL_ENV: "production" }), false);
});
