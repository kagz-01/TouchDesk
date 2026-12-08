import assert from "node:assert/strict";
import test from "node:test";
import { parseJobQualityOutcome } from "./job-quality.ts";

test("job quality outcomes accept only supported values", () => {
  assert.equal(parseJobQualityOutcome("pending"), "pending");
  assert.equal(parseJobQualityOutcome("pass"), "pass");
  assert.equal(parseJobQualityOutcome("fail"), "fail");
  assert.equal(parseJobQualityOutcome("exception"), "exception");
  assert.throws(() => parseJobQualityOutcome("complete"), /Invalid job quality outcome/);
});
