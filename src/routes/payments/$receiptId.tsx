import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { ReceiptPage } from "@/components/desk";

export const Route = createFileRoute("/payments/$receiptId")({
  component: function ReceiptRoute() {
    const { receiptId } = Route.useParams();
    return (
      <Shell>
        <ReceiptPage receiptId={receiptId} />
      </Shell>
    );
  },
});
