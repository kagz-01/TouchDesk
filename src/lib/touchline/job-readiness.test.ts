import assert from "node:assert/strict";
import test from "node:test";
import {
  assertCanDecideJobReadiness,
  assertCanRecordJobReadinessProgress,
  parseJobReadinessApplicability,
  parseJobReadinessProgress,
} from "./job-readiness.ts";

test("job-readiness decisions accept only explicit applicability values", () => {
  assert.equal(parseJobReadinessApplicability("undecided"), "undecided");
  assert.equal(parseJobReadinessApplicability("required"), "required");
  assert.equal(parseJobReadinessApplicability("not_required"), "not_required");
  assert.throws(() => parseJobReadinessApplicability("maybe"), /Invalid job-readiness requirement/);
});

test("job-readiness progress accepts pending, missing, and received", () => {
  assert.equal(parseJobReadinessProgress("pending"), "pending");
  assert.equal(parseJobReadinessProgress("missing"), "missing");
  assert.equal(parseJobReadinessProgress("received"), "received");
  assert.throws(() => parseJobReadinessProgress("unknown"), /Invalid job-readiness progress/);
});

test("only the boss can decide whether a readiness item applies", () => {
  assert.doesNotThrow(() => assertCanDecideJobReadiness("boss"));
  assert.throws(() => assertCanDecideJobReadiness("admin"), /Only the boss/);
  assert.throws(() => assertCanDecideJobReadiness("viewer"), /Only the boss/);
});

test("progress can only be recorded after the boss marks the item required", () => {
  assert.doesNotThrow(() => assertCanRecordJobReadinessProgress("required"));
  assert.throws(() => assertCanRecordJobReadinessProgress("undecided"), /Mark the item as required/);
  assert.throws(() => assertCanRecordJobReadinessProgress("not_required"), /Mark the item as required/);
});
