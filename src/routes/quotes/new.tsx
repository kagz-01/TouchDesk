import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { QuotePage } from "@/components/desk";

export const Route = createFileRoute("/quotes/new")({
  component: () => (
    <Shell>
      <QuotePage quoteId="new" />
    </Shell>
  ),
});
