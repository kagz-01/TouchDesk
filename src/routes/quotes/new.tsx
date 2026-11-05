import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { QuotePage } from "@/components/desk";

export const Route = createFileRoute("/quotes/new")({
  validateSearch: (search: Record<string, unknown>): { clientId?: string; catalogItemId?: string } => ({
    clientId: typeof search.clientId === "string" ? search.clientId : undefined,
    catalogItemId: typeof search.catalogItemId === "string" ? search.catalogItemId : undefined,
  }),
  component: function RouteComponent() {
    const search = Route.useSearch();
    return (
      <Shell>
        <QuotePage quoteId="new" initialClientId={search?.clientId} initialCatalogItemId={search?.catalogItemId} />
      </Shell>
    );
  },
});
