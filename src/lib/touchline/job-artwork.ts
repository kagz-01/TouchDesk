import type { JobArtworkDecision, Role } from "./types.ts";

const DECISIONS: readonly JobArtworkDecision[] = [
  "pending",
  "approved",
  "changes_requested",
  "rejected",
];

export function parseJobArtworkDecision(value: unknown): JobArtworkDecision {
  const decision = typeof value === "string"
    ? DECISIONS.find((candidate) => candidate === value)
    : undefined;
  if (!decision) throw new Error("Invalid artwork decision.");
  return decision;
}

export function assertCanDecideJobArtwork(role: Role): void {
  if (role !== "boss") throw new Error("Only the boss can record internal artwork decisions.");
}

export function validateArtworkRevisionReference(fileId: string, externalUrl: string): void {
  if (Boolean(fileId) === Boolean(externalUrl)) {
    throw new Error("Select one job attachment or provide one artwork URL.");
  }
  if (!externalUrl) return;

  let url: URL;
  try {
    url = new URL(externalUrl);
  } catch {
    throw new Error("Enter a valid artwork URL.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Artwork URLs must use HTTP or HTTPS.");
  }
}
