import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { ReportsPage } from "@/components/desk";

export const Route = createFileRoute("/reports")({
  component: () => (
    <Shell>
      <ReportsPage />
    </Shell>
  ),
});
