import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { DeliveriesPage } from "@/components/desk";

export const Route = createFileRoute("/deliveries/")({
  component: () => (
    <Shell>
      <DeliveriesPage />
    </Shell>
  ),
});
