import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { DetailHeader, Facts } from "@/components/list";
import { Shell, useWorkspace } from "@/components/shell";
import { ReceiptPaper } from "@/components/paper";
import { Button, Empty, Money, Panel, Pill, statusTone, run } from "@/components/ui";
import { createShareLink, getReceipt, logSend, voidReceipt } from "@/lib/touchline/api";
import { formatKes } from "@/lib/touchline/money";

export const Route = createFileRoute("/payments/$receiptId")({ component: ReceiptDetailPage });

type ReceiptPayload = Awaited<ReturnType<typeof getReceipt>>;

function ReceiptDetailPage() {
  return (
    <Shell>
      <ReceiptDetail />
    </Shell>
  );
}

function ReceiptDetail() {
  const { receiptId } = Route.useParams();
  const { company, role } = useWorkspace();
  const [data, setData] = useState<ReceiptPayload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getReceipt({ data: receiptId })
      .then((next) => {
        if (!active) return;
        setData(next);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load this receipt");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [receiptId]);

  const refetch = () =>
    getReceipt({ data: receiptId }).then((next) => {
      setData(next);
    });

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!data || loading) return <p className="text-sm text-muted">Opening the receipt…</p>;

  const { number, amountCents, status, method, reference, paidOn, voidReason, clientName, invoiceNumber, invoiceId, words } = data;
  const canWrite = role !== "viewer" && status !== "void";

  const share = async (channel: "whatsapp" | "email") => {
    const link = await run("", () => createShareLink({ data: { kind: "receipt", docId: receiptId } }));
    if (!link) return;
    await logSend({ data: { entity: "receipt", entityId: receiptId, channel } }).catch(() => undefined);
    const url = `${window.location.origin}${link.path}`;
    const text = `Touchline receipt ${number}\n${clientName || ""} — ${formatKes(amountCents)}\n${url}`;
    if (channel === "whatsapp") {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    } else {
      window.location.href = `mailto:?subject=${encodeURIComponent(`Receipt ${number}`)}&body=${encodeURIComponent(text)}`;
    }
  };

  const voidIt = () => {
    const reason = prompt("Reason for voiding this receipt:");
    if (reason == null || !reason.trim()) return;
    void run("Receipt voided", async () => {
      await voidReceipt({ data: { receiptId, reason: reason.trim() } });
      await refetch();
    });
  };

  return (
    <div className="grid gap-4">
      <DetailHeader
        backTo="/payments"
        backLabel="Payments"
        title={number}
        subtitle={clientName || "No client"}
        pill={<Pill tone={statusTone(status)}>{status}</Pill>}
        actions={
          <>
            <Button onClick={() => window.print()}>Print</Button>
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => void share("whatsapp")}>
                WhatsApp
              </Button>
              <Button variant="ghost" onClick={() => void share("email")}>
                Email
              </Button>
            </div>
            {canWrite ? <Button variant="danger" onClick={voidIt}>Void</Button> : null}
          </>
        }
      />

      <ReceiptPaper
        company={company}
        number={number}
        clientName={clientName || ""}
        amountCents={amountCents}
        words={words}
        method={method || ""}
        reference={reference || ""}
        paidOn={paidOn || ""}
        invoiceNumber={invoiceNumber || ""}
        status={status}
      />

      <Panel title="Details">
        <Facts
          items={[
            { label: "Amount", value: <Money cents={amountCents} /> },
            { label: "Method", value: method || "—" },
            { label: "Reference", value: reference || "—" },
            { label: "Paid on", value: paidOn || "—" },
            {
              label: "For invoice",
              value: invoiceId ? (
                <Link to={`/invoices/${invoiceId}` as never} className="underline hover:text-ink">
                  {invoiceNumber || "Invoice"}
                </Link>
              ) : (
                "—"
              ),
            },
            { label: "Void reason", value: voidReason || "—" },
          ]}
        />
      </Panel>
    </div>
  );
}
