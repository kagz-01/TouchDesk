import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui";
import { DeliveryPaper, InvoicePaper, QuotePaper, ReceiptPaper } from "@/components/paper";
import { loadPublic } from "@/lib/touchline/api";

export const Route = createFileRoute("/d/$token")({ component: SharePage });

type SharePayload = Awaited<ReturnType<typeof loadPublic>>;

function SharePage() {
  const { token } = Route.useParams();
  const [payload, setPayload] = useState<SharePayload | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    loadPublic({ data: token })
      .then(setPayload)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "This link is not valid.");
      });
  }, [token]);

  if (error) {
    return (
      <main className="document-sheet mx-auto max-w-2xl rounded-2xl border border-line p-6 shadow-sm sm:p-8">
        <h1 className="font-display text-2xl font-bold">Link not valid</h1>
        <p className="mt-3 text-sm text-muted">{error}</p>
        <p className="mt-4 text-sm text-muted">Ask the sender to share a fresh link.</p>
      </main>
    );
  }

  if (!payload) {
    return (
      <main className="grid min-h-screen place-items-center px-6">
        <p className="text-sm text-muted">Opening shared document…</p>
      </main>
    );
  }

  const { kind, company } = payload;

  const paper = (() => {
    if (kind === "quote" && "quote" in payload) {
      return (
        <QuotePaper company={company} quote={payload.quote} words={payload.words} clientName={payload.quote.clientName || ""} />
      );
    }
    if (kind === "invoice" && "invoice" in payload) {
      return <InvoicePaper company={company} invoice={payload.invoice} words={payload.words} />;
    }
    if (kind === "delivery" && "delivery" in payload) {
      return <DeliveryPaper company={company} note={payload.delivery} />;
    }
    if (kind === "receipt" && "receipt" in payload) {
      const r = payload.receipt;
      return (
        <ReceiptPaper
          company={company}
          number={r.number}
          clientName={r.clientName || ""}
          amountCents={r.amountCents}
          words={r.words}
          method={r.method || ""}
          reference={r.reference || ""}
          paidOn={r.paidOn || ""}
          invoiceNumber={r.invoiceNumber || ""}
          status={r.status}
        />
      );
    }
    return null;
  })();

  return (
    <main className="document-sheet mx-auto max-w-4xl rounded-2xl border border-line p-6 shadow-sm sm:p-8">
      <div className="no-print mb-6 flex items-end justify-between gap-3">
        <p className="text-sm text-muted">Shared by {company.tradingName}</p>
        <Button onClick={() => window.print()}>Print</Button>
      </div>

      {paper}
    </main>
  );
}
