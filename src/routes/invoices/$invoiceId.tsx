import { useEffect, useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { DetailHeader } from "@/components/list";
import { PageTitle, Shell, useWorkspace } from "@/components/shell";
import { AttachmentsPanel } from "@/components/attachments-panel";
import { InvoicePaper } from "@/components/paper";
import { PaymentForm } from "@/components/payment-form";
import { Button, Empty, Field, Money, Panel, Pill, Select, TextArea, TextInput, run, statusTone } from "@/components/ui";
import {
  createCreditNote,
  createShareLink,
  getInvoice,
  issueInvoice,
  listPayments,
  logSend,
  saveInvoice,
} from "@/lib/touchline/api";
import { formatKes, parseKes } from "@/lib/touchline/money";

export const Route = createFileRoute("/invoices/$invoiceId")({ component: InvoiceDetailPage });

type InvoicePayload = Awaited<ReturnType<typeof getInvoice>>;

type PaymentRow = {
  id: string;
  receiptId: string;
  receiptNumber: string;
  receiptStatus: string;
  clientName: string;
  invoiceNumber: string;
  invoiceId: string;
  amountCents: number;
  method: string;
  reference: string;
  paidOn: string;
  status: string;
};

function InvoiceDetailPage() {
  return (
    <Shell>
      <InvoiceDetail />
    </Shell>
  );
}

function InvoiceDetail() {
  const { invoiceId } = Route.useParams();
  const { company, role } = useWorkspace();
  const [data, setData] = useState<InvoicePayload | null>(null);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [terms, setTerms] = useState("");
  const [docDate, setDocDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [lpoNumber, setLpoNumber] = useState("");
  const [creditAmount, setCreditAmount] = useState("");
  const [creditReason, setCreditReason] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getInvoice({ data: invoiceId }), listPayments()])
      .then(([next, payList]) => {
        if (!active) return;
        setData(next);
        setTerms(next.invoice.terms);
        setDocDate(next.invoice.docDate);
        setDueDate(next.invoice.dueDate);
        setLpoNumber(next.invoice.lpoNumber);
        setPayments(payList);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load this invoice");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [invoiceId]);

  const refetch = () =>
    Promise.all([getInvoice({ data: invoiceId }), listPayments()]).then(([next, payList]) => {
      setData(next);
      setTerms(next.invoice.terms);
      setDocDate(next.invoice.docDate);
      setDueDate(next.invoice.dueDate);
      setLpoNumber(next.invoice.lpoNumber);
      setPayments(payList);
    });

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!data || loading) return <p className="text-sm text-muted">Opening the invoice…</p>;

  const { invoice, words, credits } = data;
  const canWrite = role !== "viewer";
  const isDraft = invoice.status === "draft";
  const mine = useMemo(() => payments.filter((p) => p.invoiceId === invoiceId), [payments, invoiceId]);

  const share = async (channel: "whatsapp" | "email") => {
    const link = await run("", () => createShareLink({ data: { kind: "invoice", docId: invoiceId } }));
    if (!link) return;
    await logSend({ data: { entity: "invoice", entityId: invoiceId, channel } }).catch(() => undefined);
    const url = `${window.location.origin}${link.path}`;
    const text = `Touchline invoice ${invoice.number || ""}\n${invoice.projectTitle}\n${url}`;
    if (channel === "whatsapp") {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    } else {
      window.location.href = `mailto:?subject=${encodeURIComponent(`Invoice ${invoice.number}`)}&body=${encodeURIComponent(text)}`;
    }
  };

  const issue = () =>
    void run("Invoice issued", async () => {
      const next = await issueInvoice({ data: invoiceId });
      if (next) await refetch();
    });

  const save = () =>
    void run("Invoice saved", async () => {
      const next = await saveInvoice({
        data: {
          id: invoiceId,
          lines: invoice.lines,
          terms,
          docDate,
          dueDate,
          lpoNumber,
          projectTitle: invoice.projectTitle,
        },
      });
      if (next) await refetch();
    });

  const addCredit = () =>
    void run("Credit note raised", async () => {
      const cents = parseKes(creditAmount);
      if (!cents || cents <= 0) throw new Error("Enter the credit amount as shillings, e.g. 2,500.00.");
      if (!creditReason.trim()) throw new Error("Give a reason for the credit.");
      const next = await createCreditNote({ data: { invoiceId, amountCents: cents, reason: creditReason.trim() } });
      if (next) {
        await refetch();
        setCreditAmount("");
        setCreditReason("");
      }
    });

  return (
    <div className="grid gap-4">
      <DetailHeader
        backTo="/invoices"
        backLabel="Invoices"
        title={invoice.number || "Draft"}
        subtitle={
          <span>
            {invoice.clientName || "No client"} ·{" "}
            {invoice.kind === "proforma" ? "Proforma" : invoice.division === "signage" ? "Signage" : "Branding"}
          </span>
        }
        pill={<Pill tone={statusTone(invoice.status)}>{invoice.status}</Pill>}
        actions={
          <>
            <Button onClick={() => window.print()}>Print</Button>
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => void share("whatsapp")} title="WhatsApp">
                WhatsApp
              </Button>
              <Button variant="ghost" onClick={() => void share("email")} title="Email">
                Email
              </Button>
            </div>
            {isDraft && canWrite ? <Button variant="danger" onClick={issue}>Issue</Button> : null}
          </>
        }
      />

      <InvoicePaper company={company} invoice={invoice} words={words} />

      {isDraft && canWrite ? (
        <Panel title="Edit draft" action={<Button onClick={save}>Save changes</Button>}>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Terms">
              <TextArea value={terms} onChange={(e) => setTerms(e.target.value)} placeholder="Payment terms…" />
            </Field>
            <Field label="Document date">
              <TextInput type="date" value={docDate} onChange={(e) => setDocDate(e.target.value)} />
            </Field>
            <Field label="Due date">
              <TextInput type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </Field>
            <Field label="LPO number">
              <TextInput value={lpoNumber} onChange={(e) => setLpoNumber(e.target.value)} placeholder="Client LPO ref" />
            </Field>
          </div>
        </Panel>
      ) : null}

      {canWrite && (invoice.balanceCents ?? 0) > 0 ? (
        <Panel title="Record payment">
          <PaymentForm
            invoiceId={invoice.id}
            balanceCents={invoice.balanceCents ?? 0}
            clientName={invoice.clientName}
            onPaid={refetch}
          />
        </Panel>
      ) : null}

      <Panel title="Payments on this invoice">
        {mine.length ? (
          <div className="grid gap-2">
            {mine.map((p) => (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2 text-sm ${
                  p.receiptStatus === "void" ? "opacity-50" : ""
                }`}
              >
                <div className="min-w-0">
                  <p className="font-medium">{p.receiptNumber || "Receipt"}</p>
                  <p className="text-xs text-muted">
                    {p.invoiceNumber || "—"} · {p.method}{p.reference ? ` · ${p.reference}` : ""}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Money cents={p.amountCents} />
                  <span className="text-xs text-muted">{p.paidOn || "—"}</span>
                </div>
                {p.receiptId ? (
                  <Link to={`/payments/${p.receiptId}` as never} className="text-sm underline hover:text-ink">
                    Open receipt
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <Empty text="No payments recorded against this invoice yet." />
        )}
      </Panel>

      <Panel title="Credit notes">
        <div className="grid gap-3">
          {credits.length ? (
            <ul className="grid gap-2 text-sm">
              {credits.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
                  <div className="min-w-0">
                    <p className="font-medium">{c.number}</p>
                    <p className="text-xs text-muted">{c.reason || "—"}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="tabular-nums font-medium">{formatKes(c.amountCents)}</span>
                    <Pill tone={statusTone(c.status)}>{c.status}</Pill>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No credit notes yet.</p>
          )}
          {canWrite ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Amount KES">
                <TextInput
                  inputMode="decimal"
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                  placeholder="1,500.00"
                />
              </Field>
              <Field label="Reason">
                <TextInput value={creditReason} onChange={(e) => setCreditReason(e.target.value)} placeholder="Why this credit?" />
              </Field>
              <div className="flex items-end">
                <Button onClick={addCredit}>Raise credit note</Button>
              </div>
            </div>
          ) : null}
        </div>
      </Panel>

      <AttachmentsPanel entity="invoice" entityId={invoiceId} />
    </div>
  );
}
