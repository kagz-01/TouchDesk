import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { InvoicesPage } from "@/components/desk";

export const Route = createFileRoute("/invoices/")({
  component: () => (
    <Shell>
      <InvoicesPage />
    </Shell>
  ),
});
