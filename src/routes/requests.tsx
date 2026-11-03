import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { RequestsPage } from "@/components/desk";

export const Route = createFileRoute("/requests")({
  component: () => (
    <Shell>
      <RequestsPage />
    </Shell>
  ),
});
