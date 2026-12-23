import type { Company, Division } from "./types.ts";

type DivisionLabelFields = Pick<Company, "divisionBrandingLabel" | "divisionSignageLabel">;

export const DEFAULT_DIVISION_LABELS: DivisionLabelFields = {
  divisionBrandingLabel: "Branding",
  divisionSignageLabel: "Signage",
};

const MAX_DIVISION_LABEL_LENGTH = 48;

export function divisionDisplayName(
  division: Division | "all" | null | undefined,
  company?: DivisionLabelFields,
): string {
  if (division === "all" || !division) return "All Divisions";
  const labels = company ?? DEFAULT_DIVISION_LABELS;
  return division === "signage"
    ? labels.divisionSignageLabel || DEFAULT_DIVISION_LABELS.divisionSignageLabel
    : labels.divisionBrandingLabel || DEFAULT_DIVISION_LABELS.divisionBrandingLabel;
}

export function parseDivisionLabel(
  value: string,
  company?: DivisionLabelFields,
): Division | null {
  const normalized = value.trim().toLowerCase().replace(/\s+/g, " ");
  const brandingLabel = (
    company?.divisionBrandingLabel || DEFAULT_DIVISION_LABELS.divisionBrandingLabel
  )
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  const signageLabel = (
    company?.divisionSignageLabel || DEFAULT_DIVISION_LABELS.divisionSignageLabel
  )
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  const matchesBrandingLabel = normalized === brandingLabel;
  const matchesSignageLabel = normalized === signageLabel;

  if (matchesBrandingLabel && !matchesSignageLabel) return "branding";
  if (matchesSignageLabel && !matchesBrandingLabel) return "signage";
  if (matchesBrandingLabel && matchesSignageLabel) return null;
  if (normalized === "branding") return "branding";
  if (normalized === "signage") return "signage";
  return null;
}

export function normalizeDivisionLabels(
  branding: unknown,
  signage: unknown,
): DivisionLabelFields {
  const normalize = (value: unknown, field: string) => {
    if (typeof value !== "string") {
      throw new Error(`Enter a valid ${field} division label.`);
    }
    if ([...value].some((character) => {
      const code = character.charCodeAt(0);
      return code < 32 || code === 127;
    })) {
      throw new Error("Division labels cannot contain control characters.");
    }
    const label = value.trim().replace(/\s+/g, " ");
    if (!label) throw new Error(`Enter a ${field} division label.`);
    if (label.length > MAX_DIVISION_LABEL_LENGTH) {
      throw new Error(`Division labels must be ${MAX_DIVISION_LABEL_LENGTH} characters or fewer.`);
    }
    return label;
  };

  const divisionBrandingLabel = normalize(branding, "branding");
  const divisionSignageLabel = normalize(signage, "signage");
  if (divisionBrandingLabel.toLowerCase() === divisionSignageLabel.toLowerCase()) {
    throw new Error("Branding and signage division labels must be different.");
  }

  return { divisionBrandingLabel, divisionSignageLabel };
}
