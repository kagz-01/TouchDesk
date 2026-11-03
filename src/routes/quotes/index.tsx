import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { QuotesPage } from "@/components/desk";

export const Route = createFileRoute("/quotes/")({
  component: () => (
    <Shell>
      <QuotesPage />
    </Shell>
  ),
});
