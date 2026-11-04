import { measureMilli } from "@/lib/touchline/calc";
import { formatKes, formatMilli, mulDivRound, todayNairobi } from "@/lib/touchline/money";
import type { Company, DeliveryNote, Division, DocLine, Invoice, Quotation } from "@/lib/touchline/types";
import { CompanyAuthority, CustomerStampBox } from "./stamps";

function logoFor(company: Company, division: Division) {
  if (division === "branding") return company.logoBranding || "/brand/branding-dark.png";
  return company.logoSignage || "";
}

export function Letterhead({ company, division, title, number }: { company: Company; division: Division; title: string; number: string }) {
  const uploaded = logoFor(company, division);
  return (
    <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
      <div>
        {division === "signage" && !uploaded ? (
          <div className="flex items-end gap-2">
            <img src="/brand/touchline-dark.png" alt="Touchline" className="h-12 w-auto max-w-64 object-contain" />
            <span className="font-script text-5xl leading-none text-gold">Signage</span>
          </div>
        ) : (
          <img src={uploaded || "/brand/branding-dark.png"} alt={division === "signage" ? "Touchline Signage" : "Touchline Branding"} className="h-16 w-auto max-w-72 object-contain" />
        )}
        <p className="mt-2 text-xs font-semibold uppercase tracking-widest">{company.legalName}</p>
        <p className="text-xs text-muted">{company.poBox}, {company.city}, {company.country}</p>
        <p className="text-xs text-muted">Tel: {company.phones}</p>
        <p className="text-xs text-muted">{company.email} · {company.website}</p>
        <p className="mt-1 text-xs font-semibold tracking-wide">{company.slogan}</p>
        {company.kraPin ? <p className="text-xs">KRA PIN: {company.kraPin}</p> : null}
        {company.vatNumber ? <p className="text-xs">VAT: {company.vatNumber}</p> : null}
      </div>
      <div className="text-right">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">{title}</h1>
        <p className="mt-1 font-display text-lg">{number}</p>
      </div>
    </header>
  );
}

