import assert from "node:assert/strict";
import test from "node:test";
import { parseDeliveryStatus } from "./delivery-status.ts";

test("delivery lifecycle accepts explicit dispatch, handover, installation, and follow-up states", () => {
  assert.equal(parseDeliveryStatus("in_transit"), "in_transit");
  assert.equal(parseDeliveryStatus("installed"), "installed");
  assert.equal(parseDeliveryStatus("return_visit"), "return_visit");
  assert.throws(() => parseDeliveryStatus("unknown"), /Invalid delivery or installation status/);
});
