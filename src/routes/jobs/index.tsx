import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { JobsPage } from "@/components/desk";

export const Route = createFileRoute("/jobs/")({
  component: () => (
    <Shell>
      <JobsPage />
    </Shell>
  ),
});
