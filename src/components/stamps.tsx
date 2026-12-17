import { todayNairobi } from "@/lib/touchline/money";

/** Day-month-year, same order as the Eagle fiscal slip (30-10-2026). */
export function stampDate(value?: string | null): string {
  const raw = (value || "").trim().slice(0, 10);
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : todayNairobi();
  const [year, month, day] = iso.split("-");
  return `${day}-${month}-${year}`;
}

/** Rectangular chop. The signature is the boss's and stays in the artwork. Only the date is drawn. */
export function DatedSignStamp({ date }: { date?: string | null }) {
  const shown = stampDate(date);
  return (
    <figure className="stamp-auth">
      <img src="/brand/stamp-auth.png" alt="Touchline authorised signature" />
      <span className="stamp-date">{shown}</span>
      <figcaption className="sr-only">Authorised on {shown}</figcaption>
    </figure>
  );
}

/** Round company seal. No date — the signature is already in the centre. */
export function RoundSeal() {
  return <img src="/brand/stamp-round.png" alt="Touchline Branding Ltd company seal" className="stamp-round" />;
}

/**
 * Company side only.
 * Quotation, invoice, delivery (released by us) and receipt.
 * Never in the customer acceptance / received-by box.
 * Cheque face is not stamped with the dated chop — that waits for the cheque scan.
 */
export function CompanyAuthority({ date, caption }: { date?: string | null; caption?: string }) {
  return (
    <div className="company-authority">
      <p className="font-display text-xs font-bold uppercase tracking-wide">{caption || "For Touchline Branding Ltd"}</p>
      <div className="stamp-pair">
        <DatedSignStamp date={date} />
        <RoundSeal />
      </div>
    </div>
  );
}

/** Customer-provided stamp, or an empty space reserved for an offline signature. */
export function CustomerStampBox({ stampData }: { stampData?: string }) {
  return (
    <div className="customer-stamp">
      {stampData ? (
        <img src={stampData} alt="Customer company stamp" className="max-h-24 max-w-full object-contain" />
      ) : (
        <p>Customer stamp</p>
      )}
    </div>
  );
}
