import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Shell } from "@/components/shell";
import { Panel } from "@/components/ui";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return (
    <Shell>
      <PageTitle title="Dashboard" />
      <Panel title="Loading">
        <p className="text-sm text-muted">The full dashboard lands in the next phase.</p>
      </Panel>
    </Shell>
  );
}
