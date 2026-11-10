import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { JobCardsPage } from "@/components/desk";

export const Route = createFileRoute("/job-cards/")({
  component: () => (
    <Shell>
      <JobCardsPage />
    </Shell>
  ),
});