function Meta({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <div className="rounded-xl border border-line p-3 text-sm">
      {rows.filter((row) => row.value).map((row) => (
        <p key={row.label} className="flex justify-between gap-4 py-0.5">
          <span className="text-muted">{row.label}</span>
          <span className="text-right font-medium">{row.value}</span>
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
    <article className="document-sheet mx-auto max-w-4xl rounded-2xl border border-line p-6 shadow-sm sm:p-8">
      <Letterhead company={company} division={quote.division} title="QUOTATION" number={number} />
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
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
      <Totals rows={[
        ["Subtotal", quote.totals.subtotalCents],
        ["Discount", quote.totals.discountCents],
        ["Taxable amount", quote.totals.taxableNetCents],
        [`VAT ${company.vatRateBps / 100}%`, quote.totals.vatCents],
        ["Grand total", quote.totals.grandCents],
      ]} grand />
      <p className="mt-3 text-sm font-medium">{words}</p>
      {quote.totals.byVat.exempt.netCents || quote.totals.byVat.zero.netCents ? (
        <p className="mt-1 text-xs text-muted">
          Zero-rated {money(quote.totals.byVat.zero.netCents)} · Exempt {money(quote.totals.byVat.exempt.netCents)}
        </p>
      ) : null}
      <section className="mt-4 text-sm">
        <h2 className="font-display text-sm font-bold uppercase tracking-wide">Terms</h2>
        <p className="whitespace-pre-wrap text-pretty">{quote.terms}</p>
      </section>
      <PaymentBlock company={company} />
      <CompanyAuthority date={quote.updatedAt} caption="For Touchline Branding Ltd" />
      <section className="mt-4 grid gap-3 rounded-xl border border-line p-3 text-sm sm:grid-cols-2">
        <p className="sm:col-span-2 text-xs font-semibold uppercase tracking-wide text-muted">Customer acceptance — their signature and stamp, not ours</p>
        <p>Accepted by ______________________________</p>
        <p>Date ________________</p>
        <p>Signature ______________________________</p>
        <p>LPO No. ________________</p>
        <CustomerStampBox />
      </section>
      <Footer company={company} />
    </article>
  );
}

export function InvoicePaper({ company, invoice, words }: { company: Company; invoice: Invoice; words: string }) {
  const title = invoice.kind === "proforma" ? "PROFORMA INVOICE" : "TAX INVOICE";
  return (
    <article className="document-sheet mx-auto max-w-4xl rounded-2xl border border-line p-6 shadow-sm sm:p-8">
      <Letterhead company={company} division={invoice.division} title={title} number={invoice.number || "DRAFT"} />
      {!company.kraPin && invoice.kind !== "proforma" ? (
        <p className="mt-3 rounded-lg border border-line bg-paper px-3 py-2 text-xs">KRA PIN is not on file yet. Add it in Settings before this is used as a tax invoice.</p>
      ) : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Meta rows={[
          { label: "Client", value: invoice.clientName || "" },
          { label: "Project", value: invoice.projectTitle },
          { label: "LPO", value: invoice.lpoNumber },
          { label: "Quotation", value: invoice.quoteNumber || "" },
        ]} />
        <Meta rows={[
          { label: "Date", value: invoice.docDate },
          { label: "Due", value: invoice.dueDate },
          { label: "Kind", value: invoice.kind },
          { label: "Prices", value: invoice.vatMode === "inclusive" ? "VAT inclusive" : "VAT exclusive" },
        ]} />
      </div>
      <LineTable lines={invoice.lines} vatMode={invoice.vatMode} />
      <Totals rows={[
        ["Subtotal", invoice.totals.subtotalCents],
        ["Discount", invoice.totals.discountCents],
        ["Taxable amount", invoice.totals.taxableNetCents],
        [`VAT ${company.vatRateBps / 100}%`, invoice.totals.vatCents],
        ["Grand total", invoice.totals.grandCents],
        ["Withholding", invoice.totals.withholdingCents + invoice.totals.withholdingVatCents],
        ["Paid", invoice.paidCents ?? 0],
        ["Credits", invoice.creditedCents ?? 0],
        ["Balance due", invoice.balanceCents ?? invoice.totals.balanceCents],
      ]} grand />
      <p className="mt-3 text-sm font-medium">{words}</p>
      {invoice.etimsControl ? (
        <div className="mt-4 flex items-center gap-4 rounded-xl border border-line p-3">
          {invoice.etimsQr ? <img src={invoice.etimsQr} alt="eTIMS QR" className="h-24 w-24" /> : null}
          <div className="text-sm">
            <p className="font-semibold">eTIMS {invoice.etimsProvider === "mock" ? "(mock — not a KRA invoice yet)" : ""}</p>
            <p>Control number: {invoice.etimsControl}</p>
          </div>
        </div>
      ) : null}
      <section className="mt-4 text-sm whitespace-pre-wrap">{invoice.terms}</section>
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
    <article className="document-sheet mx-auto max-w-4xl rounded-2xl border border-line p-6 shadow-sm sm:p-8">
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
    <article className="document-sheet landscape-sheet mx-auto max-w-5xl rounded-2xl border border-line p-6 shadow-sm">
      <Letterhead company={company} division={note.division} title="DELIVERY NOTE" number={note.number} />
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Meta rows={[{ label: "M/s", value: note.clientName || note.recipientName }, { label: "Deliver to", value: note.deliveryAddress }]} />
        <Meta rows={[{ label: "Date", value: note.docDate }, { label: "L.P.O No.", value: note.lpoNumber }, { label: "Inv. No.", value: note.invoiceNumber }]} />
      </div>
      <p className="mt-3 text-sm">Please receive the undermentioned goods in good order and condition.</p>
      <table className="mt-3 w-full border-collapse text-sm">
        <thead>
          <tr className="border border-line">
            <th className="w-28 border border-line px-2 py-2 text-left">Quantity</th>
            <th className="border border-line px-2 py-2 text-left">Description</th>
          </tr>
        </thead>
        <tbody>
          {note.lines.map((line) => (
            <tr key={line.id}>
              <td className="border border-line px-2 py-2 tabular-nums">{formatMilli(line.qtyMilli)}</td>
              <td className="border border-line px-2 py-2">{line.description}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
        <CompanyAuthority date={note.docDate} caption="Released by Touchline" />
        <div className="grid content-start gap-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Received by the customer</p>
          <p>Name: {note.signedName || "____________________"}</p>
          <p>Signature: {note.signatureData ? <img src={note.signatureData} alt="Customer signature" className="mt-1 h-16" /> : "____________________"}</p>
          <CustomerStampBox />
        </div>
      </div>
      <p className="mt-3 text-xs font-semibold">E&OE</p>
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
    <article className="document-sheet mx-auto max-w-3xl rounded-2xl border border-line p-6 shadow-sm sm:p-8">
      <Letterhead company={company} division="branding" title="RECEIPT" number={status === "void" ? `${number} VOID` : number} />
      <div className="mt-4 grid gap-2 text-sm">
        <p>Received from <strong>{clientName}</strong></p>
        <p>The sum of <strong>{words}</strong></p>
        <p>Amount: <strong>KES {money(amountCents)}</strong></p>
        <p>Method: {method} {reference ? `· ${reference}` : ""}</p>
        <p>Date: {paidOn}</p>
        <p>For invoice: {invoiceNumber || "—"}</p>
      </div>
      <CompanyAuthority date={paidOn} caption="Received for Touchline Branding Ltd" />
      <Footer company={company} />
    </article>
  );
}

function LineTable({ lines, vatMode }: { lines: DocLine[]; vatMode: string }) {
  return (
    <table className="mt-4 w-full border-collapse text-sm">
      <thead>
        <tr>
          {["No.", "Description", "Qty", "Unit", vatMode === "inclusive" ? "Price incl." : "Unit price", "Total"].map((head) => (
            <th key={head} className="border border-line px-2 py-2 text-left font-display text-xs uppercase tracking-wide">{head}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {lines.map((line, index) => {
          const amount = mulDivRound(measureMilli(line), line.unitPriceCents, 1000) + line.setupFeeCents;
          return (
            <tr key={line.id}>
              <td className="border border-line px-2 py-2">{index + 1}</td>
              <td className="border border-line px-2 py-2">
                {line.description}
                {line.spec ? <span className="block text-xs text-muted">{line.spec}</span> : null}
                {line.optional ? <span className="block text-xs">Optional — not in total</span> : null}
                {line.optionGroup ? <span className="block text-xs">Option {line.optionGroup}</span> : null}
                {line.siteName ? <span className="block text-xs">{line.siteName}</span> : null}
              </td>
              <td className="border border-line px-2 py-2 tabular-nums">{line.pricingType === "sqm" ? `${formatMilli(line.qtyMilli)} · ${line.widthMm}×${line.heightMm} mm` : formatMilli(line.qtyMilli)}</td>
              <td className="border border-line px-2 py-2">{line.unit}</td>
              <td className="border border-line px-2 py-2 text-right tabular-nums">{money(line.unitPriceCents)}</td>
              <td className="border border-line px-2 py-2 text-right tabular-nums">{money(amount)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Totals({ rows, grand }: { rows: [string, number][]; grand?: boolean }) {
  return (
    <div className="mt-4 ml-auto w-full max-w-sm text-sm">
      {rows.map(([label, value], index) => (
        <p key={label} className={`flex justify-between gap-4 border-t border-line py-1 ${grand && index === rows.length - 1 ? "font-display text-base font-bold" : ""}`}>
          <span>{label}</span>
          <span className="tabular-nums">{money(value)}</span>
        </p>
      ))}
    </div>
  );
}

function PaymentBlock({ company }: { company: Company }) {
  return (
    <section className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
      <div className="rounded-xl border border-line p-3">
        <h2 className="font-display text-xs font-bold uppercase tracking-wide">Bank</h2>
        <p>{company.bankName} · {company.bankBranch}</p>
        <p>{company.bankPoBox}</p>
        <p>{company.bankAccountName}</p>
        <p>Account {company.bankAccountNumber}</p>
        <p>Bank code {company.bankCode}</p>
      </div>
      <div className="rounded-xl border border-line p-3">
        <h2 className="font-display text-xs font-bold uppercase tracking-wide">M-Pesa Lipa na Family</h2>
        <p>Paybill {company.mpesaPaybill}</p>
        <p>Account {company.mpesaAccount}</p>
        <p>{company.mpesaBusinessName}</p>
        {company.mpesaContact ? <p>Contact centre {company.mpesaContact}</p> : null}
      </div>
    </section>
  );
}

function Footer({ company }: { company: Company }) {
  return (
    <footer className="mt-6 border-t border-line pt-2 text-center text-xs">
      {company.slogan} · {company.website} · {company.phones}
    </footer>
  );
}
