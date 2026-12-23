import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { FormsPage } from "@/components/forms-page";
import { OPERATIONAL_FORM_KINDS, type OperationalFormKind } from "@/lib/touchline/types";

export const Route = createFileRoute("/forms")({
  validateSearch: (search: Record<string, unknown>): { kind?: OperationalFormKind } => ({
    kind: OPERATIONAL_FORM_KINDS.find((kind) => kind === search.kind),
  }),
  component: FormsRoute,
});

function FormsRoute() {
  const { kind } = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <Shell>
      <FormsPage
        selectedKind={kind ?? "all"}
        onSelectedKindChange={(selectedKind) => {
          void navigate({ search: selectedKind === "all" ? {} : { kind: selectedKind } });
        }}
      />
    </Shell>
  );
}
