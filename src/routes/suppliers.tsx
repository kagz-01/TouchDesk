import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { SuppliersPage } from "@/components/desk";

export const Route = createFileRoute("/suppliers")({
  component: () => (
    <Shell>
      <SuppliersPage />
    </Shell>
  ),
});
