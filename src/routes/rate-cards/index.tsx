import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { RateCardsPage } from "@/components/desk";

export const Route = createFileRoute("/rate-cards/")({
  component: () => (
    <Shell>
      <RateCardsPage />
    </Shell>
  ),
});

