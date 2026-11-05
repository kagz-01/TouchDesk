import { measureMilli } from "@/lib/touchline/calc";
import { formatKes, formatMilli, mulDivRound, todayNairobi } from "@/lib/touchline/money";
import type { Company, DeliveryNote, Division, DocLine, Invoice, Quotation } from "@/lib/touchline/types";
import { CompanyAuthority, CustomerStampBox } from "./stamps";

function logoFor(company: Company, division: Division) {
  if (division === "branding") return company.logoBranding || "/brand/branding-dark.png";
  return company.logoSignage || "/brand/signage-dark.png";
}

export function Letterhead({
  company,
  division,
  title,
  number,
}: {
  company: Company;
  division: Division;
  title: string;
  number: string;
}) {
  const uploaded = logoFor(company, division);
  return (
    <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-line/80 pb-5">
      <div>
        <div className="flex items-center gap-3">
          <img
            src={uploaded}
            alt={division === "signage" ? "Touchline Signage" : "Touchline Branding"}
            className="h-16 w-auto max-w-72 object-contain"
          />
        </div>
        <p className="mt-2 text-xs font-bold uppercase tracking-wider text-ink">{company.legalName}</p>
        <p className="text-xs text-muted leading-relaxed">
          {company.poBox}, {company.city}, {company.country}
        </p>
        <p className="text-xs text-muted">Tel: <span className="font-semibold text-ink">{company.phones}</span></p>
        <p className="text-xs text-muted">
          {company.email} · {company.website}
        </p>
        <p className="mt-1 text-xs font-bold tracking-wide text-action uppercase">{company.slogan}</p>
        <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted">
          {company.kraPin ? <p>KRA PIN: <span className="font-mono font-semibold text-ink">{company.kraPin}</span></p> : null}
          {company.vatNumber ? <p>VAT: <span className="font-mono font-semibold text-ink">{company.vatNumber}</span></p> : null}
        </div>
      </div>
      <div className="text-right">
        <span className="inline-block rounded-lg bg-action/10 px-3 py-1 font-display text-sm font-black uppercase tracking-widest text-action border border-action/20">
          {title}
        </span>
        <h1 className="mt-2 font-display text-2xl font-black tracking-tight text-ink sm:text-3xl">
          {number}
        </h1>
      </div>
    </header>
  );
}

function Meta({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <div className="rounded-xl border border-line/80 bg-background/30 p-3 text-sm shadow-2xs">
      {rows.filter((row) => row.value).map((row) => (
        <p key={row.label} className="flex justify-between gap-4 py-1 border-b border-line/30 last:border-b-0">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">{row.label}</span>
          <span className="text-right font-medium text-ink">{row.value}</span>
        </p>
      ))}
    </div>
  );
}

function money(cents: number) {
  return formatKes(cents);
}

export function QuotePaper({ company, quote, words, clientName }: { company: Company; quote: Quotation; words: string; clientName: string }) {
  const number = quote.revision > 1 ? `${quote.number} Rev ${quote.revision}` : quote.number || "DRAFT";
  return (
    <article className="document-sheet mx-auto max-w-4xl rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8">
      <Letterhead company={company} division={quote.division} title="QUOTATION" number={number} />
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <Meta rows={[
          { label: "Client", value: clientName },
          { label: "Project", value: quote.projectTitle },
          { label: "Reference", value: quote.clientRef },
          { label: "Tender", value: quote.tender ? "Yes" : "" },
        ]} />
        <Meta rows={[
          { label: "Date", value: quote.updatedAt?.slice(0, 10) || "" },
          { label: "Valid until", value: quote.validityUntil },
          { label: "Prepared by", value: quote.preparedBy },
          { label: "Prices", value: quote.vatMode === "inclusive" ? "VAT inclusive" : "VAT exclusive" },
        ]} />
      </div>
      <LineTable lines={quote.lines} vatMode={quote.vatMode} />
      <Totals
        discount={quote.totals.discountCents}
        vatMode={quote.vatMode}
        rows={[
          ["Subtotal", quote.totals.subtotalCents],
          ...(quote.totals.discountCents > 0
            ? [
                ["Discount", -quote.totals.discountCents] as [string, number],
                ["Net (after discount)", quote.totals.subtotalCents - quote.totals.discountCents] as [string, number],
              ]
            : []),
          [
            quote.vatMode === "inclusive"
              ? `Of which VAT (${company.vatRateBps / 100}%)`
              : `VAT ${company.vatRateBps / 100}%`,
            quote.totals.vatCents,
          ],
          ["Grand total", quote.totals.grandCents],
        ]}
        grand
      />
      <p className="mt-3 text-sm font-semibold text-ink">{words}</p>
      {quote.totals.byVat.exempt.netCents || quote.totals.byVat.zero.netCents ? (
        <p className="mt-1 text-xs text-muted">
          Zero-rated {money(quote.totals.byVat.zero.netCents)} · Exempt {money(quote.totals.byVat.exempt.netCents)}
        </p>
      ) : null}
      <section className="mt-5 text-sm">
        <h2 className="font-display text-xs font-bold uppercase tracking-wider text-muted">Terms &amp; Conditions</h2>
        <p className="mt-1 whitespace-pre-wrap text-pretty leading-relaxed text-ink/80">{quote.terms}</p>
      </section>
      <PaymentBlock company={company} />
      <CompanyAuthority date={quote.updatedAt} caption="For Touchline Branding Ltd" />
      <section className="mt-5 grid gap-3 rounded-xl border border-line bg-background/20 p-4 text-sm sm:grid-cols-2">
        <p className="sm:col-span-2 text-xs font-bold uppercase tracking-wider text-muted">Customer acceptance — signature and stamp</p>
        <p className="text-muted">Accepted by: <span className="text-ink">______________________________</span></p>
        <p className="text-muted">Date: <span className="text-ink">________________</span></p>
        <p className="text-muted">Signature: <span className="text-ink">______________________________</span></p>
        <p className="text-muted">LPO No.: <span className="text-ink">________________</span></p>
        <CustomerStampBox />
      </section>
      <Footer company={company} />
    </article>
  );
}

