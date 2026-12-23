import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { FormsPage } from "@/components/forms-page";
import { OPERATIONAL_FORM_KINDS, type OperationalFormKind } from "@/lib/touchline/types";

type FormCreateMode = "choose" | OperationalFormKind;

export const Route = createFileRoute("/forms")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { kind?: OperationalFormKind; create?: FormCreateMode } => ({
    kind: OPERATIONAL_FORM_KINDS.find((kind) => kind === search.kind),
    create: search.create === "choose"
      ? "choose"
      : OPERATIONAL_FORM_KINDS.find((kind) => kind === search.create),
  }),
  component: FormsRoute,
});

function FormsRoute() {
  const { kind, create } = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <Shell>
      <FormsPage
        selectedKind={kind ?? "all"}
        createMode={create ?? ""}
        onSelectedKindChange={(selectedKind) => {
          void navigate({ search: selectedKind === "all" ? {} : { kind: selectedKind } });
        }}
        onCreateModeChange={(mode) => {
          void navigate({
            search: (previous) => ({
              ...previous,
              create: mode || undefined,
            }),
          });
        }}
      />
    </Shell>
  );
}
