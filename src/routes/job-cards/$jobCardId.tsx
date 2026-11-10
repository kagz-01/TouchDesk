import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { JobCardPage } from "@/components/desk";

export const Route = createFileRoute("/job-cards/$jobCardId")({
  component: function JobCardRoute() {
    const { jobCardId } = Route.useParams();
    return (
      <Shell>
        <JobCardPage jobCardId={jobCardId} />
      </Shell>
    );
  },
});

