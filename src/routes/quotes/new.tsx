import { createFileRoute } from "@tanstack/react-router";
import { Shell, useWorkspace } from "@/components/shell";
import { QuoteEditor } from "@/components/quote-editor";

export const Route = createFileRoute("/quotes/new")({ component: NewQuotePage });

function NewQuotePage() {
  return (
    <Shell>
      <NewQuote />
    </Shell>
  );
}

function NewQuote() {
  const { company, role } = useWorkspace();
  return <QuoteEditor quoteId="new" company={company} role={role} />;
}
