import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_DIVISION_LABELS,
  divisionDisplayName,
  normalizeDivisionLabels,
} from "./division-labels.ts";

test("division display names use company labels and generic defaults", () => {
  assert.equal(divisionDisplayName("branding"), "Branding");
  assert.equal(divisionDisplayName("signage"), "Signage");
  assert.equal(divisionDisplayName("all"), "All Divisions");
  assert.deepEqual(
    normalizeDivisionLabels("  Creative   Studio ", "  Outdoor Signs "),
    {
      divisionBrandingLabel: "Creative Studio",
      divisionSignageLabel: "Outdoor Signs",
    },
  );
  assert.equal(
    divisionDisplayName("branding", {
      ...DEFAULT_DIVISION_LABELS,
      divisionBrandingLabel: "Creative Studio",
    }),
    "Creative Studio",
  );
});

test("division labels must be non-empty, distinct, bounded, and free of control characters", () => {
  assert.throws(() => normalizeDivisionLabels("", "Signage"), /branding division label/i);
  assert.throws(() => normalizeDivisionLabels("Production", " production "), /must be different/i);
  assert.throws(() => normalizeDivisionLabels("x".repeat(49), "Signage"), /48 characters/i);
  assert.throws(() => normalizeDivisionLabels("Branding\nTeam", "Signage"), /control characters/i);
});
