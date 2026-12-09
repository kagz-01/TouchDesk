import type { JobReadinessApplicability, JobReadinessProgress, Role } from "./types.ts";

const APPLICABILITY_OPTIONS: readonly JobReadinessApplicability[] = [
  "undecided",
  "required",
  "not_required",
];
const PROGRESS_OPTIONS: readonly JobReadinessProgress[] = ["pending", "missing", "received"];

export function parseJobReadinessApplicability(value: unknown): JobReadinessApplicability {
  const option = typeof value === "string"
    ? APPLICABILITY_OPTIONS.find((candidate) => candidate === value)
    : undefined;
  if (!option) {
    throw new Error("Invalid job-readiness requirement.");
  }
  return option;
}

export function parseJobReadinessProgress(value: unknown): JobReadinessProgress {
  const option = typeof value === "string"
    ? PROGRESS_OPTIONS.find((candidate) => candidate === value)
    : undefined;
  if (!option) {
    throw new Error("Invalid job-readiness progress.");
  }
  return option;
}

export function assertCanDecideJobReadiness(role: Role): void {
  if (role !== "boss") throw new Error("Only the boss can decide job-readiness requirements.");
}

export function assertCanRecordJobReadinessProgress(applicability: JobReadinessApplicability): void {
  if (applicability !== "required") {
    throw new Error("Mark the item as required before recording its progress.");
  }
}
