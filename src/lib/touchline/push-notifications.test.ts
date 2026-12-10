import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPushPayload,
  canReceiveBackgroundPush,
  pushCategoryForEvent,
  validatePushEndpoint,
  type PushEventType,
} from "./push-notifications.ts";

const expectedCategories: Record<PushEventType, string> = {
  delivery_accepted: "delivery",
  payment_recorded: "invoice",
  payment_verified: "invoice",
  goods_received: "purchase",
  job_completed: "job",
  quote_accepted: "quote",
};

test("push events map to their configured user preference categories", () => {
  for (const [event, category] of Object.entries(expectedCategories) as [PushEventType, string][]) {
    assert.equal(pushCategoryForEvent(event), category);
  }
});

test("background push eligibility is limited to Boss/Admin roles", () => {
  assert.equal(canReceiveBackgroundPush("boss"), true);
  assert.equal(canReceiveBackgroundPush("admin"), true);
  assert.equal(canReceiveBackgroundPush("finance"), false);
  assert.equal(canReceiveBackgroundPush(undefined), false);
});

test("push payloads use generic private text and stable event tags", () => {
  const event = { id: "event-1", type: "payment_recorded" as const, targetPath: "/payments/receipt-1" };
  const payload = buildPushPayload(event);

  assert.equal(payload.title, "Payment received");
  assert.equal(payload.tag, "touchdesk-event-1");
  assert.equal(payload.url, event.targetPath);
  assert.equal(payload.body.includes("client"), false);
  assert.equal(payload.body.includes("amount"), false);
});

test("push payloads reject external and protocol-relative navigation paths", () => {
  assert.throws(
    () => buildPushPayload({ id: "event-2", type: "job_completed", targetPath: "//outside.example/path" }),
    /same-origin/,
  );
  assert.throws(
    () => buildPushPayload({ id: "event-3", type: "job_completed", targetPath: "https://outside.example/path" }),
    /same-origin/,
  );
});

test("push endpoints are limited to known browser push providers", () => {
  assert.equal(
    validatePushEndpoint("https://fcm.googleapis.com/fcm/send/subscription"),
    "https://fcm.googleapis.com/fcm/send/subscription",
  );
  assert.throws(() => validatePushEndpoint("https://127.0.0.1/internal"), /supported browser push provider/);
  assert.throws(
    () => validatePushEndpoint("https://fcm.googleapis.com.attacker.example/push"),
    /supported browser push provider/,
  );
  assert.throws(() => validatePushEndpoint("http://fcm.googleapis.com/push"), /supported browser push provider/);
});