export function InvoicePaper({ company, invoice, words }: { company: Company; invoice: Invoice; words: string }) {
  const title = invoice.kind === "proforma" ? "PROFORMA INVOICE" : "TAX INVOICE";
  return (
    <article className="document-sheet mx-auto max-w-4xl rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8">
      <Letterhead company={company} division={invoice.division} title={title} number={invoice.number || "DRAFT"} />
      {!company.kraPin && invoice.kind !== "proforma" ? (
        <p className="mt-3 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-400">
          ⚠️ KRA PIN is not on file yet. Add it in Settings before this is used as an official tax invoice.
        </p>
      ) : null}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <Meta rows={[
          { label: "Client", value: invoice.clientName || "" },
          { label: "Project", value: invoice.projectTitle },
          { label: "LPO", value: invoice.lpoNumber },
          { label: "Quotation", value: invoice.quoteNumber || "" },
        ]} />
        <Meta rows={[
          { label: "Invoice Date", value: invoice.docDate },
          { label: "Due Date", value: invoice.dueDate },
          { label: "Invoice Kind", value: invoice.kind.toUpperCase() },
          { label: "Prices", value: invoice.vatMode === "inclusive" ? "VAT inclusive" : "VAT exclusive" },
        ]} />
      </div>
      <LineTable lines={invoice.lines} vatMode={invoice.vatMode} />
      <Totals
        discount={invoice.totals.discountCents}
        vatMode={invoice.vatMode}
        rows={[
          ["Subtotal", invoice.totals.subtotalCents],
          ...(invoice.totals.discountCents > 0
            ? [
                ["Discount", -invoice.totals.discountCents] as [string, number],
                ["Net (after discount)", invoice.totals.subtotalCents - invoice.totals.discountCents] as [string, number],
              ]
            : []),
          [
            invoice.vatMode === "inclusive"
              ? `Of which VAT (${company.vatRateBps / 100}%)`
              : `VAT ${company.vatRateBps / 100}%`,
            invoice.totals.vatCents,
          ],
          ["Grand total", invoice.totals.grandCents],
          ...(invoice.totals.withholdingCents + invoice.totals.withholdingVatCents > 0
            ? [["Withholding tax", -(invoice.totals.withholdingCents + invoice.totals.withholdingVatCents)] as [string, number]]
            : []),
          ...((invoice.paidCents ?? 0) > 0
            ? [["Paid to date", -(invoice.paidCents ?? 0)] as [string, number]]
            : []),
          ...(((invoice.creditedCents ?? 0) > 0)
            ? [["Credits / Adjustments", -(invoice.creditedCents ?? 0)] as [string, number]]
            : []),
          ["Balance due", invoice.balanceCents ?? invoice.totals.balanceCents],
        ]}
        grand
      />
      <div className="mt-3 rounded-xl border border-line/60 bg-background/40 p-3">
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Amount in Words</span>
        <p className="text-sm font-bold text-ink">{words}</p>
      </div>
      {invoice.etimsControl ? (
        <div className="mt-4 flex items-center gap-4 rounded-xl border border-line bg-background/30 p-3">
          {invoice.etimsQr ? <img src={invoice.etimsQr} alt="eTIMS QR" className="h-24 w-24 rounded border border-line" /> : null}
          <div className="text-sm">
            <p className="font-bold text-ink">eTIMS {invoice.etimsProvider === "mock" ? "(mock verification)" : "Verified"}</p>
            <p className="text-xs text-muted font-mono mt-0.5">Control number: {invoice.etimsControl}</p>
          </div>
        </div>
      ) : null}
      <section className="mt-5 text-sm">
        <h2 className="font-display text-xs font-bold uppercase tracking-wider text-muted">Payment Terms</h2>
        <p className="mt-1 whitespace-pre-wrap leading-relaxed text-ink/80">{invoice.terms}</p>
      </section>
      <PaymentBlock company={company} />
      <CompanyAuthority date={invoice.docDate} />
      <Footer company={company} />
    </article>
  );
}

