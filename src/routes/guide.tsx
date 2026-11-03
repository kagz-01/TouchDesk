import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { GuidePage } from "@/components/desk";

export const Route = createFileRoute("/guide")({
  component: () => (
    <Shell>
      <GuidePage />
    </Shell>
  ),
});
