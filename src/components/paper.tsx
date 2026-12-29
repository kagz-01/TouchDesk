import React from "react";
import { measureMilli } from "@/lib/touchline/calc";
import { formatCurrency, formatMilli, mulDivRound, todayNairobi } from "@/lib/touchline/money";
import type { Company, DeliveryNote, Division, DocLine, Invoice, JobCard, Quotation, RateCard, StatementLedgerEntry, StatementSummary } from "@/lib/touchline/types";
import { CompanyAuthority, CustomerStampBox } from "./stamps";
import { divisionDisplayName } from "@/lib/touchline/division-labels";
import {
  customerVisibleBreakdownItems,
  quotationPriceModeLabel,
  quotationSignoffRows,
} from "@/lib/touchline/quote-document";

function logoFor(company: Company, division: Division) {
  if (division === "branding") {
    return company.logoBranding || company.logoCompany || "/brand/branding-dark.png";
  }
  return company.logoSignage || company.logoCompany || "/brand/signage-dark.png";
}

export function Letterhead({
  company,
  division,
  title,
  number,
  status,
}: {
  company: Company;
  division: Division;
  title: string;
  number: string;
  status?: string;
}) {
  const uploaded = logoFor(company, division);
  return (
    <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-line/80 pb-5">
      <div>
        <div className="flex items-center gap-3">
          <img
            src={uploaded}
            alt={divisionDisplayName(division, company)}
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
        <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted">
          {divisionDisplayName(division, company)}
        </p>
        <span className="inline-block rounded-lg bg-[#c4962c] px-4 py-1.5 font-display text-xs sm:text-sm font-black uppercase tracking-widest text-[#1c1914] shadow-xs">
          {title}
        </span>
        <h1 className="mt-2 font-display text-2xl font-black tracking-tight text-ink sm:text-3xl">
          {number}
        </h1>
        {status && (
          <p className="mt-1 text-xs font-bold uppercase tracking-wider text-muted">{status}</p>
        )}
      </div>
    </header>
  );
}

