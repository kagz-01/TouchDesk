import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_JOB_STAGE_CONFIG,
  jobStageLabel,
  normalizeJobStageConfig,
  parseJobStageConfig,
  resolveJobStage,
} from "./job-stages.ts";

test("company stage configuration can rename and reorder standard stages", () => {
  const config = [
    { key: "Artwork", label: "Design" },
    ...DEFAULT_JOB_STAGE_CONFIG.filter((stage) => stage.key !== "Artwork"),
  ];

  assert.deepEqual(normalizeJobStageConfig(config), config);
  assert.deepEqual(parseJobStageConfig(JSON.stringify(config)), config);
});

test("company stage configuration rejects missing, duplicate, or invalid stages", () => {
  assert.throws(() => normalizeJobStageConfig([]), /every standard stage/);
  assert.throws(
    () => normalizeJobStageConfig(DEFAULT_JOB_STAGE_CONFIG.map((stage, index) =>
      index === 1 ? { ...stage, key: DEFAULT_JOB_STAGE_CONFIG[0].key } : stage)),
    /keys and labels must be unique/,
  );
  assert.throws(
    () => normalizeJobStageConfig(DEFAULT_JOB_STAGE_CONFIG.map((stage, index) =>
      index === 1 ? { ...stage, label: " " } : stage)),
    /printable characters/,
  );
});

test("legacy empty configuration uses defaults and corrupted configuration fails visibly", () => {
  assert.deepEqual(parseJobStageConfig("[]"), DEFAULT_JOB_STAGE_CONFIG);
  assert.throws(() => parseJobStageConfig("{"), /configuration is invalid/);
});

test("company stage labels do not change another company's defaults", () => {
  const customized = normalizeJobStageConfig([
    { key: "Artwork", label: "Design" },
    ...DEFAULT_JOB_STAGE_CONFIG.filter((stage) => stage.key !== "Artwork"),
  ]);

  assert.equal(jobStageLabel("Artwork", customized), "Design");
  assert.equal(jobStageLabel("Artwork", DEFAULT_JOB_STAGE_CONFIG), "Artwork");
});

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
