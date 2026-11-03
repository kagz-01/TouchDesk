import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { JobPage } from "@/components/desk";

export const Route = createFileRoute("/jobs/$jobId")({
  component: function JobRoute() {
    const { jobId } = Route.useParams();
    return (
      <Shell>
        <JobPage jobId={jobId} />
      </Shell>
    );
  },
});
