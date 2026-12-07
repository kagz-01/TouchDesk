export const JOB_STAGES = [
  "Approved",
  "Artwork",
  "Production / Sourcing",
  "Ready",
  "Delivery / Installation",
  "Completed",
  "On Hold",
  "Cancelled",
] as const;

export function resolveJobStage(requested: unknown, current: string): string {
  if (requested === undefined) return current;
  if (typeof requested !== "string" || !JOB_STAGES.some((stage) => stage === requested)) {
    throw new Error("Unknown job stage.");
  }
  return requested;
}
