import type { CompanyJobStage } from "./types.ts";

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

export const DEFAULT_JOB_STAGE_CONFIG: CompanyJobStage[] = JOB_STAGES.map((key) => ({
  key,
  label: key,
}));

export function normalizeJobStageConfig(value: unknown): CompanyJobStage[] {
  if (!Array.isArray(value) || value.length !== JOB_STAGES.length) {
    throw new Error("Job stages must include every standard stage exactly once.");
  }

  const keys = new Set<string>();
  const labels = new Set<string>();
  return value.map((entry) => {
    if (!entry || typeof entry !== "object") {
      throw new Error("Each job stage must have a key and label.");
    }

    const candidate = entry as Record<string, unknown>;
    const key = candidate.key;
    const label = typeof candidate.label === "string" ? candidate.label.trim() : "";
    if (typeof key !== "string" || !JOB_STAGES.includes(key as (typeof JOB_STAGES)[number])) {
      throw new Error("Job stage key is not supported.");
    }
    const hasControlCharacters = [...label].some((character) => {
      const code = character.charCodeAt(0);
      return code < 32 || code === 127;
    });
    if (!label || label.length > 48 || hasControlCharacters) {
      throw new Error("Job stage labels must be 1–48 printable characters.");
    }
    const normalizedLabel = label.toLocaleLowerCase();
    if (keys.has(key) || labels.has(normalizedLabel)) {
      throw new Error("Job stage keys and labels must be unique.");
    }

    keys.add(key);
    labels.add(normalizedLabel);
    return { key: key as CompanyJobStage["key"], label };
  });
}

export function parseJobStageConfig(value: unknown): CompanyJobStage[] {
  if (typeof value !== "string") {
    return Array.isArray(value) && value.length === 0
      ? DEFAULT_JOB_STAGE_CONFIG.map((stage) => ({ ...stage }))
      : normalizeJobStageConfig(value);
  }
  if (!value.trim() || value.trim() === "[]") {
    return DEFAULT_JOB_STAGE_CONFIG.map((stage) => ({ ...stage }));
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error("Saved job stage configuration is invalid.");
  }
  return normalizeJobStageConfig(parsed);
}

export function jobStageLabel(
  stage: string,
  config: readonly CompanyJobStage[] | undefined,
): string {
  return config?.find((item) => item.key === stage)?.label ?? stage;
}

export function resolveJobStage(requested: unknown, current: string): string {
  if (requested === undefined) return current;
  if (typeof requested !== "string" || !JOB_STAGES.some((stage) => stage === requested)) {
    throw new Error("Unknown job stage.");
  }
  return requested;
}
