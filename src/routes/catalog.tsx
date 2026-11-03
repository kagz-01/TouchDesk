import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { CatalogPage } from "@/components/desk";

export const Route = createFileRoute("/catalog")({
  component: () => (
    <Shell>
      <CatalogPage />
    </Shell>
  ),
});
