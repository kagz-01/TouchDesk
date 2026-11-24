import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { RateCardPage } from "@/components/desk";

export const Route = createFileRoute("/rate-cards/new")({
  component: function NewRateCardRoute() {
    return (
      <Shell>
        <RateCardPage rateCardId="new" />
      </Shell>
    );
  },
});
