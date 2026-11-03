import { createFileRoute } from "@tanstack/react-router";
import { Shell, useWorkspace } from "@/components/shell";
import { QuoteEditor } from "@/components/quote-editor";

export const Route = createFileRoute("/quotes/$quoteId")({ component: QuoteDetailPage });

function QuoteDetailPage() {
  return (
    <Shell>
      <QuoteDetail />
    </Shell>
  );
}

function QuoteDetail() {
  const { quoteId } = Route.useParams();
  const { company, role } = useWorkspace();
  return <QuoteEditor quoteId={quoteId} company={company} role={role} />;
}
