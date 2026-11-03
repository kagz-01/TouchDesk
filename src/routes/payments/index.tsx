import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { PaymentsPage } from "@/components/desk";

export const Route = createFileRoute("/payments/")({
  component: () => (
    <Shell>
      <PaymentsPage />
    </Shell>
  ),
});
