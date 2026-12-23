import type { Company } from "./types.ts";

type CompanySetupFields = Pick<
  Company,
  | "legalName"
  | "tradingName"
  | "country"
  | "email"
  | "currencyCode"
  | "vatRateBps"
  | "defaultTerms"
  | "quotePrefixBranding"
  | "quotePrefixSignage"
  | "divisionBrandingLabel"
  | "divisionSignageLabel"
  | "jobPrefix"
  | "jcPrefix"
  | "dnPrefix"
  | "invPrefix"
  | "rctPrefix"
  | "cnPrefix"
  | "poPrefix"
  | "jobStages"
>;

export function getCompanySetupChecks(company: CompanySetupFields) {
  const stages = company.jobStages ?? [];
  const stageKeys = new Set(stages.map((stage) => stage.key));
  const stageLabels = stages.map((stage) => stage.label.trim().toLowerCase());
  const prefixes = [
    company.quotePrefixBranding,
    company.quotePrefixSignage,
    company.jobPrefix,
    company.jcPrefix,
    company.dnPrefix,
    company.invPrefix,
    company.rctPrefix,
    company.cnPrefix,
    company.poPrefix,
  ];

  return [
    {
      id: "identity",
      label: "Company identity",
      complete: Boolean(
        company.legalName.trim() &&
        company.tradingName.trim() &&
        company.country.trim() &&
        company.email.trim(),
      ),
    },
    {
      id: "finance",
      label: "Currency, tax, and default terms",
      complete:
        /^[A-Z]{3}$/.test(company.currencyCode) &&
        Number.isInteger(company.vatRateBps) &&
        company.vatRateBps >= 0 &&
        company.vatRateBps <= 10000 &&
        Boolean(company.defaultTerms.trim()),
    },
    {
      id: "documents",
      label: "Document numbering",
      complete: prefixes.every((prefix) => Boolean(prefix.trim())),
    },
    {
      id: "divisions",
      label: "Division labels",
      complete:
        Boolean(company.divisionBrandingLabel.trim()) &&
        Boolean(company.divisionSignageLabel.trim()) &&
        company.divisionBrandingLabel.trim().toLowerCase() !==
          company.divisionSignageLabel.trim().toLowerCase(),
    },
    {
      id: "workflow",
      label: "Job workflow labels",
      complete:
        stages.length === 8 &&
        stageKeys.size === stages.length &&
        stageLabels.every(Boolean) &&
        new Set(stageLabels).size === stageLabels.length,
    },
  ] as const;
}
