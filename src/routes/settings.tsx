import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { SettingsPage } from "@/components/desk";

export const Route = createFileRoute("/settings")({
  component: () => (
    <Shell>
      <SettingsPage />
    </Shell>
  ),
});
