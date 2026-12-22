import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { FormsPage } from "@/components/forms-page";

export const Route = createFileRoute("/forms")({
  component: () => (
    <Shell>
      <FormsPage />
    </Shell>
  ),
});
