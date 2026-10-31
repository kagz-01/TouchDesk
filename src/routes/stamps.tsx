import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Shell } from "@/components/shell";
import { DeliveryPaper, InvoicePaper, QuotePaper, ReceiptPaper } from "@/components/paper";
import { CompanyAuthority } from "@/components/stamps";
import { Button, Field, TextInput } from "@/components/ui";
import { calculate } from "@/lib/touchline/calc";
import { amountInWords, addDays, todayNairobi } from "@/lib/touchline/money";
import { getWorkspace } from "@/lib/touchline/api";
import type { Company, DeliveryNote, DocLine, Invoice, Quotation } from "@/lib/touchline/types";

export const Route = createFileRoute("/stamps")({ component: StampsPage });

const DOCS = [
  ["invoice", "Invoice"],
  ["quote", "Quotation"],
  ["delivery", "Delivery"],
  ["receipt", "Receipt"],
  ["cheque", "Cheque"],
] as const;

type DocKind = (typeof DOCS)[number][0];

function StampsPage() {
  return (
    <Shell>
      <StampDesk />
    </Shell>
  );
}

function StampDesk() {
  const [company, setCompany] = useState<Company | null>(null);
  const [error, setError] = useState("");
  const [day, setDay] = useState(todayNairobi);
  const [kind, setKind] = useState<DocKind>("invoice");

  useEffect(() => {
    getWorkspace()
      .then((ws) => setCompany(ws.company))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load the company"));
  }, []);

  const line = useMemo<DocLine>(
    () => ({
      id: "branding",
      description: "Branding",
      spec: "",
      pricingType: "lump",
      qtyMilli: 1000,
      unitPriceCents: 43790000,
      widthMm: 0,
      heightMm: 0,
      lengthMm: 0,
      letterCount: 0,
      unit: "job",
      vatCategory: "standard",
      lineDiscountKind: "none",
      lineDiscountValue: 0,
      optional: false,
      optionGroup: "",
      setupFeeCents: 0,
      unitCostCents: 0,
      siteId: "",
      siteName: "",
      apparel: [],
    }),
    [],
  );

  const totals = useMemo(
    () =>
      calculate({
        lines: [line],
        vatMode: "inclusive",
        vatRateBps: company?.vatRateBps || 1600,
        discountKind: "none",
        discountValue: 0,
        selectedOptions: [],
        withholdingBps: 0,
        withholdingVatBps: 0,
        paymentsCents: 0,
        creditsCents: 0,
      }),
    [company?.vatRateBps, line],
  );

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!company) return <p className="text-sm text-muted">Opening the stamps…</p>;

  const words = amountInWords(totals.grandCents);
  const quote: Quotation = {
    id: "sample",
    rootId: "sample",
    number: "TBR-Q-STAMP",
    revision: 1,
    division: "branding",
    clientId: "",
    contactId: "",
    projectTitle: "Branding",
    clientRef: "",
    status: "draft",
    vatMode: "inclusive",
    discountKind: "none",
    discountValue: 0,
    selectedOptions: [],
    validityUntil: addDays(day, company.defaultValidityDays || 14),
    terms: company.defaultTerms,
    internalNotes: "",
    costNotes: "",
    preparedBy: "Boss",
    lines: [line],
    totals,
    isTemplate: false,
    templateName: "",
    tender: false,
    updatedAt: day,
  };
  const invoice: Invoice = {
    id: "sample",
    number: "INV-STAMP",
    kind: "tax",
    status: "issued",
    division: "branding",
    clientId: "",
    contactId: "",
    quoteId: "",
    jobId: "",
    projectTitle: "Branding",
    lpoNumber: "",
    deliveryNoteNumber: "",
    docDate: day,
    dueDate: addDays(day, 30),
    vatMode: "inclusive",
    discountKind: "none",
    discountValue: 0,
    lines: [line],
    totals,
    terms: company.defaultTerms,
    etimsControl: "",
    etimsQr: "",
    etimsProvider: "",
    voidReason: "",
    clientName: "Customer",
    paidCents: 0,
    creditedCents: 0,
    balanceCents: totals.balanceCents,
  };
  const note: DeliveryNote = {
    id: "sample",
    number: "DN-STAMP",
    jobId: "",
    clientId: "",
    division: "branding",
    status: "draft",
    docDate: day,
    lpoNumber: "",
    invoiceNumber: "",
    recipientName: "Customer",
    deliveryAddress: "Nairobi",
    lines: [{ id: "1", sourceLineId: "", description: "Branding", qtyMilli: 1000, orderedMilli: 1000 }],
    signatureData: "",
    signedName: "",
    signedAt: "",
    clientName: "Customer",
  };

  return (
    <div className="grid gap-4">
      <PageTitle title="Stamps">
        <Button variant="gold" onClick={() => window.print()}>Print or save PDF</Button>
      </PageTitle>
      <p className="max-w-3xl text-sm text-pretty text-muted">
        The boss’s signature is already on both stamps. Touchline does not redraw it. The date on the rectangular stamp follows the document date — change the day below and it moves. The round seal has no date.
      </p>
      <div className="no-print grid gap-3 rounded-2xl border border-line bg-card p-4 sm:grid-cols-[12rem_1fr] sm:items-end">
        <Field label="Document date">
          <TextInput type="date" value={day} onChange={(e) => setDay(e.target.value || todayNairobi())} />
        </Field>
        <div className="flex flex-wrap gap-2">
          {DOCS.map(([id, label]) => (
            <Button key={id} variant={kind === id ? "primary" : "ghost"} onClick={() => setKind(id)}>
              {label}
            </Button>
          ))}
        </div>
      </div>

      {kind === "quote" ? <QuotePaper company={company} quote={quote} words={words} clientName="Customer" /> : null}
      {kind === "invoice" ? <InvoicePaper company={company} invoice={invoice} words={words} /> : null}
      {kind === "delivery" ? <DeliveryPaper company={company} note={note} /> : null}
      {kind === "receipt" ? (
        <ReceiptPaper
          company={company}
          number="RCT-STAMP"
          clientName="Customer"
          amountCents={totals.grandCents}
          words={words}
          method="cash"
          reference=""
          paidOn={day}
          invoiceNumber="INV-STAMP"
          status="issued"
        />
      ) : null}
      {kind === "cheque" ? <ChequeWait date={day} /> : null}
    </div>
  );
}

function ChequeWait({ date }: { date: string }) {
  return (
    <article className="document-sheet mx-auto grid max-w-3xl gap-4 rounded-2xl border border-line p-6 shadow-sm sm:p-8">
      <header>
        <h2 className="font-display text-2xl font-extrabold">Cheque — waiting for your extract</h2>
        <p className="mt-2 text-sm text-pretty">
          Send a clear photo of a company cheque, face up. If you also stamp the back, send that too. The layout will follow Family Bank’s lines, not a made-up cheque.
        </p>
      </header>
      <ul className="grid gap-2 text-sm">
        <li>Round seal: beside the signature. It must not cover the amount in words, the figures, or the numbers along the bottom.</li>
        <li>Dated signature stamp: not on the cheque. It goes on the payment voucher, dated the cheque date.</li>
        <li>The signature stays the one already in the stamp.</li>
      </ul>
      <CompanyAuthority date={date} caption="Payment voucher — for Touchline Branding Ltd" />
    </article>
  );
}