export function StatementPaper({ company, clientName, invoices }: { company: Company; clientName: string; invoices: Invoice[] }) {
  const invoiced = invoices.reduce((sum, row) => sum + row.totals.grandCents, 0);
  const paid = invoices.reduce((sum, row) => sum + (row.paidCents ?? 0), 0);
  const balance = invoices.reduce((sum, row) => sum + (row.balanceCents ?? 0), 0);
  return (
    <article className="document-sheet mx-auto max-w-4xl rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8">
      <Letterhead company={company} division="branding" title="ACCOUNT STATEMENT" number={todayNairobi()} />
      <div className="mt-4">
        <Meta rows={[{ label: "Client", value: clientName }, { label: "As at", value: todayNairobi() }]} />
      </div>
      {invoices.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No invoices yet for this client.</p>
      ) : (
        <table className="mt-4 w-full border-collapse text-sm">
          <thead>
            <tr className="border border-line bg-paper text-left">
              <th className="border border-line px-2 py-2">Invoice</th>
              <th className="border border-line px-2 py-2">Date</th>
              <th className="border border-line px-2 py-2">Project</th>
              <th className="border border-line px-2 py-2 text-right">Amount KES</th>
              <th className="border border-line px-2 py-2 text-right">Paid KES</th>
              <th className="border border-line px-2 py-2 text-right">Balance KES</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((row) => (
              <tr key={row.id}>
                <td className="border border-line px-2 py-2">{row.number || "Draft"}</td>
                <td className="border border-line px-2 py-2">{row.docDate}</td>
                <td className="border border-line px-2 py-2">{row.projectTitle}</td>
                <td className="border border-line px-2 py-2 text-right tabular-nums">{money(row.totals.grandCents)}</td>
                <td className="border border-line px-2 py-2 text-right tabular-nums">{money(row.paidCents ?? 0)}</td>
                <td className="border border-line px-2 py-2 text-right tabular-nums">{money(row.balanceCents ?? 0)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border border-line font-semibold">
              <td className="border border-line px-2 py-2" colSpan={3}>Totals</td>
              <td className="border border-line px-2 py-2 text-right tabular-nums">{money(invoiced)}</td>
              <td className="border border-line px-2 py-2 text-right tabular-nums">{money(paid)}</td>
              <td className="border border-line px-2 py-2 text-right tabular-nums">{money(balance)}</td>
            </tr>
          </tfoot>
        </table>
      )}
      <Footer company={company} />
    </article>
  );
}

export function DeliveryPaper({ company, note }: { company: Company; note: DeliveryNote }) {
  return (
    <article className="document-sheet mx-auto max-w-4xl rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8">
      <Letterhead company={company} division={note.division} title="DELIVERY NOTE" number={note.number || "DRAFT"} />
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <Meta rows={[
          { label: "Client", value: note.clientName || "" },
          { label: "Deliver to", value: note.deliveryAddress },
          { label: "Recipient", value: note.recipientName },
          { label: "LPO", value: note.lpoNumber },
        ]} />
        <Meta rows={[
          { label: "Date", value: note.docDate },
          { label: "Status", value: note.status },
          { label: "Invoice", value: note.invoiceNumber },
        ]} />
      </div>
      <table className="mt-5 w-full border-collapse text-sm">
        <thead>
          <tr className="bg-background/40">
            <th className="border border-line px-3 py-2 text-left font-display text-xs uppercase tracking-wide">No.</th>
            <th className="border border-line px-3 py-2 text-left font-display text-xs uppercase tracking-wide">Item &amp; Description</th>
            <th className="border border-line px-3 py-2 text-right font-display text-xs uppercase tracking-wide">Delivered</th>
            <th className="border border-line px-3 py-2 text-right font-display text-xs uppercase tracking-wide">Ordered</th>
          </tr>
        </thead>
        <tbody>
          {note.lines.map((line, index) => (
            <tr key={line.id}>
              <td className="border border-line px-3 py-2.5 text-muted">{index + 1}</td>
              <td className="border border-line px-3 py-2.5 font-medium">{line.description}</td>
              <td className="border border-line px-3 py-2.5 text-right font-bold tabular-nums text-action">{formatMilli(line.qtyMilli)}</td>
              <td className="border border-line px-3 py-2.5 text-right tabular-nums text-muted">{formatMilli(line.orderedMilli)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-5 grid gap-4 rounded-xl border border-line bg-background/20 p-4 text-sm sm:grid-cols-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Customer Acknowledgement</p>
          <p className="mt-2 text-xs text-muted">Goods/services received in good condition.</p>
          <p className="mt-2 text-muted">Received by: <strong className="text-ink">{note.signedName || "____________________"}</strong></p>
          <p className="mt-1 text-muted">Date: <strong className="text-ink">{note.signedAt || "__________"}</strong></p>
          {note.signatureData ? (
            <div className="mt-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Digital Signature</span>
              <img src={note.signatureData} alt="Client signature" className="mt-1 h-20 rounded border border-line bg-white p-1" />
            </div>
          ) : null}
        </div>
        <div className="flex flex-col justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted">Official Stamp</p>
            <CustomerStampBox />
          </div>
        </div>
      </div>
      <p className="mt-3 text-xs font-semibold text-muted">E&amp;OE</p>
      <Footer company={company} />
    </article>
  );
}

export function ReceiptPaper({
  company,
  number,
  clientName,
  amountCents,
  words,
  method,
  reference,
  paidOn,
  invoiceNumber,
  status,
}: {
  company: Company;
  number: string;
  clientName: string;
  amountCents: number;
  words: string;
  method: string;
  reference: string;
  paidOn: string;
  invoiceNumber: string;
  status: string;
}) {
  return (
    <article className="document-sheet mx-auto max-w-3xl rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8">
      <Letterhead
        company={company}
        division="branding"
        title="OFFICIAL RECEIPT"
        number={status === "void" ? `${number} (VOID)` : number}
      />
      <div className="mt-5 rounded-2xl border border-line bg-background/30 p-5 grid gap-3 text-sm">
        <div className="flex flex-wrap justify-between items-baseline gap-2 border-b border-line/40 pb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-muted">Received From</span>
          <span className="text-base font-extrabold text-ink">{clientName}</span>
        </div>
        <div className="flex flex-wrap justify-between items-baseline gap-2 border-b border-line/40 pb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-muted">Amount Received</span>
          <span className="font-display text-2xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
            KES {money(amountCents)}
          </span>
        </div>
        <div className="border-b border-line/40 pb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-muted block mb-0.5">The Sum Of</span>
          <span className="font-semibold text-ink leading-relaxed">{words}</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-3 pt-1 text-xs">
          <div>
            <span className="text-muted block">Payment Method</span>
            <span className="font-bold uppercase text-ink">{method}</span>
          </div>
          <div>
            <span className="text-muted block">Transaction Ref</span>
            <span className="font-mono font-bold text-ink">{reference || "—"}</span>
          </div>
          <div>
            <span className="text-muted block">Date Paid</span>
            <span className="font-bold text-ink">{paidOn}</span>
          </div>
        </div>
        {invoiceNumber ? (
          <p className="mt-1 text-xs text-muted border-t border-line/30 pt-2">
            Applied against invoice: <strong className="text-ink">{invoiceNumber}</strong>
          </p>
        ) : null}
      </div>
      <CompanyAuthority date={paidOn} caption="Authorized Signature &amp; Stamp — Touchline Branding Ltd" />
      <Footer company={company} />
    </article>
  );
}

function LineTable({ lines, vatMode }: { lines: DocLine[]; vatMode: string }) {
  return (
    <table className="mt-5 w-full border-collapse text-sm">
      <thead>
        <tr className="bg-background/40">
          {["No.", "Description & Spec", "Qty", "Unit", vatMode === "inclusive" ? "Price (incl)" : "Unit Price", "Total"].map((head) => (
            <th key={head} className="border border-line px-3 py-2 text-left font-display text-xs uppercase tracking-wide text-ink">
              {head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {lines.map((line, index) => {
          const amount = mulDivRound(measureMilli(line), line.unitPriceCents, 1000) + line.setupFeeCents;
          return (
            <tr key={line.id} className="hover:bg-background/20 transition-colors">
              <td className="border border-line px-3 py-2.5 text-muted">{index + 1}</td>
              <td className="border border-line px-3 py-2.5">
                <span className="font-semibold text-ink">{line.description}</span>
                {line.spec ? <span className="block text-xs text-muted mt-0.5">{line.spec}</span> : null}
                {line.optional ? <span className="block text-xs font-semibold text-amber-600">Optional — not in total</span> : null}
                {line.optionGroup ? <span className="block text-xs text-action font-semibold">Option {line.optionGroup}</span> : null}
                {line.siteName ? <span className="block text-xs text-muted font-medium">📍 {line.siteName}</span> : null}
              </td>
              <td className="border border-line px-3 py-2.5 tabular-nums">
                {line.pricingType === "sqm"
                  ? `${formatMilli(line.qtyMilli)} (${line.widthMm}×${line.heightMm} mm)`
                  : formatMilli(line.qtyMilli)}
              </td>
              <td className="border border-line px-3 py-2.5 text-muted">{line.unit}</td>
              <td className="border border-line px-3 py-2.5 text-right tabular-nums font-medium">{money(line.unitPriceCents)}</td>
              <td className="border border-line px-3 py-2.5 text-right tabular-nums font-bold text-ink">{money(amount)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Totals({
  rows,
  grand,
  discount: _discount,
  vatMode: _vatMode,
}: {
  rows: [string, number][];
  grand?: boolean;
  discount?: number;
  vatMode?: string;
}) {
  return (
    <div className="mt-5 ml-auto w-full max-w-sm rounded-xl border border-line bg-background/20 p-3 text-sm">
      {rows.map(([label, value], index) => {
        const isGrand = label.toLowerCase().includes("grand");
        const isBalance = label.toLowerCase().includes("balance");
        const isDeduction = value < 0;
        const isOFWhich = label.toLowerCase().startsWith("of which");
        return (
          <p
            key={label}
            className={[
              "flex justify-between gap-4 py-1",
              index > 0 ? "border-t border-line/40" : "",
              isGrand && grand ? "font-display text-base font-black text-ink py-2" : "",
              isBalance && value > 0 ? "text-amber-700 dark:text-amber-400 font-bold" : "",
              isOFWhich ? "text-muted/70" : "",
            ].join(" ")}
          >
            <span className={isGrand && grand ? "text-ink" : "text-muted"}>
              {isOFWhich ? <em>{label}</em> : label}
            </span>
            <span
              className={[
                "tabular-nums font-semibold",
                isDeduction ? "text-emerald-700" : "",
              ].join(" ")}
            >
              {isDeduction ? `− ${money(Math.abs(value))}` : money(value)}
            </span>
          </p>
        );
      })}
    </div>
  );
}

function PaymentBlock({ company }: { company: Company }) {
  return (
    <section className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
      <div className="rounded-xl border border-line/80 bg-background/30 p-3.5 shadow-2xs">
        <h2 className="font-display text-xs font-bold uppercase tracking-wider text-action flex items-center gap-1.5">
          🏛️ Bank Details
        </h2>
        <p className="mt-1 font-semibold text-ink">{company.bankName} · {company.bankBranch}</p>
        <p className="text-xs text-muted">{company.bankPoBox}</p>
        <p className="text-xs text-muted">A/C Name: <span className="font-medium text-ink">{company.bankAccountName}</span></p>
        <p className="text-xs font-mono font-bold text-ink mt-0.5">A/C No: {company.bankAccountNumber}</p>
        <p className="text-xs text-muted">Bank Code: {company.bankCode}</p>
      </div>
      <div className="rounded-xl border border-line/80 bg-background/30 p-3.5 shadow-2xs">
        <h2 className="font-display text-xs font-bold uppercase tracking-wider text-emerald-600 flex items-center gap-1.5">
          📱 M-Pesa Lipa Na M-Pesa
        </h2>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-xs text-muted">Paybill:</span>
          <span className="font-mono text-base font-black text-ink">{company.mpesaPaybill}</span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-xs text-muted">Account:</span>
          <span className="font-mono font-bold text-ink">{company.mpesaAccount}</span>
        </div>
        <p className="text-xs text-muted mt-0.5">{company.mpesaBusinessName}</p>
        {company.mpesaContact ? <p className="text-xs text-muted">Helpdesk: {company.mpesaContact}</p> : null}
      </div>
    </section>
  );
}

function Footer({ company }: { company: Company }) {
  return (
    <footer className="mt-6 border-t border-line/80 pt-3 text-center text-xs text-muted">
      <span className="font-semibold text-ink">{company.legalName}</span> · {company.slogan} · {company.website} · {company.phones}
    </footer>
  );
}
