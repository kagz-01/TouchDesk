import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { DetailHeader } from "@/components/list";
import { Shell, useWorkspace } from "@/components/shell";
import { AttachmentsPanel } from "@/components/attachments-panel";
import { DeliveryPaper } from "@/components/paper";
import { SignatureCanvas } from "@/components/signature-canvas";
import { Button, Field, Panel, Pill, statusTone, TextInput, run } from "@/components/ui";
import { createShareLink, getDelivery, logSend, saveDelivery, signDelivery } from "@/lib/touchline/api";
import { formatMilli, parseMilli } from "@/lib/touchline/money";
import type { DeliveryLine } from "@/lib/touchline/types";

export const Route = createFileRoute("/deliveries/$deliveryId")({ component: DeliveryDetailPage });

type DeliveryPayload = Awaited<ReturnType<typeof getDelivery>>;

function DeliveryDetailPage() {
  return (
    <Shell>
      <DeliveryDetail />
    </Shell>
  );
}

function DeliveryDetail() {
  const { deliveryId } = Route.useParams();
  const { company, role } = useWorkspace();
  const [data, setData] = useState<DeliveryPayload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [docDate, setDocDate] = useState("");
  const [lpoNumber, setLpoNumber] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [lines, setLines] = useState<DeliveryLine[]>([]);
  const [signatureData, setSignatureData] = useState("");
  const [signedName, setSignedName] = useState("");

  useEffect(() => {
    let active = true;
    getDelivery({ data: deliveryId })
      .then((next) => {
        if (!active) return;
        setData(next);
        setDocDate(next.docDate);
        setLpoNumber(next.lpoNumber);
        setInvoiceNumber(next.invoiceNumber);
        setRecipientName(next.recipientName);
        setDeliveryAddress(next.deliveryAddress);
        setLines(next.lines);
        setSignatureData(next.signatureData);
        setSignedName(next.signedName);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load this delivery note");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [deliveryId]);

  const refetch = () =>
    getDelivery({ data: deliveryId }).then((next) => {
      setData(next);
      setDocDate(next.docDate);
      setLpoNumber(next.lpoNumber);
      setInvoiceNumber(next.invoiceNumber);
      setRecipientName(next.recipientName);
      setDeliveryAddress(next.deliveryAddress);
      setLines(next.lines);
      setSignatureData(next.signatureData);
      setSignedName(next.signedName);
    });

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!data || loading) return <p className="text-sm text-muted">Opening the delivery note…</p>;

  const note = data;
  const canWrite = role !== "viewer";
  const canEdit = canWrite && note.status !== "signed";

  const share = async (channel: "whatsapp" | "email") => {
    const link = await run("", () => createShareLink({ data: { kind: "delivery", docId: deliveryId } }));
    if (!link) return;
    await logSend({ data: { entity: "delivery", entityId: deliveryId, channel } }).catch(() => undefined);
    const url = `${window.location.origin}${link.path}`;
    const text = `Touchline delivery note ${note.number}\n${note.clientName || ""}\n${url}`;
    if (channel === "whatsapp") {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    } else {
      window.location.href = `mailto:?subject=${encodeURIComponent(`Delivery ${note.number}`)}&body=${encodeURIComponent(text)}`;
    }
  };

  const save = (issue: boolean) =>
    void run(issue ? "Delivery note issued" : "Delivery note saved", async () => {
      const next = await saveDelivery({
        data: {
          id: deliveryId,
          docDate,
          lpoNumber,
          invoiceNumber,
          recipientName,
          deliveryAddress,
          lines,
          issue,
        },
      });
      if (next) await refetch();
    });

  const sign = () =>
    void run("Delivery note signed", async () => {
      if (!signatureData.startsWith("data:image/")) throw new Error("Capture a signature first.");
      if (!signedName.trim()) throw new Error("Enter the receiver's name.");
      const next = await signDelivery({ data: { id: deliveryId, signedName: signedName.trim(), signatureData } });
      if (next) await refetch();
    });

  return (
    <div className="grid gap-4">
      <DetailHeader
        backTo="/deliveries"
        backLabel="Deliveries"
        title={note.number}
        subtitle={note.clientName || "No client"}
        pill={<Pill tone={statusTone(note.status)}>{note.status}</Pill>}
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
          </>
        }
      />

      <DeliveryPaper company={company} note={note} />

      {canEdit ? (
        <Panel
          title="Edit delivery note"
          action={
            <div className="flex items-center gap-2">
              <Button onClick={() => save(false)}>Save changes</Button>
              <Button variant="gold" onClick={() => save(true)}>
                Issue
              </Button>
            </div>
          }
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Document date">
              <TextInput type="date" value={docDate} onChange={(e) => setDocDate(e.target.value)} />
            </Field>
            <Field label="LPO number">
              <TextInput value={lpoNumber} onChange={(e) => setLpoNumber(e.target.value)} />
            </Field>
            <Field label="Invoice number">
              <TextInput value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} />
            </Field>
            <Field label="Recipient">
              <TextInput value={recipientName} onChange={(e) => setRecipientName(e.target.value)} />
            </Field>
            <Field label="Delivery address">
              <TextInput value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} />
            </Field>
          </div>
          <div className="mt-4 grid gap-2">
            <div className="font-semibold text-sm uppercase tracking-wide text-muted">Delivered quantities</div>
            {lines.map((line) => (
              <div key={line.id} className="rounded-xl border border-line p-3 text-sm">
                <p className="font-medium truncate">{line.description || "Line"}</p>
                <p className="text-xs text-muted">Ordered {formatMilli(line.orderedMilli)}</p>
                <Field label="Delivered qty">
                  <TextInput
                    value={formatMilli(line.qtyMilli)}
                    onChange={(e) => {
                      const parsed = parseMilli(e.target.value);
                      setLines((prev) =>
                        prev.map((l) => (l.id === line.id ? { ...l, qtyMilli: parsed ?? l.qtyMilli } : l)),
                      );
                    }}
                    placeholder={formatMilli(line.qtyMilli)}
                  />
                </Field>
              </div>
            ))}
          </div>
        </Panel>
      ) : null}

      {(note.status === "issued" || !!note.signatureData) && (
        <Panel title="Customer signature">
          {note.status === "issued" && canWrite ? (
            <div className="grid gap-4">
              <SignatureCanvas value={note.signatureData} onChange={setSignatureData} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Received by">
                  <TextInput value={signedName} onChange={(e) => setSignedName(e.target.value)} />
                </Field>
                <div className="flex items-end">
                  <Button onClick={sign}>Sign delivery</Button>
                </div>
              </div>
            </div>
          ) : null}
          {note.signatureData ? (
            <div className="mt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Captured signature</p>
              <img src={note.signatureData} alt="Customer signature" className="mt-2 h-16" />
              <p className="mt-1 text-sm text-muted">Signed by {note.signedName || "—"}</p>
            </div>
          ) : null}
        </Panel>
      )}

      <AttachmentsPanel entity="delivery" entityId={deliveryId} />
    </div>
  );
}
