import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_JOB_STAGE_CONFIG } from "./job-stages.ts";
import { getCompanySetupChecks } from "./company-setup.ts";

const readyCompany = {
  legalName: "Example Ltd",
  tradingName: "Example",
  country: "Kenya",
  email: "hello@example.com",
  currencyCode: "KES",
  vatRateBps: 1600,
  defaultTerms: "Payment due as agreed.",
  quotePrefixBranding: "EX-Q",
  quotePrefixSignage: "EX-SQ",
  divisionBrandingLabel: "Creative",
  divisionSignageLabel: "Outdoor",
  jobPrefix: "EX-J",
  jcPrefix: "EX-JC",
  dnPrefix: "EX-DN",
  invPrefix: "EX-I",
  rctPrefix: "EX-R",
  cnPrefix: "EX-CN",
  poPrefix: "EX-PO",
  jobStages: DEFAULT_JOB_STAGE_CONFIG,
};

test("company setup checklist reflects company-specific configuration", () => {
  assert.deepEqual(
    getCompanySetupChecks(readyCompany).map((check) => check.complete),
    [true, true, true, true, true],
  );
  assert.deepEqual(
    getCompanySetupChecks({
      ...readyCompany,
      email: "",
      defaultTerms: "",
      invPrefix: "",
      divisionSignageLabel: "Creative",
      jobStages: [],
    }).map((check) => check.complete),
    [false, false, false, false, false],
  );
});
