import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { RateCardPage } from "@/components/desk";

export const Route = createFileRoute("/rate-cards/$rateCardId")({
  component: function RateCardRoute() {
    const { rateCardId } = Route.useParams();
    return (
      <Shell>
        <RateCardPage rateCardId={rateCardId} />
      </Shell>
    );
  },
});

