import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { InvoicePage } from "@/components/desk";

export const Route = createFileRoute("/invoices/$invoiceId")({
  component: function InvoiceRoute() {
    const { invoiceId } = Route.useParams();
    return (
      <Shell>
        <InvoicePage invoiceId={invoiceId} />
      </Shell>
    );
  },
});
