import type { Company } from "@/lib/touchline/types";
import { getCompanySetupChecks } from "@/lib/touchline/company-setup";
import { Button, Panel, Pill } from "./ui";

export function CompanySetupCard({
  company,
  onOpenTeam,
  onOpenRateCards,
}: {
  company: Company;
  onOpenTeam?: () => void;
  onOpenRateCards: () => void;
}) {
  const checks = getCompanySetupChecks(company);
  const completeCount = checks.filter((check) => check.complete).length;

  return (
    <Panel title="First-company setup">
      <p className="text-sm text-muted">
        Review these company-specific settings before live work. A completed check means the fields are populated, not independently verified.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {checks.map((check) => (
          <div
            key={check.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-line bg-background/40 px-3 py-2"
          >
            <span className="text-sm font-medium text-ink">{check.label}</span>
            <Pill tone={check.complete ? "ok" : "muted"}>
              {check.complete ? "Ready" : "Needs setup"}
            </Pill>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">
        {completeCount} of {checks.length} setup areas have their required fields populated. Save changes in Company Profile to apply them.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {onOpenTeam && (
          <Button variant="ghost" onClick={onOpenTeam}>
            Set up team access
          </Button>
        )}
        <Button variant="ghost" onClick={onOpenRateCards}>
          Add or import rate cards
        </Button>
      </div>
      <p className="mt-3 text-xs text-muted">
        This guides setup for the active company; creating and provisioning a new company is not yet a self-service flow.
      </p>
    </Panel>
  );
}
