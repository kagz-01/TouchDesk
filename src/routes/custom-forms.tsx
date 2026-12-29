import { createFileRoute } from "@tanstack/react-router";
import { CustomFormsPage } from "@/components/custom-forms-page";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/custom-forms")({
  component: () => (
    <Shell>
      <CustomFormsPage />
    </Shell>
  ),
});
