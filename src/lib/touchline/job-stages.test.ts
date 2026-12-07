import assert from "node:assert/strict";
import test from "node:test";
import { resolveJobStage } from "./job-stages.ts";

test("omitting the stage preserves the current per-job decision", () => {
  assert.equal(resolveJobStage(undefined, "Artwork"), "Artwork");
});

test("admin or boss can select any recognized stage without a fixed transition sequence", () => {
  assert.equal(resolveJobStage("Completed", "Approved"), "Completed");
  assert.equal(resolveJobStage("On Hold", "Artwork"), "On Hold");
});

test("unknown or malformed stages fail explicitly", () => {
  assert.throws(() => resolveJobStage("Awaiting Approval", "Artwork"), /Unknown job stage/);
  assert.throws(() => resolveJobStage(null, "Artwork"), /Unknown job stage/);
});
