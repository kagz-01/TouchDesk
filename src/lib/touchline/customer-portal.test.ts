import assert from "node:assert/strict";
import test from "node:test";
import {
  customerRequestType,
  customerInvoiceStatus,
  customerSafeDeliveryStatus,
  customerSafeJobStage,
  matchesCustomerPortalToken,
  normalizeCustomerEmail,
} from "./customer-portal.ts";
import { customerPortalRegistrationUrl } from "../customer-portal-url.ts";

test("customer portal email identity is trimmed and case-insensitive", () => {
  assert.equal(normalizeCustomerEmail("  Customer@Example.com "), "customer@example.com");
});

test("customer requests preserve supported request types", () => {
  assert.equal(customerRequestType(undefined), "quote");
  assert.equal(customerRequestType("rate_card"), "rate_card");
  assert.throws(() => customerRequestType("unknown"), /Request type is invalid/);
});

test("customer portal token comparison rejects missing and mismatched tokens", () => {
  assert.equal(matchesCustomerPortalToken("", "configured-secret"), false);
  assert.equal(matchesCustomerPortalToken("wrong-secret", "configured-secret"), false);
  assert.equal(matchesCustomerPortalToken("configured-secret", "configured-secret"), true);
});

test("customer portal exposes only customer-safe job and delivery progress labels", () => {
  assert.equal(customerSafeJobStage("Production / Sourcing"), "In production");
  assert.equal(customerSafeJobStage("On Hold"), "In progress");
  assert.equal(customerSafeDeliveryStatus("in_transit"), "In transit");
  assert.equal(customerSafeDeliveryStatus("failed"), "Delivery update needed");
  assert.equal(customerSafeDeliveryStatus("void"), null);
});

test("customer invoice status excludes drafts and reflects payment and due dates", () => {
  const invoice = {
    status: "issued",
    kind: "tax",
    dueDate: "2026-12-10",
    balanceCents: 5000,
    settledCents: 0,
    today: "2026-12-09",
  };
  assert.equal(customerInvoiceStatus({ ...invoice, status: "draft" }), null);
  assert.equal(customerInvoiceStatus({ ...invoice, balanceCents: 0 }), "paid");
  assert.equal(customerInvoiceStatus({ ...invoice, settledCents: 1000 }), "partial");
  assert.equal(customerInvoiceStatus({ ...invoice, dueDate: "2026-12-08" }), "overdue");
  assert.equal(customerInvoiceStatus({ ...invoice, kind: "proforma" }), null);
});

test("customer account signup link keeps the email in the client-side fragment", () => {
  const url = new URL(customerPortalRegistrationUrl(" Customer@Example.com "));
  assert.equal(url.origin, "https://touchlineltd.co.ke");
  assert.equal(url.pathname, "/account/register");
  assert.equal(url.searchParams.get("division"), "hub");
  assert.equal(url.searchParams.has("email"), false);
  assert.equal(new URLSearchParams(url.hash.slice(1)).get("email"), "Customer@Example.com");
});
