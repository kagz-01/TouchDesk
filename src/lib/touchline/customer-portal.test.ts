import assert from "node:assert/strict";
import test from "node:test";
import {
  matchesCustomerPortalToken,
  normalizeCustomerEmail,
} from "./customer-portal.ts";

test("customer portal email identity is trimmed and case-insensitive", () => {
  assert.equal(normalizeCustomerEmail("  Customer@Example.com "), "customer@example.com");
});

test("customer portal token comparison rejects missing and mismatched tokens", () => {
  assert.equal(matchesCustomerPortalToken("", "configured-secret"), false);
  assert.equal(matchesCustomerPortalToken("wrong-secret", "configured-secret"), false);
  assert.equal(matchesCustomerPortalToken("configured-secret", "configured-secret"), true);
});
