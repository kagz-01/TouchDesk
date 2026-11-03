import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { QuotePage } from "@/components/desk";

export const Route = createFileRoute("/quotes/$quoteId")({
  component: function QuoteRoute() {
    const { quoteId } = Route.useParams();
    return (
      <Shell>
        <QuotePage quoteId={quoteId} />
      </Shell>
    );
  },
});
