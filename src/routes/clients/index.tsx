import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { ClientsPage } from "@/components/desk";

export const Route = createFileRoute("/clients/")({
  component: () => (
    <Shell>
      <ClientsPage />
    </Shell>
  ),
});
