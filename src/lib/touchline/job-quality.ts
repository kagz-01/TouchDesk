import type { JobQualityOutcome } from "./types.ts";

const OUTCOMES: readonly JobQualityOutcome[] = ["pending", "pass", "fail", "exception"];

export function parseJobQualityOutcome(value: unknown): JobQualityOutcome {
  const outcome = typeof value === "string"
    ? OUTCOMES.find((candidate) => candidate === value)
    : undefined;
  if (!outcome) throw new Error("Invalid job quality outcome.");
  return outcome;
}