export function Meta({ rows }: { rows: { label: string; value: string }[] }) {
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

function money(cents: number, company?: Pick<Company, "currencyCode" | "currencySymbol">) {
  return formatCurrency(cents, company?.currencyCode, company?.currencySymbol);
}

export interface DocumentPrintOptions {
  showTerms?: boolean;
  showBankDetails?: boolean;
  showAuthorityStamp?: boolean;
  showCustomerStamp?: boolean;
  showItemSpecs?: boolean;
  showPreparedBy?: boolean;
  showApprovedBy?: boolean;
  showUnitPrice?: boolean;
  showLineTotal?: boolean;
  preparedBy?: string;
  approvedByName?: string;
}

export type QuotePrintOptions = DocumentPrintOptions;

export function QuotePaper({
  company,
  quote,
  words,
  clientName,
  printOptions,
}: {
  company: Company;
  quote: Quotation;
  words: string;
  clientName: string;
  printOptions?: DocumentPrintOptions;
}) {
  const opts: Required<DocumentPrintOptions> = {
    showTerms: printOptions?.showTerms ?? true,
    showBankDetails: printOptions?.showBankDetails ?? true,
    showAuthorityStamp: printOptions?.showAuthorityStamp ?? true,
    showCustomerStamp: printOptions?.showCustomerStamp ?? true,
    showItemSpecs: printOptions?.showItemSpecs ?? true,
    showPreparedBy: printOptions?.showPreparedBy ?? true,
    showApprovedBy: printOptions?.showApprovedBy ?? true,
    showUnitPrice: printOptions?.showUnitPrice ?? quote.showUnitPrice ?? true,
    showLineTotal: printOptions?.showLineTotal ?? quote.showLineTotal ?? true,
    preparedBy: printOptions?.preparedBy ?? quote.preparedBy,
    approvedByName: printOptions?.approvedByName ?? quote.approvedByName,
  };
  const hidePriceLabels = !opts.showUnitPrice && !opts.showLineTotal;
  const number = quote.revision > 1 ? `${quote.number} Rev ${quote.revision}` : quote.number || "DRAFT";
  const acceptedDate = quote.acceptedAt
    ? new Date(quote.acceptedAt).toLocaleDateString("en-KE", { timeZone: "Africa/Nairobi" })
    : "";
  return (
    <article className="document-sheet mx-auto max-w-4xl rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8">
      <Letterhead company={company} division={quote.division} title="QUOTATION" number={number} />
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="flex items-start justify-between gap-3 rounded-xl border border-line bg-paper/30 p-3.5">
          <Meta rows={[
            { label: "Client", value: clientName },
            { label: "Project", value: quote.projectTitle },
            { label: "Reference", value: quote.clientRef },
            { label: "Tender", value: quote.tender ? "Yes" : "" },
          ]} />
          {quote.clientLogoUrl && quote.showClientLogo !== false && (
            <div className="flex flex-col items-center justify-center shrink-0 p-1.5 bg-white rounded-lg border border-line shadow-2xs">
              <img
                src={quote.clientLogoUrl}
                alt={clientName}
                className="max-h-12 max-w-28 object-contain"
              />
              <span className="text-[9px] font-mono font-bold text-neutral-500 uppercase tracking-wider mt-0.5">Client</span>
            </div>
          )}
        </div>
        <div className="rounded-xl border border-line bg-paper/30 p-3.5">
          <Meta rows={[
            { label: "Date", value: quote.updatedAt?.slice(0, 10) || "" },
            { label: "Valid until", value: quote.validityUntil },
            ...quotationSignoffRows(opts.preparedBy, opts.approvedByName).filter(({ label }) =>
              label === "Prepared by" ? opts.showPreparedBy : opts.showApprovedBy,
            ),
            ...(hidePriceLabels ? [] : [{ label: "Prices", value: quotationPriceModeLabel(quote.vatMode) }]),
          ]} />
        </div>
      </div>
      <LineTable
        lines={quote.lines}
        vatMode={quote.vatMode}
        breakdownDisplayMode={quote.breakdownDisplayMode}
        showItemSpecs={opts.showItemSpecs}
        showUnitPrice={opts.showUnitPrice}
        showLineTotal={opts.showLineTotal}
        currencyCode={company.currencyCode}
        currencySymbol={company.currencySymbol}
      />
      {opts.showLineTotal && <Totals
        discount={quote.totals.discountCents}
        vatMode={quote.vatMode}
        currencyCode={company.currencyCode}
        currencySymbol={company.currencySymbol}
        rows={[
          ["Subtotal", quote.totals.subtotalCents],
          ...(quote.totals.discountCents > 0
            ? [
                ["Discount", -quote.totals.discountCents] as [string, number],
                ["Net (after discount)", quote.totals.subtotalCents - quote.totals.discountCents] as [string, number],
              ]
            : []),
          ...(quote.vatMode !== "exempt"
            ? [
                [
                  quote.vatMode === "inclusive"
                    ? `Of which VAT (${company.vatRateBps / 100}%)`
                    : `VAT ${company.vatRateBps / 100}%`,
                  quote.totals.vatCents,
                ] as [string, number],
              ]
            : []),
          ["Grand total", quote.totals.grandCents],
        ]}
        grand
      />}
      {opts.showLineTotal && <p className="mt-3 text-sm font-semibold text-ink">{words}</p>}
      {opts.showLineTotal && (quote.totals.byVat.exempt.netCents || quote.totals.byVat.zero.netCents) ? (
        <p className="mt-1 text-xs text-muted">
          Zero-rated {money(quote.totals.byVat.zero.netCents, company)} · Exempt {money(quote.totals.byVat.exempt.netCents, company)}
        </p>
      ) : null}
      {opts.showTerms && (
        <section className="mt-5 text-sm">
          <h2 className="font-display text-xs font-bold uppercase tracking-wider text-muted">Terms &amp; Conditions</h2>
          <p className="mt-1 whitespace-pre-wrap text-pretty leading-relaxed text-ink/80">{quote.terms}</p>
        </section>
      )}
      {opts.showBankDetails && <PaymentBlock company={company} />}
      {/* Push authority stamp + customer acceptance onto a new print page if content is long */}
      <div className="doc-stamps-block">
        {opts.showAuthorityStamp && (
          <CompanyAuthority date={quote.updatedAt} caption="For Touchline Branding Ltd" />
        )}
        {opts.showCustomerStamp && (
          <section className="print-avoid-break mt-5 grid gap-3 rounded-xl border border-line bg-background/20 p-4 text-sm sm:grid-cols-2">
            <p className="sm:col-span-2 text-xs font-bold uppercase tracking-wider text-muted">Customer acceptance — signature and stamp</p>
            <p className="text-muted">Accepted by: <span className="text-ink">{quote.acceptedBy || "______________________________"}</span></p>
            <p className="text-muted">Date: <span className="text-ink">{acceptedDate || "________________"}</span></p>
            <div className="text-muted">
              Signature:
              {quote.acceptedSignature ? (
                <div className="mt-1 flex h-16 items-center">
                  <img src={quote.acceptedSignature} alt="Customer signature" className="max-h-full max-w-56 object-contain" />
                </div>
              ) : (
                <span className="text-ink"> ______________________________</span>
              )}
            </div>
            <p className="text-muted">LPO No.: <span className="text-ink">{quote.acceptedLpo || "________________"}</span></p>
            <CustomerStampBox stampData={quote.acceptedStampData} />
          </section>
        )}
      </div>
      <Footer company={company} />
    </article>
  );
}

export function InvoicePaper({
  company,
  invoice,
  words,
  receipts,
  printOptions,
}: {
  company: Company;
  invoice: Invoice;
  words: string;
  receipts?: { id: string; number: string; amountCents: number; status: string; method: string; reference: string; paidOn: string }[];
  printOptions?: DocumentPrintOptions;
}) {
  const opts: Required<DocumentPrintOptions> = {
    showTerms: printOptions?.showTerms ?? true,
    showBankDetails: printOptions?.showBankDetails ?? true,
    showAuthorityStamp: printOptions?.showAuthorityStamp ?? true,
    showCustomerStamp: printOptions?.showCustomerStamp ?? true,
    showItemSpecs: printOptions?.showItemSpecs ?? true,
    showPreparedBy: printOptions?.showPreparedBy ?? true,
    showApprovedBy: printOptions?.showApprovedBy ?? true,
    showUnitPrice: printOptions?.showUnitPrice ?? invoice.showUnitPrice ?? true,
    showLineTotal: printOptions?.showLineTotal ?? invoice.showLineTotal ?? true,
    preparedBy: printOptions?.preparedBy ?? invoice.preparedBy ?? "",
    approvedByName: printOptions?.approvedByName ?? invoice.approvedByName ?? "",
  };
  const hidePriceLabels = !opts.showUnitPrice && !opts.showLineTotal;
  const title = invoice.kind === "proforma" ? "PROFORMA INVOICE" : invoice.vatMode === "exempt" ? "INVOICE" : "TAX INVOICE";
  return (
    <article className="document-sheet mx-auto max-w-4xl rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8">
      <Letterhead company={company} division={invoice.division} title={title} number={invoice.number || "DRAFT"} />
      {!company.kraPin && invoice.kind !== "proforma" && invoice.vatMode !== "exempt" ? (
        <p className="mt-3 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-400">
          ⚠️ KRA PIN is not on file yet. Add it in Settings before this is used as an official tax invoice.
        </p>
      ) : null}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="flex items-start justify-between gap-3 rounded-xl border border-line bg-paper/30 p-3.5">
          <Meta rows={[
            { label: "Client", value: invoice.clientName || "" },
            { label: "Project", value: invoice.projectTitle },
            { label: "LPO", value: invoice.lpoNumber },
            { label: "Quotation", value: invoice.quoteNumber || "" },
          ]} />
          {invoice.clientLogoUrl && (
            <div className="flex flex-col items-center justify-center shrink-0 p-1.5 bg-white rounded-lg border border-line shadow-2xs">
              <img
                src={invoice.clientLogoUrl}
                alt={invoice.clientName || "Client"}
                className="max-h-12 max-w-28 object-contain"
              />
              <span className="text-[9px] font-mono font-bold text-neutral-500 uppercase tracking-wider mt-0.5">Client</span>
            </div>
          )}
        </div>
        <div className="rounded-xl border border-line bg-paper/30 p-3.5">
          <Meta rows={[
            { label: "Invoice Date", value: invoice.docDate },
            { label: "Due Date", value: invoice.dueDate },
            { label: "Invoice Kind", value: invoice.kind.toUpperCase() },
            ...(opts.showPreparedBy ? [{ label: "Prepared by", value: opts.preparedBy }] : []),
            ...(opts.showApprovedBy ? [{ label: "Approved by", value: opts.approvedByName }] : []),
            ...(hidePriceLabels ? [] : [{ label: "Prices", value: invoice.vatMode === "inclusive" ? "VAT inclusive" : invoice.vatMode === "exempt" ? "No VAT" : "VAT exclusive" }]),
          ]} />
        </div>
      </div>
      <LineTable
        lines={invoice.lines}
        vatMode={invoice.vatMode}
        breakdownDisplayMode={invoice.breakdownDisplayMode}
        showItemSpecs={opts.showItemSpecs}
        showUnitPrice={opts.showUnitPrice}
        showLineTotal={opts.showLineTotal}
        currencyCode={company.currencyCode}
        currencySymbol={company.currencySymbol}
      />
      {opts.showLineTotal && <Totals
        discount={invoice.totals.discountCents}
        vatMode={invoice.vatMode}
        currencyCode={company.currencyCode}
        currencySymbol={company.currencySymbol}
        rows={[
          ["Subtotal", invoice.totals.subtotalCents],
          ...(invoice.totals.discountCents > 0
            ? [
                ["Discount", -invoice.totals.discountCents] as [string, number],
                ["Net (after discount)", invoice.totals.subtotalCents - invoice.totals.discountCents] as [string, number],
              ]
            : []),
          ...(invoice.vatMode !== "exempt"
            ? [
                [
                  invoice.vatMode === "inclusive"
                    ? `Of which VAT (${company.vatRateBps / 100}%)`
                    : `VAT ${company.vatRateBps / 100}%`,
                  invoice.totals.vatCents,
                ] as [string, number],
              ]
            : []),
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
      />}
      {opts.showLineTotal && (
        <div className="mt-3 rounded-xl border border-line/60 bg-background/40 p-3">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Amount in Words</span>
          <p className="text-sm font-bold text-ink">{words}</p>
        </div>
      )}
      {receipts && receipts.length > 0 && (
        <section className="mt-5 text-sm">
          <div className="flex items-center justify-between border-b border-line pb-1.5 mb-2">
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-muted">
              Official Receipts &amp; Payments Recorded
            </h2>
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
              Total Received: {money(invoice.paidCents ?? 0, company)}
            </span>
          </div>
          <div className="divide-y divide-line/40 rounded-xl border border-line bg-background/20 overflow-hidden">
            {receipts.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-bold text-ink">🧾 {r.number}</span>
                  <span className="text-muted">· Paid: {r.paidOn}</span>
                  <span className="rounded bg-muted/10 px-1.5 py-0.5 font-bold uppercase text-[10px] text-muted">
                    {r.method}
                  </span>
                  {r.reference ? <span className="font-mono text-muted text-[10px]">({r.reference})</span> : null}
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {money(r.amountCents, company)}
                  </span>
                  <span className="text-[10px] uppercase font-bold text-muted">{r.status}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      {invoice.etimsControl ? (
        <div className="mt-4 flex items-center gap-4 rounded-xl border border-line bg-background/30 p-3">
          {invoice.etimsQr ? <img src={invoice.etimsQr} alt="eTIMS QR" className="h-24 w-24 rounded border border-line" /> : null}
          <div className="text-sm">
            <p className="font-bold text-ink">eTIMS {invoice.etimsProvider === "mock" ? "(mock verification)" : "Verified"}</p>
            <p className="text-xs text-muted font-mono mt-0.5">Control number: {invoice.etimsControl}</p>
          </div>
        </div>
      ) : null}
      {opts.showTerms && (
        <section className="mt-5 text-sm">
          <h2 className="font-display text-xs font-bold uppercase tracking-wider text-muted">Payment Terms</h2>
          <p className="mt-1 whitespace-pre-wrap leading-relaxed text-ink/80">{invoice.terms}</p>
        </section>
      )}
      {opts.showBankDetails && <PaymentBlock company={company} />}
      {opts.showAuthorityStamp && (
        <div className="doc-stamps-block">
          <CompanyAuthority date={invoice.docDate} />
        </div>
      )}
      <Footer company={company} />
    </article>
  );
}

export function StatementPaper({
  company,
  clientName,
  invoices,
  ledger,
  summary,
}: {
  company: Company;
  clientName: string;
  invoices: Invoice[];
  ledger?: StatementLedgerEntry[];
  summary?: StatementSummary;
}) {
  const invoiced = summary?.totalInvoicedCents ?? invoices.reduce((sum, row) => sum + row.totals.grandCents, 0);
  const paid = summary?.totalPaidCents ?? invoices.reduce((sum, row) => sum + (row.paidCents ?? 0), 0);
  const balance = summary?.closingBalanceCents ?? invoices.reduce((sum, row) => sum + (row.balanceCents ?? 0), 0);

  return (
    <article className="document-sheet mx-auto max-w-4xl rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8">
      <Letterhead company={company} division="branding" title="STATEMENT OF ACCOUNT" number={todayNairobi()} />
      <div className="mt-4">
        <Meta rows={[{ label: "Client", value: clientName }, { label: "Statement Date", value: todayNairobi() }]} />
      </div>

      {/* KPI Cards */}
      <div className="mt-5 grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-line bg-background/40 p-3 text-center sm:p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Total Invoiced</p>
          <p className="mt-1 font-display text-base font-extrabold text-ink sm:text-lg tabular-nums">
            {money(invoiced, company)}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-background/40 p-3 text-center sm:p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Total Received</p>
          <p className="mt-1 font-display text-base font-extrabold text-emerald-700 dark:text-emerald-400 sm:text-lg tabular-nums">
            {money(paid, company)}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-background/40 p-3 text-center sm:p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Closing Balance</p>
          <p className={["mt-1 font-display text-base font-extrabold sm:text-lg tabular-nums", balance > 0 ? "text-amber-700 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400"].join(" ")}>
            {money(balance, company)}
          </p>
        </div>
      </div>

      {/* Chronological Ledger Table */}
      {ledger && ledger.length > 0 ? (
        <section className="mt-6">
          <h2 className="font-display text-xs font-bold uppercase tracking-wider text-muted">
            Chronological Transaction Ledger
          </h2>
          <div className="mt-2 overflow-x-auto rounded-xl border border-line">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-line bg-background/60 font-display text-[11px] uppercase tracking-wider text-muted">
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Reference</th>
                  <th className="px-3 py-2.5">Description</th>
                  <th className="px-3 py-2.5 text-right">Debit ({company.currencyCode})</th>
                  <th className="px-3 py-2.5 text-right">Credit ({company.currencyCode})</th>
                  <th className="px-3 py-2.5 text-right">Balance ({company.currencyCode})</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((item, idx) => {
                  const isInv = item.type === "invoice";
                  const isPay = item.type === "payment";
                  return (
                    <tr key={`${item.date}-${item.reference}-${idx}`} className="border-b border-line/40 last:border-b-0 hover:bg-background/30">
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-muted">{item.date}</td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <span className={["rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                          isInv ? "bg-amber-500/10 text-amber-700 dark:text-amber-400" :
                          isPay ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" :
                          "bg-purple-500/10 text-purple-700 dark:text-purple-400"].join(" ")}>
                          {item.type}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-semibold text-ink">{item.reference}</td>
                      <td className="px-3 py-2 text-ink/80">{item.description}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right font-medium tabular-nums text-ink">
                        {item.debitCents > 0 ? money(item.debitCents, company) : "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {item.creditCents > 0 ? money(item.creditCents, company) : "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right font-bold tabular-nums text-ink">
                        {money(item.runningBalanceCents, company)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Invoice Breakdown Table */}
      <section className="mt-6">
        <h2 className="font-display text-xs font-bold uppercase tracking-wider text-muted">
          Invoices Summary
        </h2>
        {invoices.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No invoices yet for this client.</p>
        ) : (
          <div className="mt-2 overflow-x-auto rounded-xl border border-line">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-line bg-background/60 font-display text-[11px] uppercase tracking-wider text-muted">
                  <th className="px-3 py-2.5">Invoice</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Project</th>
                  <th className="px-3 py-2.5 text-right">Amount {company.currencyCode}</th>
                  <th className="px-3 py-2.5 text-right">Paid {company.currencyCode}</th>
                  <th className="px-3 py-2.5 text-right">Balance {company.currencyCode}</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((row) => (
                  <tr key={row.id} className="border-b border-line/40 last:border-b-0 hover:bg-background/30">
                    <td className="px-3 py-2 font-semibold text-ink">{row.number || "Draft"}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-muted">{row.docDate}</td>
                    <td className="px-3 py-2 text-ink/80">{row.projectTitle}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{money(row.totals.grandCents, company)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-medium tabular-nums text-emerald-700 dark:text-emerald-400">{money(row.paidCents ?? 0, company)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-bold tabular-nums text-ink">{money(row.balanceCents ?? 0, company)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-line bg-background/40 font-bold">
                  <td className="px-3 py-2.5" colSpan={3}>Totals</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{money(invoiced, company)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-400">{money(paid, company)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-ink">{money(balance, company)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <Footer company={company} />
    </article>
  );
}

export function DeliveryPaper({ company, note, printOptions }: { company: Company; note: DeliveryNote; printOptions?: DocumentPrintOptions }) {
  const showAuthorityStamp = printOptions?.showAuthorityStamp ?? true;
  const showCustomerStamp = printOptions?.showCustomerStamp ?? true;
  const showPreparedBy = printOptions?.showPreparedBy ?? true;
  const showApprovedBy = printOptions?.showApprovedBy ?? true;
  const driverDetails = [
    note.driverName,
    note.vehicleReg ? `(${note.vehicleReg})` : "",
    note.driverPhone ? `· Tel: ${note.driverPhone}` : "",
  ].filter(Boolean).join(" ");

  const isPartial = note.lines.some(
    (l) => l.orderedMilli > 0 && l.qtyMilli < l.orderedMilli,
  );

  return (
    <article className="document-sheet mx-auto max-w-4xl rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8">
      <Letterhead company={company} division={note.division} title="DELIVERY NOTE" number={note.number || "DRAFT"} />

      {/* Partial delivery warning */}
      {isPartial && (
        <div className="mt-4 rounded-lg border border-amber-400/60 bg-amber-50/80 dark:bg-amber-950/20 px-4 py-2 text-xs font-semibold text-amber-700 dark:text-amber-400">
          ⚠ PARTIAL DELIVERY — not all ordered quantities have been fulfilled. Please verify items below.
        </div>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="flex items-start justify-between gap-3 rounded-xl border border-line bg-paper/30 p-3.5">
          <Meta rows={[
            { label: "Client", value: note.clientName || "" },
            { label: "Deliver to", value: note.deliveryAddress },
            { label: "Contact / Recipient", value: note.recipientName },
            { label: "LPO No.", value: note.lpoNumber },
          ]} />
          {note.clientLogoUrl && (
            <div className="flex flex-col items-center justify-center shrink-0 p-1.5 bg-white rounded-lg border border-line shadow-2xs">
              <img
                src={note.clientLogoUrl}
                alt={note.clientName || "Client"}
                className="max-h-12 max-w-28 object-contain"
              />
              <span className="text-[9px] font-mono font-bold text-neutral-500 uppercase tracking-wider mt-0.5">Client</span>
            </div>
          )}
        </div>
        <div className="rounded-xl border border-line bg-paper/30 p-3.5">
          <Meta rows={[
            { label: "Date", value: note.docDate },
            { label: "DN Reference", value: note.number || "DRAFT" },
            { label: "Linked Invoice", value: note.invoiceNumber },
            { label: "Status", value: note.status.replace(/_/g, " ").toUpperCase() },
            { label: "Driver / Vehicle", value: driverDetails },
            ...(showPreparedBy ? [{ label: "Prepared by", value: printOptions?.preparedBy ?? note.preparedBy ?? "" }] : []),
            ...(showApprovedBy ? [{ label: "Approved by", value: printOptions?.approvedByName ?? note.approvedByName ?? "" }] : []),
          ]} />
        </div>
      </div>

      <table className="mt-5 w-full border-collapse text-sm">
        <thead>
          <tr className="bg-action/10">
            <th className="border border-line px-3 py-2 text-left font-display text-xs uppercase tracking-wide">No.</th>
            <th className="border border-line px-3 py-2 text-left font-display text-xs uppercase tracking-wide">Item &amp; Description</th>
            <th className="border border-line px-3 py-2 text-center font-display text-xs uppercase tracking-wide">Ordered</th>
            <th className="border border-line px-3 py-2 text-center font-display text-xs font-black uppercase tracking-wide text-action">Delivered ✓</th>
          </tr>
        </thead>
        <tbody>
          {note.lines.map((line, index) => {
            const isLegacySection = line.description.startsWith("──");
            const isNamedSection = Boolean(line.sectionTitle && (index === 0 || note.lines[index - 1]?.sectionTitle !== line.sectionTitle));
            if (isLegacySection) {
              return (
                <tr key={line.id} className="bg-action/10">
                  <td colSpan={4} className="border border-line px-3 py-2 font-display text-xs font-bold uppercase tracking-wide text-ink">
                    {line.description.replace(/^──\s*/, "").replace(/\s*──$/, "")}
                  </td>
                </tr>
              );
            }
            const deliveredQty = line.qtyMilli > 0 ? line.qtyMilli : line.orderedMilli;
            const isShort = line.orderedMilli > 0 && deliveredQty < line.orderedMilli;
            return (
              <React.Fragment key={line.id}>
                {isNamedSection && (
                  <tr className="bg-action/10">
                    <td colSpan={4} className="border border-line px-3 py-2 font-display text-xs font-bold uppercase tracking-wide text-ink">
                      § {line.sectionTitle}
                    </td>
                  </tr>
                )}
                <tr className={isShort ? "bg-amber-50/40 dark:bg-amber-950/10" : ""}>
                  <td className="border border-line px-3 py-2.5 text-muted">{index + 1}</td>
                  <td className="border border-line px-3 py-2.5 font-medium">{line.description}</td>
                  <td className="border border-line px-3 py-2.5 text-center tabular-nums text-muted">{formatMilli(line.orderedMilli)}</td>
                  <td className={`border border-line px-3 py-2.5 text-center font-bold tabular-nums ${isShort ? "text-amber-600" : "text-action"}`}>
                    {formatMilli(deliveredQty)}
                    {isShort ? " ⚠" : ""}
                  </td>
                </tr>
              </React.Fragment>
            );
          })}
        </tbody>
      </table>

      {/* Goods condition notes */}
      {note.goodsCondition && (
        <div className="mt-3 rounded-lg border border-line bg-background/40 px-4 py-2 text-sm">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">Condition Notes: </span>
          <span className="text-ink">{note.goodsCondition}</span>
        </div>
      )}

      {/* Customer acknowledgement + Touchline Dispatch (Smooth Two-Way Handover) */}
      {(showCustomerStamp || showAuthorityStamp) && (
      <div className="print-avoid-break mt-5 rounded-2xl border border-line bg-paper/60 p-5 shadow-2xs divide-y sm:divide-y-0 sm:divide-x divide-line/80 grid gap-6 sm:grid-cols-2 text-sm">
        {/* Left Column: Customer Acceptance & Sign-off */}
        {showCustomerStamp && (
        <div className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-line/60">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-ink flex items-center gap-1.5">
                  <span>🛡️</span> Customer Acknowledgement
                </span>
                <p className="text-[10px] text-muted">Certified receipt of delivered items</p>
              </div>
              {note.status === "signed" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 border border-emerald-400/30">
                  ✓ Verified Handover
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400 border border-amber-400/30">
                  Pending Receipt
                </span>
              )}
            </div>

            <p className="text-[11px] text-muted leading-relaxed mb-2.5">
              I confirm the goods/services listed above were inspected and received in good condition unless noted.
            </p>

            <div className="rounded-xl border border-line/70 bg-white/80 dark:bg-card/80 p-3 space-y-1.5 text-xs shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted text-2xs uppercase tracking-wider font-semibold">Received By:</span>
                <strong className="text-ink text-xs font-bold text-right truncate">
                  {note.signedName || "____________________________"}
                </strong>
              </div>
              {note.receiverTitle && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted text-2xs uppercase tracking-wider font-semibold">Designation:</span>
                  <span className="text-ink text-xs font-medium text-right truncate">{note.receiverTitle}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted text-2xs uppercase tracking-wider font-semibold">Date &amp; Time:</span>
                <span className="font-mono text-xs font-bold text-ink text-right">
                  {note.signedAt
                    ? new Date(note.signedAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })
                    : "__________"}
                </span>
              </div>
              {note.goodsCondition && (
                <div className="pt-1.5 border-t border-line/40 text-[11px] text-muted italic">
                  Note: &ldquo;{note.goodsCondition}&rdquo;
                </div>
              )}
            </div>
          </div>

          {/* Signature & Stamp Execution Block */}
          <div className="mt-3.5">
            {note.signatureData && note.stampData ? (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-1">
                    Client Signature
                  </span>
                  <div className="h-28 w-full rounded-xl border border-emerald-500/40 bg-white p-2 flex items-center justify-center overflow-hidden shadow-2xs">
                    <img
                      src={note.signatureData}
                      alt="Client signature"
                      className="max-h-full max-w-full object-contain filter drop-shadow-xs"
                    />
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-1">
                    Client Stamp
                  </span>
                  <div className="h-28 w-full rounded-xl border border-emerald-500/40 bg-white p-2 flex items-center justify-center overflow-hidden shadow-2xs">
                    <img
                      src={note.stampData}
                      alt="Client receiving stamp"
                      className="max-h-full max-w-full object-contain filter drop-shadow-xs"
                    />
                  </div>
                </div>
              </div>
            ) : note.signatureData ? (
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-1">
                  Client Digital Signature
                </span>
                <div className="h-28 sm:h-32 w-full rounded-xl border border-emerald-500/40 bg-white p-2.5 flex items-center justify-center overflow-hidden shadow-2xs">
                  <img
                    src={note.signatureData}
                    alt="Client signature"
                    className="max-h-full max-w-full object-contain filter drop-shadow-xs"
                  />
                </div>
              </div>
            ) : note.stampData ? (
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-1">
                  Client Company Stamp
                </span>
                <div className="h-28 sm:h-32 w-full rounded-xl border border-emerald-500/40 bg-white p-2.5 flex items-center justify-center overflow-hidden shadow-2xs">
                  <img
                    src={note.stampData}
                    alt="Client receiving stamp"
                    className="max-h-full max-w-full object-contain filter drop-shadow-xs"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="h-24 rounded-xl border-2 border-dashed border-line flex flex-col items-center justify-center bg-white/50 text-center p-2">
                  <span className="text-base mb-0.5">✍️</span>
                  <span className="text-[11px] font-semibold text-muted">Client Signature</span>
                </div>
                <div className="h-24 rounded-xl border-2 border-dashed border-line flex flex-col items-center justify-center bg-white/50 text-center p-2">
                  <span className="text-base mb-0.5">🏢</span>
                  <span className="text-[11px] font-semibold text-muted">Official Stamp</span>
                </div>
              </div>
            )}
          </div>
        </div>
        )}

        {/* Right Column: Touchline Dispatch & Official Authority */}
        {showAuthorityStamp && (
        <div className="flex flex-col justify-between pt-4 sm:pt-0 sm:pl-6">
          <div>
            <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-line/60">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-ink flex items-center gap-1.5">
                  <span>🚚</span> Dispatch &amp; Custody Release
                </span>
                <p className="text-[10px] text-muted">Touchline Logistics Operations</p>
              </div>
              <span className="text-[10px] font-mono font-bold text-muted bg-white/80 dark:bg-card px-2 py-0.5 rounded border border-line">
                {note.number || "DN"}
              </span>
            </div>

            <div className="rounded-xl border border-line/70 bg-white/80 dark:bg-card/80 p-3 space-y-1.5 text-xs shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted text-2xs uppercase tracking-wider font-semibold">Released By:</span>
                <strong className="text-ink text-xs font-bold text-right truncate">
                  {note.driverName || "Touchline Operations Desk"}
                </strong>
              </div>
              {note.driverPhone && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted text-2xs uppercase tracking-wider font-semibold">Driver Phone:</span>
                  <span className="font-mono text-xs font-bold text-ink text-right">{note.driverPhone}</span>
                </div>
              )}
              {note.vehicleReg && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted text-2xs uppercase tracking-wider font-semibold">Vehicle Reg:</span>
                  <span className="font-mono text-xs font-bold text-ink text-right">{note.vehicleReg}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted text-2xs uppercase tracking-wider font-semibold">Dispatch Date:</span>
                <span className="font-mono text-xs font-bold text-ink text-right">{note.docDate}</span>
              </div>
            </div>
          </div>

          <div className="mt-3.5 rounded-xl border border-line/60 bg-white/60 dark:bg-card/60 p-3 flex flex-col items-start justify-center overflow-hidden">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted mb-1 block">
              Official Handover Authority
            </span>
            <div className="w-full flex items-center justify-start scale-95 sm:scale-100 origin-left">
              <CompanyAuthority date={note.docDate} caption="Released & Dispatched by Touchline" />
            </div>
          </div>
        </div>
        )}
      </div>
      )}

      <p className="mt-3 text-xs font-semibold text-muted">E&amp;OE — This document serves as official proof of delivery. Retain a copy for your records.</p>
      <Footer company={company} />
    </article>
  );
}

export function JobCardPaper({
  company,
  jobCard,
  printOptions,
  breakdownDisplayMode = "detailed",
}: {
  company: Company;
  jobCard: JobCard;
  printOptions?: DocumentPrintOptions;
  breakdownDisplayMode?: "summary" | "detailed";
}) {
  const showAuthorityStamp = printOptions?.showAuthorityStamp ?? true;
  const showCustomerStamp = printOptions?.showCustomerStamp ?? true;
  const showPreparedBy = printOptions?.showPreparedBy ?? true;
  const showApprovedBy = printOptions?.showApprovedBy ?? true;
  const showUnitPrice = printOptions?.showUnitPrice ?? jobCard.showUnitPrice ?? true;
  const showLineTotal = printOptions?.showLineTotal ?? jobCard.showLineTotal ?? true;
  const isTechnical = jobCard.pricingMode === "technical_no_prices";

  return (
    <article className="document-sheet mx-auto max-w-4xl rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8">
      <Letterhead
        company={company}
        division={jobCard.division}
        title="JOB CARD"
        number={jobCard.number || "DRAFT"}
      />

      {/* Mode Indicator banner (only in technical mode) */}
      {isTechnical && (
        <div className="mt-4 rounded-lg border border-sky-400/60 bg-sky-50/80 dark:bg-sky-950/20 px-4 py-2 text-xs font-semibold text-sky-800 dark:text-sky-300">
          ⚙️ WORKSHOP TECHNICAL SHEET — Pricing suppressed for fabrication and installation crew.
        </div>
      )}

      {/* Meta Grid matching booklet boxes */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="flex items-start justify-between gap-3 rounded-xl border border-line bg-paper/30 p-3.5">
          <Meta
            rows={[
              { label: "TO", value: jobCard.clientTitle || jobCard.clientName || "" },
              { label: "TEL", value: jobCard.clientPhone || "—" },
              { label: "LOCATION", value: jobCard.clientTown || "Nairobi" },
              { label: "JOB REF", value: jobCard.jobNumber ? `Job ${jobCard.jobNumber}` : jobCard.quoteNumber ? `Quote ${jobCard.quoteNumber}` : "Direct Work" },
              ...(jobCard.quoteNumber ? [{ label: "SOURCE QUOTE", value: jobCard.quoteNumber }] : []),
              ...(jobCard.internalArtworkVisible ? [{
                label: "ARTWORK REF",
                value: jobCard.artworkRevision
                  ? jobCard.artworkRevision
                  : "Not recorded",
              }] : []),
              ...(jobCard.internalArtworkVisible && jobCard.artworkFileName
                ? [{ label: "ARTWORK FILE", value: jobCard.artworkFileName }]
                : []),
              ...(jobCard.internalArtworkVisible && jobCard.artworkExternalUrl
                ? [{ label: "ARTWORK LINK", value: jobCard.artworkExternalUrl }]
                : []),
            ]}
          />
          {jobCard.clientLogoUrl && (
            <div className="flex flex-col items-center justify-center shrink-0 p-1.5 bg-white rounded-lg border border-line shadow-2xs">
              <img
                src={jobCard.clientLogoUrl}
                alt={jobCard.clientTitle || jobCard.clientName || "Client"}
                className="max-h-12 max-w-28 object-contain"
              />
              <span className="text-[9px] font-mono font-bold text-neutral-500 uppercase tracking-wider mt-0.5">Client</span>
            </div>
          )}
        </div>
        <div className="rounded-xl border border-line bg-paper/30 p-3.5">
          <Meta
            rows={[
              { label: "DATE", value: jobCard.docDate },
              { label: "CARD NO.", value: jobCard.number || "DRAFT" },
              { label: "DATE WORK READY", value: jobCard.dateWorkReady || "Pending Production" },
              { label: "STATUS", value: jobCard.status.toUpperCase() },
              ...(showPreparedBy ? [{ label: "Prepared by", value: printOptions?.preparedBy ?? jobCard.preparedBy ?? "" }] : []),
              ...(showApprovedBy ? [{ label: "Approved by", value: printOptions?.approvedByName ?? jobCard.approvedByName ?? "" }] : []),
            ]}
          />
        </div>
      </div>

      {/* Items & Work Table */}
      <table className="mt-5 w-full border-collapse text-sm">
        <thead>
          <tr className="bg-action/10">
            <th className="border border-line px-3 py-2 text-left font-display text-xs uppercase tracking-wide w-12">NO.</th>
            <th className="border border-line px-3 py-2 text-left font-display text-xs uppercase tracking-wide">DETAILS</th>
            <th className="border border-line px-3 py-2 text-center font-display text-xs uppercase tracking-wide w-20">QTY</th>
            {!isTechnical && (
              <>
                {showUnitPrice && <th className="border border-line px-3 py-2 text-right font-display text-xs uppercase tracking-wide w-28">@ RATE ({company.currencyCode})</th>}
                {showLineTotal && <th className="border border-line px-3 py-2 text-right font-display text-xs font-bold uppercase tracking-wide w-32">{company.currencyCode}</th>}
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {(() => {
            let itemNumber = 0;
            return jobCard.lines.map((line, index) => {
              const isLegacySection = line.qty === 0 && line.unitPriceCents === 0 && line.description.startsWith("──");
              const isNamedSection = Boolean(line.sectionTitle && (index === 0 || jobCard.lines[index - 1]?.sectionTitle !== line.sectionTitle));
              if (isLegacySection) {
                return (
                  <tr key={line.id} className="bg-action/10">
                    <td colSpan={3 + (!isTechnical && showUnitPrice ? 1 : 0) + (!isTechnical && showLineTotal ? 1 : 0)} className="border border-line px-3 py-2 font-display text-xs font-bold uppercase tracking-wide text-ink">
                      {line.description.replace(/^──\s*/, "").replace(/\s*──$/, "")}
                    </td>
                  </tr>
                );
              }
              itemNumber += 1;
              return (
                <React.Fragment key={line.id}>
                  {isNamedSection && (
                    <tr className="bg-action/10">
                      <td colSpan={3 + (!isTechnical && showUnitPrice ? 1 : 0) + (!isTechnical && showLineTotal ? 1 : 0)} className="border border-line px-3 py-2 font-display text-xs font-bold uppercase tracking-wide text-ink">
                        § {line.sectionTitle}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="border border-line px-3 py-2.5 text-muted font-mono">{itemNumber}</td>
                    <td className="border border-line px-3 py-2.5 font-medium">{line.description}</td>
                    <td className="border border-line px-3 py-2.5 text-center font-bold tabular-nums">{line.qty}</td>
                    {!isTechnical && showLineTotal && (
                      <>
                        {showUnitPrice && (
                          <td className="border border-line px-3 py-2.5 text-right font-mono text-muted tabular-nums">
                            {formatCurrency(line.unitPriceCents, company.currencyCode, company.currencySymbol)}
                          </td>
                        )}
                        {showLineTotal && (
                          <td className="border border-line px-3 py-2.5 text-right font-mono font-bold tabular-nums text-ink">
                            {formatCurrency(line.totalCents, company.currencyCode, company.currencySymbol)}
                          </td>
                        )}
                      </>
                    )}
                  </tr>
                  {(line.siteName || line.apparelBreakdown?.length) && (
                    <tr className="bg-background/30 text-xs text-muted">
                      <td className="border border-line/50 px-3 py-1" />
                      <td colSpan={2 + (!isTechnical && showUnitPrice ? 1 : 0) + (!isTechnical && showLineTotal ? 1 : 0)} className="border border-line/50 px-3 py-1">
                        {line.siteName && <span>Site: {line.siteName}</span>}
                        {line.siteName && line.apparelBreakdown?.length ? " · " : ""}
                        {line.apparelBreakdown?.length ? (
                          <span>
                            Apparel allocation: {line.apparelBreakdown.map((variant) =>
                              `${[variant.size, variant.color].filter(Boolean).join(" ")} × ${Math.round(variant.qtyMilli / 1000)}`,
                            ).join(", ")}
                          </span>
                        ) : null}
                      </td>
                    </tr>
                  )}
                  {breakdownDisplayMode !== "summary" && line.breakdownItems?.map((bi) => (
                    <tr key={bi.id} className="bg-background/30 text-xs text-muted">
                      <td className="border border-line/50 px-3 py-1" />
                      <td className="border border-line/50 px-3 py-1 pl-6">
                        <span className="mr-1 text-action">★</span>{bi.name}
                      </td>
                      <td className="border border-line/50 px-3 py-1 text-center tabular-nums">{bi.qty} {bi.unit}</td>
                      {!isTechnical && (
                        <>
                          {showUnitPrice && <td className="border border-line/50 px-3 py-1 text-right font-mono tabular-nums">{formatCurrency(bi.unitPriceCents, company.currencyCode, company.currencySymbol)}</td>}
                          {showLineTotal && <td className="border border-line/50 px-3 py-1 text-right font-mono tabular-nums">{formatCurrency(bi.qty * bi.unitPriceCents, company.currencyCode, company.currencySymbol)}</td>}
                        </>
                      )}
                    </tr>
                  ))}
                </React.Fragment>
              );
            });
          })()}
          {!isTechnical && (
            <tr className="bg-paper font-bold">
              <td colSpan={4} className="border border-line px-3 py-2.5 text-right text-xs uppercase tracking-wider text-muted">
                Total Amount ({company.currencyCode})
              </td>
              <td className="border border-line px-3 py-2.5 text-right font-mono text-base font-black text-action">
                {formatCurrency(jobCard.grandCents, company.currencyCode, company.currencySymbol)}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {/* Repairs works section matching Touchline booklet */}
      <div className="mt-4 rounded-xl border border-line bg-background/30 p-3 sm:p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-muted">
          Repairs works / Special Workshop Instructions:
        </p>
        <p className="mt-1.5 text-sm font-medium text-ink min-h-8">
          {jobCard.repairsWorks || "Standard production / fabrication as detailed above."}
        </p>
      </div>
      {jobCard.siteMeasurements && (
        <div className="mt-3 rounded-xl border border-line bg-background/30 p-3 sm:p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Site / Job Measurements:</p>
          <p className="mt-1.5 whitespace-pre-wrap text-sm font-medium text-ink">{jobCard.siteMeasurements}</p>
        </div>
      )}

      {/* Two-Column Sign-Off section (Smooth Parity Handover) */}
      <div className="print-avoid-break mt-5 rounded-2xl border border-line bg-paper/60 p-5 shadow-2xs divide-y sm:divide-y-0 sm:divide-x divide-line/80 grid gap-6 sm:grid-cols-2 text-sm">
        {/* Left: Touchline Representative & Ready Date */}
        <div className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-line/60">
              <span className="text-xs font-black uppercase tracking-wider text-action flex items-center gap-1.5">
                <span>⚙️</span> Touchline Production Authority
              </span>
              <span className="text-[10px] font-mono font-bold text-muted bg-white/80 dark:bg-card px-2 py-0.5 rounded border border-line">
                {jobCard.number || "JC"}
              </span>
            </div>

            <div className="rounded-xl border border-line/70 bg-white/80 dark:bg-card/80 p-3 space-y-1.5 text-xs shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted text-2xs uppercase tracking-wider font-semibold">Date Work Ready:</span>
                <strong className="text-ink text-xs font-bold text-right font-mono">
                  {jobCard.dateWorkReady || "To be confirmed"}
                </strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted text-2xs uppercase tracking-wider font-semibold">Representative:</span>
                <strong className="text-ink text-xs font-bold text-right truncate">
                  {jobCard.companyRep || "Touchline Production Lead"}
                </strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted text-2xs uppercase tracking-wider font-semibold">Authorization Date:</span>
                <span className="font-mono text-xs font-bold text-ink text-right">{jobCard.companyRepDate || jobCard.docDate}</span>
              </div>
            </div>
          </div>

          {showAuthorityStamp && (
            <div className="mt-3.5 rounded-xl border border-line/60 bg-white/60 dark:bg-card/60 p-3 flex flex-col items-start justify-center overflow-hidden">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted mb-1 block">
                Official Workshop Stamp
              </span>
              <div className="w-full flex items-center justify-start scale-95 sm:scale-100 origin-left">
                <CompanyAuthority date={jobCard.docDate} />
              </div>
            </div>
          )}
        </div>

        {/* Right: Client Acknowledgement & Signature on Glass */}
        {showCustomerStamp && (
        <div className="flex flex-col justify-between pt-4 sm:pt-0 sm:pl-6">
          <div>
            <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-line/60">
              <span className="text-xs font-black uppercase tracking-wider text-ink flex items-center gap-1.5">
                <span>🛡️</span> Client Inspection &amp; Approval
              </span>
              {jobCard.clientSignature ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 border border-emerald-400/30">
                  ✓ Approved
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400 border border-amber-400/30">
                  Pending Client Sign-off
                </span>
              )}
            </div>

            <div className="rounded-xl border border-line/70 bg-white/80 dark:bg-card/80 p-3 space-y-1.5 text-xs shadow-2xs">
              <div>
                <span className="text-muted text-2xs uppercase tracking-wider font-semibold block mb-0.5">Client Remarks:</span>
                <p className="text-xs text-ink font-medium italic min-h-5">
                  &ldquo;{jobCard.clientComments || "Work completed and inspected to satisfaction."}&rdquo;
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-line/40">
                <span className="text-muted text-2xs uppercase tracking-wider font-semibold">Name:</span>
                <strong className="text-ink text-xs font-bold text-right truncate">
                  {jobCard.clientName || "____________________________"}
                </strong>
              </div>
              {jobCard.clientDesignation && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted text-2xs uppercase tracking-wider font-semibold">Designation:</span>
                  <span className="text-ink text-xs font-medium text-right truncate">{jobCard.clientDesignation}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted text-2xs uppercase tracking-wider font-semibold">Date:</span>
                <span className="font-mono text-xs font-bold text-ink text-right">
                  {jobCard.clientSignedAt
                    ? new Date(jobCard.clientSignedAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })
                    : "__________"}
                </span>
              </div>
            </div>
          </div>

          {/* Signature & Stamp Execution Block */}
          <div className="mt-3.5">
            {jobCard.clientSignature && jobCard.stampData ? (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-1">
                    Client Signature
                  </span>
                  <div className="h-28 w-full rounded-xl border border-emerald-500/40 bg-white p-2 flex items-center justify-center overflow-hidden shadow-2xs">
                    <img
                      src={jobCard.clientSignature}
                      alt="Client signature"
                      className="max-h-full max-w-full object-contain filter drop-shadow-xs"
                    />
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-1">
                    Client Stamp
                  </span>
                  <div className="h-28 w-full rounded-xl border border-emerald-500/40 bg-white p-2 flex items-center justify-center overflow-hidden shadow-2xs">
                    <img
                      src={jobCard.stampData}
                      alt="Client company stamp"
                      className="max-h-full max-w-full object-contain filter drop-shadow-xs"
                    />
                  </div>
                </div>
              </div>
            ) : jobCard.clientSignature ? (
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-1">
                  Client Digital Signature
                </span>
                <div className="h-28 sm:h-32 w-full rounded-xl border border-emerald-500/40 bg-white p-2.5 flex items-center justify-center overflow-hidden shadow-2xs">
                  <img
                    src={jobCard.clientSignature}
                    alt="Client signature"
                    className="max-h-full max-w-full object-contain filter drop-shadow-xs"
                  />
                </div>
              </div>
            ) : jobCard.stampData ? (
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-1">
                  Client Company Stamp
                </span>
                <div className="h-28 sm:h-32 w-full rounded-xl border border-emerald-500/40 bg-white p-2.5 flex items-center justify-center overflow-hidden shadow-2xs">
                  <img
                    src={jobCard.stampData}
                    alt="Client company stamp"
                    className="max-h-full max-w-full object-contain filter drop-shadow-xs"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="h-24 rounded-xl border-2 border-dashed border-line flex flex-col items-center justify-center bg-white/50 text-center p-2">
                  <span className="text-base mb-0.5">✍️</span>
                  <span className="text-[11px] font-semibold text-muted">Client Signature</span>
                </div>
                <div className="h-24 rounded-xl border-2 border-dashed border-line flex flex-col items-center justify-center bg-white/50 text-center p-2">
                  <span className="text-base mb-0.5">🏢</span>
                  <span className="text-[11px] font-semibold text-muted">Company Stamp</span>
                </div>
              </div>
            )}
          </div>
        </div>
        )}
      </div>

      <p className="mt-3 text-[11px] font-semibold text-muted">
        E&amp;OE — This Job Card certifies workshop instructions and client site acceptance. Retain for records.
      </p>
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
  printOptions,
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
  printOptions?: DocumentPrintOptions;
}) {
  const showAuthorityStamp = printOptions?.showAuthorityStamp ?? true;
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
            {money(amountCents, company)}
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
      {showAuthorityStamp && (
        <CompanyAuthority date={paidOn} caption="Authorized Signature &amp; Stamp — Touchline Branding Ltd" />
      )}
      <Footer company={company} />
    </article>
  );
}

function LineTable({
  lines,
  vatMode,
  breakdownDisplayMode,
  showItemSpecs = true,
  showUnitPrice = true,
  showLineTotal = true,
  currencyCode = "KES",
  currencySymbol = "",
}: {
  lines: DocLine[];
  vatMode: string;
  breakdownDisplayMode?: "detailed" | "summary";
  showItemSpecs?: boolean;
  showUnitPrice?: boolean;
  showLineTotal?: boolean;
  currencyCode?: string;
  currencySymbol?: string;
}) {
  // Group lines by sectionTitle, preserving order of first appearance
  const sections: { title: string | null; lines: DocLine[] }[] = [];
  let currentSection: { title: string | null; lines: DocLine[] } | null = null;
  for (const line of lines) {
    const title: string | null = line.sectionTitle || null;
    if (!currentSection || currentSection.title !== title) {
      currentSection = { title, lines: [] };
      sections.push(currentSection);
    }
    currentSection.lines.push(line);
  }

  return (
    <table className="mt-5 w-full border-collapse text-sm">
      <thead>
        <tr className="bg-background/40">
          {[
            "No.",
            "Description & Spec",
            "Qty",
            "Unit",
            ...(showUnitPrice ? [vatMode === "inclusive" ? "Price (incl)" : "Unit Price"] : []),
            ...(showLineTotal ? ["Total"] : []),
          ].map((head) => (
            <th key={head} className="border border-line px-3 py-2 text-left font-display text-xs uppercase tracking-wide text-ink">
              {head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {sections.map((section, sectionIdx) => {
          const sectionTotal = section.lines.reduce((sum, l) => {
            const amt = mulDivRound(measureMilli(l), l.unitPriceCents, 1000) + l.setupFeeCents;
            return sum + amt;
          }, 0);
          const hasSection = !!section.title;
          const isSummaryPackage = hasSection && breakdownDisplayMode !== "detailed";

          if (isSummaryPackage) {
            const componentNames = section.lines
              .map((l) => l.description)
              .filter(Boolean)
              .join(" · ");
            return (
              <tr key={`section-${sectionIdx}`} className="hover:bg-background/20 transition-colors">
                <td className="border border-line px-3 py-2.5 text-muted">{sectionIdx + 1}</td>
                <td className="border border-line px-3 py-2.5">
                  <span className="font-bold text-ink">{section.title}</span>
                  {componentNames ? (
                    <span className="block text-xs text-muted mt-0.5">
                      Includes: {componentNames}
                    </span>
                  ) : null}
                </td>
                <td className="border border-line px-3 py-2.5 tabular-nums">1</td>
                <td className="border border-line px-3 py-2.5 text-muted">package</td>
                {showUnitPrice && <td className="border border-line px-3 py-2.5 text-right tabular-nums font-medium">{money(sectionTotal, { currencyCode, currencySymbol })}</td>}
                {showLineTotal && <td className="border border-line px-3 py-2.5 text-right tabular-nums font-bold text-ink">{money(sectionTotal, { currencyCode, currencySymbol })}</td>}
              </tr>
            );
          }

          return (
            <React.Fragment key={`section-${sectionIdx}`}>
              {hasSection && (
                <tr className="bg-action/10">
                  <td colSpan={4 + (showUnitPrice ? 1 : 0) + (showLineTotal ? 1 : 0)} className="border border-line px-3 py-2 font-display text-xs font-bold uppercase tracking-wide text-ink">
                    {section.title}
                  </td>
                </tr>
              )}
              {section.lines.map((line, index) => {
                const amount = mulDivRound(measureMilli(line), line.unitPriceCents, 1000) + line.setupFeeCents;
                const breakdownItems = line.breakdownItems;
                return (
                  <React.Fragment key={line.id}>
                    <tr className="hover:bg-background/20 transition-colors">
                      <td className="border border-line px-3 py-2.5 text-muted">{index + 1}</td>
                      <td className="border border-line px-3 py-2.5">
                        <span className="font-semibold text-ink">{line.description}</span>
                        {showItemSpecs && line.spec ? <span className="block text-xs text-muted mt-0.5">{line.spec}</span> : null}
                        {line.optional ? <span className="block text-xs font-semibold text-amber-600">Optional — not in total</span> : null}
                        {line.optionGroup ? <span className="block text-xs text-action font-semibold">Option {line.optionGroup}</span> : null}
                        {showItemSpecs && line.siteName ? <span className="block text-xs text-muted font-medium">📍 {line.siteName}</span> : null}
                      </td>
                      <td className="border border-line px-3 py-2.5 tabular-nums">
                        {showItemSpecs && line.pricingType === "sqm"
                          ? `${formatMilli(line.qtyMilli)} (${line.widthMm}×${line.heightMm} mm)`
                          : formatMilli(line.qtyMilli)}
                      </td>
                      <td className="border border-line px-3 py-2.5 text-muted">{line.unit}</td>
                      {showUnitPrice && <td className="border border-line px-3 py-2.5 text-right tabular-nums font-medium">{money(line.unitPriceCents, { currencyCode, currencySymbol })}</td>}
                      {showLineTotal && <td className="border border-line px-3 py-2.5 text-right tabular-nums font-bold text-ink">{money(amount, { currencyCode, currencySymbol })}</td>}
                    </tr>
                    {/* Breakdown items — only in detailed mode */}
                    {breakdownDisplayMode === "detailed" && customerVisibleBreakdownItems(breakdownItems).map((bi) => (
                      <tr key={bi.id} className="bg-background/30 text-xs text-muted">
                        <td className="border border-line/50 px-3 py-1" />
                        <td className="border border-line/50 px-3 py-1 pl-6">
                          <span className="mr-1 text-action">★</span>{bi.name}
                        </td>
                        <td className="border border-line/50 px-3 py-1 tabular-nums">{bi.qty} {bi.unit}</td>
                        <td className="border border-line/50 px-3 py-1" />
                        {showUnitPrice && <td className="border border-line/50 px-3 py-1" />}
                        {showLineTotal && <td className="border border-line/50 px-3 py-1" />}
                      </tr>
                    ))}
                  </React.Fragment>
                );
              })}
              {/* Section subtotal — only if section has a title */}
              {hasSection && (
                <tr className="bg-background/40 font-semibold">
                  <td colSpan={5} className="border border-line px-3 py-2 text-right text-xs uppercase tracking-wider text-muted">
                    Subtotal — {section.title}
                  </td>
                  <td className="border border-line px-3 py-2 text-right tabular-nums font-bold text-ink">
                    {money(sectionTotal, { currencyCode, currencySymbol })}
                  </td>
                </tr>
              )}
            </React.Fragment>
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
  currencyCode = "KES",
  currencySymbol = "",
}: {
  rows: [string, number][];
  grand?: boolean;
  discount?: number;
  vatMode?: string;
  currencyCode?: string;
  currencySymbol?: string;
}) {
  return (
    <div className="print-avoid-break mt-5 ml-auto w-full max-w-sm rounded-xl border border-line bg-background/20 p-3 text-sm">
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
              {isDeduction
                ? `− ${money(Math.abs(value), { currencyCode, currencySymbol })}`
                : money(value, { currencyCode, currencySymbol })}
            </span>
          </p>
        );
      })}
    </div>
  );
}

function PaymentBlock({ company }: { company: Company }) {
  return (
    <section className="payment-block mt-5 grid gap-3 text-sm sm:grid-cols-2">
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
    <footer className="doc-footer-block print-avoid-break mt-6 border-t border-line/80 pt-3 text-center text-xs text-muted">
      <span className="font-semibold text-ink">{company.legalName}</span> · {company.slogan} · {company.website} · {company.phones}
    </footer>
  );
}

export function RateCardPaper({
  company,
  card,
  showSpecs = true,
  showTiers = true,
  showMoq = true,
  showBreakdown = true,
  showDescription = true,
  showTerms = true,
  showStamps = true,
  showInternalCosts = false,
}: {
  company: Company;
  card: RateCard;
  showSpecs?: boolean;
  showTiers?: boolean;
  showMoq?: boolean;
  showBreakdown?: boolean;
  showDescription?: boolean;
  showTerms?: boolean;
  showStamps?: boolean;
  showInternalCosts?: boolean;
}) {
  const cardItems = card.items || [];
  const categories = Array.from(new Set(cardItems.map((i) => i.category || "General")));
  const cardDivision = card.division === "signage" ? "signage" : "branding";
  const rateCurrency = card.currency || company.currencyCode;
  const rateSymbol = rateCurrency === company.currencyCode ? company.currencySymbol : "";

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <article className="document-sheet rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8">
        <Letterhead
          company={company}
          division={cardDivision}
          title={card.kind === "client" || card.kind === "client_contract" ? "FRAMEWORK RATE CARD" : "STANDARD TARIFF CARD"}
          number={card.code || "RATE-CARD"}
        />

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Meta
            rows={[
              { label: "AGREEMENT / TITLE", value: card.title },
              { label: "TYPE", value: card.kind === "client" || card.kind === "client_contract" ? "Client Framework SLA" : "Master Standard Tariff" },
              { label: "CLIENT", value: card.clientName || "All Clients / Touchline Standard" },
              { label: "DIVISION", value: divisionDisplayName(card.division, company) },
            ]}
          />
          <Meta
            rows={[
              { label: "RATE CODE", value: card.code || "—" },
              { label: "EFFECTIVE FROM", value: card.validFrom || "Immediate" },
              { label: "VALID UNTIL", value: card.validUntil || "Ongoing / Subject to Notice" },
              { label: "CURRENCY", value: `${card.currency || "KES"} (All prices VAT exclusive unless noted)` },
            ]}
          />
        </div>

        {showDescription && card.description && (
          <div className="mt-4 rounded-xl border border-line/80 bg-background/50 p-4 text-xs text-muted leading-relaxed">
            <strong className="text-ink">Scope &amp; Agreement: </strong>
            {card.description}
          </div>
        )}

        {categories.map((cat) => {
          const items = cardItems.filter((i) => (i.category || "General") === cat);
          return (
            <div key={cat} className="mt-6">
              <h3 className="border-b-2 border-action/40 pb-1 font-display text-sm font-bold uppercase tracking-wider text-ink flex items-center justify-between">
                <span>{cat}</span>
                <span className="text-xs font-normal text-muted lowercase">
                  ({items.length} {items.length === 1 ? "item" : "items"})
                </span>
              </h3>

              <div className="mt-2 overflow-x-auto">
                <table className="w-full border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-action/10">
                      <th className="border border-line px-3 py-2 text-left font-display text-xs uppercase tracking-wide">
                        Item &amp; Specification
                      </th>
                      <th className="border border-line px-3 py-2 text-center font-display text-xs uppercase tracking-wide w-20">
                        Unit
                      </th>
                      <th className="border border-line px-3 py-2 text-right font-display text-xs font-bold uppercase tracking-wide w-28">
                        Base Rate ({card.currency})
                      </th>
                      {showInternalCosts && (
                        <>
                          <th className="border border-line px-3 py-2 text-right font-display text-xs font-bold uppercase tracking-wide w-28 bg-amber-500/10 text-amber-900 dark:text-amber-200">
                            Floor Cost
                          </th>
                          <th className="border border-line px-3 py-2 text-center font-display text-xs font-bold uppercase tracking-wide w-24 bg-amber-500/10 text-amber-900 dark:text-amber-200">
                            Gross Margin
                          </th>
                        </>
                      )}
                      {showTiers && (
                        <th className="border border-line px-3 py-2 text-left font-display text-xs uppercase tracking-wide">
                          Volume Tier Breaks
                        </th>
                      )}
                      {showMoq && (
                        <th className="border border-line px-3 py-2 text-center font-display text-xs uppercase tracking-wide w-24">
                          MOQ / Lead
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <React.Fragment key={item.id}>
                        <tr className="hover:bg-muted/10 transition-colors">
                          <td className="border border-line px-3 py-2.5">
                            <p className="font-semibold text-ink flex items-center gap-2">
                              <span>{item.name}</span>
                              {item.breakdownItems && item.breakdownItems.length > 0 && (
                                <span className="inline-flex items-center rounded-full bg-action/10 px-1.5 py-0.2 text-[10px] font-semibold text-action border border-action/20">
                                  🧩 {item.breakdownItems.length} BOM
                                </span>
                              )}
                            </p>
                            {showSpecs && item.sizeSpec && (
                              <span className="inline-block rounded bg-muted/15 px-1.5 py-0.5 text-2xs font-mono text-muted mr-1 mt-0.5">
                                {item.sizeSpec}
                              </span>
                            )}
                            {showSpecs && item.description && (
                              <p className="text-xs text-muted mt-0.5">{item.description}</p>
                            )}
                          </td>
                          <td className="border border-line px-3 py-2.5 text-center font-mono text-muted">{item.unit}</td>
                          <td className="border border-line px-3 py-2.5 text-right font-mono font-bold text-ink">
                            {formatCurrency(item.baseRateCents, rateCurrency, rateSymbol)}
                          </td>
                          {showInternalCosts && (
                            <>
                              <td className="border border-line px-3 py-2.5 text-right font-mono text-muted bg-amber-500/5">
                                {(item.floorCostCents ?? 0) > 0 ? formatCurrency(item.floorCostCents!, rateCurrency, rateSymbol) : "—"}
                              </td>
                              <td className="border border-line px-3 py-2.5 text-center font-mono bg-amber-500/5">
                                {(() => {
                                  if (!item.baseRateCents || !item.floorCostCents) return <span className="text-2xs text-muted">—</span>;
                                  const m = Math.round(((item.baseRateCents - item.floorCostCents) / item.baseRateCents) * 100);
                                  const tone = m >= 40
                                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                                    : m >= 25
                                    ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30"
                                    : "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30";
                                  return (
                                    <span className={`inline-block rounded-full border px-2 py-0.5 text-2xs font-bold ${tone}`}>
                                      +{m}%
                                    </span>
                                  );
                                })()}
                              </td>
                            </>
                          )}
                          {showTiers && (
                            <td className="border border-line px-3 py-2.5">
                              {item.tiers && item.tiers.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                  {item.tiers.map((t, idx) => (
                                    <span
                                      key={idx}
                                      className="inline-flex items-center gap-1 rounded bg-action/10 px-2 py-0.5 font-mono text-2xs font-semibold text-ink"
                                    >
                                      <span>{t.minQty}+ {item.unit}:</span>
                                      <span className="text-action font-bold">{formatCurrency(t.rateCents, rateCurrency, rateSymbol)}</span>
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-xs text-muted">Standard flat rate</span>
                              )}
                            </td>
                          )}
                          {showMoq && (
                            <td className="border border-line px-3 py-2.5 text-center text-xs text-muted">
                              <div>MOQ: <span className="font-semibold text-ink">{item.minOrderQty || 1}</span></div>
                              {item.leadTimeDays ? <div className="text-2xs">{item.leadTimeDays}d lead</div> : null}
                            </td>
                          )}
                        </tr>

                        {/* BOM Sub-components breakdown */}
                        {showBreakdown && item.breakdownItems && item.breakdownItems.length > 0 && (
                          item.breakdownItems.map((bi) => (
                            <tr key={bi.id} className="bg-background/40 text-xs text-muted">
                              <td className="border border-line/50 px-3 py-1 pl-6">
                                <span className="mr-1 text-action">★</span>
                                <span className="font-medium text-ink/85">{bi.name}</span>
                                <span className="ml-2 text-2xs text-muted/70 font-mono">({bi.qty} {bi.unit})</span>
                              </td>
                              <td className="border border-line/50 px-3 py-1 text-center font-mono text-2xs text-muted">
                                {bi.unit}
                              </td>
                              <td className="border border-line/50 px-3 py-1 text-right font-mono text-xs tabular-nums text-muted">
                                {formatCurrency(bi.unitPriceCents, rateCurrency, rateSymbol)}
                              </td>
                              {showInternalCosts && (
                                <>
                                  <td className="border border-line/50 px-3 py-1 text-right font-mono text-2xs text-muted bg-amber-500/5">
                                    {formatCurrency(bi.qty * bi.unitPriceCents, rateCurrency, rateSymbol)}
                                  </td>
                                  <td className="border border-line/50 px-3 py-1 text-center text-2xs text-muted bg-amber-500/5">
                                    component
                                  </td>
                                </>
                              )}
                              {showTiers && (
                                <td className="border border-line/50 px-3 py-1 text-2xs text-muted italic">
                                  Raw material
                                </td>
                              )}
                              {showMoq && (
                                <td className="border border-line/50 px-3 py-1 text-center text-2xs text-muted">
                                  —
                                </td>
                              )}
                            </tr>
                          ))
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}

        {showTerms && card.terms && (
          <section className="mt-6 rounded-xl border border-line bg-background/30 p-4">
            <h4 className="font-display text-xs font-bold uppercase tracking-wider text-action">
              Terms &amp; Framework Conditions
            </h4>
            <p className="mt-1 text-xs text-muted leading-relaxed whitespace-pre-wrap">{card.terms}</p>
          </section>
        )}

        {/* Signature & Stamp Section */}
        {showStamps && (
          <section className="print-avoid-break mt-6 grid gap-6 border-t border-line/80 pt-6 sm:grid-cols-2">
            <CompanyAuthority caption="For Touchline Branding Ltd" />
            {card.kind === "client" || card.kind === "client_contract" ? (
              <div className="customer-stamp">
                <p className="font-display text-xs font-bold uppercase tracking-wide text-ink mb-1">
                  {card.clientName || "Client"} Acceptance &amp; Chop
                </p>
                <p className="text-2xs text-muted mb-2">Confirmed agreement of contracted rate tariff</p>
                {card.acceptedBy ? (
                  <div className="grid gap-1 text-xs text-muted">
                    <p>Accepted by: <strong className="text-ink">{card.acceptedBy}</strong></p>
                    {card.acceptedDesignation ? <p>Designation: <strong className="text-ink">{card.acceptedDesignation}</strong></p> : null}
                    <p>Date: <strong className="text-ink">{card.acceptedAt ? new Date(card.acceptedAt).toLocaleDateString("en-KE", { timeZone: "Africa/Nairobi" }) : ""}</strong></p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <div className="flex h-20 items-center justify-center rounded-lg border border-line/60 bg-white p-2">
                        {card.acceptedSignature ? <img src={card.acceptedSignature} alt="Client signature" className="max-h-full max-w-full object-contain" /> : <span>Signature</span>}
                      </div>
                      <div className="flex h-20 items-center justify-center rounded-lg border border-line/60 bg-white p-2">
                        {card.acceptedStampData ? <img src={card.acceptedStampData} alt="Client company stamp" className="max-h-full max-w-full object-contain" /> : <span>Company stamp</span>}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="h-20 border-2 border-dashed border-line/60 rounded-lg flex items-center justify-center text-xs text-muted/60">
                    Company Stamp / Authorized Signatory
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-line/50 p-4 text-xs text-muted flex flex-col justify-between">
                <p className="font-semibold text-ink">Master Tariff Verification</p>
                <p className="mt-1 text-2xs">
                  These rates reflect Touchline Branding Ltd approved commercial catalogue rates. Quotes generated under this tariff inherit valid terms.
                </p>
                <p className="mt-3 font-mono text-2xs text-muted/80">Ref: {card.code} · v{card.version || 1}</p>
              </div>
            )}
          </section>
        )}

        <Footer company={company} />
      </article>
    </div>
  );
}

