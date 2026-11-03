import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { CompliancePage } from "@/components/desk";

export const Route = createFileRoute("/compliance")({
  component: () => (
    <Shell>
      <CompliancePage />
    </Shell>
  ),
});
