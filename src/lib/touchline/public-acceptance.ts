import type { Sql } from "@/lib/db";
import { hideCosts } from "./permissions.ts";
import type { Invoice, JobCard, Quotation, RateCard } from "./types.ts";

type PublicAcceptance = { acceptedName: string; lpoNumber: string; notes: string };

export function preparePublicAcceptance(
  input: { acceptedName: unknown; lpoNumber?: unknown; notes?: unknown },
  quoteStatus: string,
  validityUntil: string,
  today: string,
): PublicAcceptance {
  if (!["approved", "sent", "viewed"].includes(quoteStatus)) {
    throw new Error("This quotation is no longer available for acceptance.");
  }
  if (validityUntil && validityUntil < today) {
    throw new Error("This quotation has expired and cannot be accepted.");
  }

  const acceptedName = String(input.acceptedName ?? "").trim();
  const lpoNumber = String(input.lpoNumber ?? "").trim();
  const notes = String(input.notes ?? "").trim();
  if (!acceptedName) throw new Error("Accepted by is required.");
  if (acceptedName.length > 160) throw new Error("Accepted by must be 160 characters or fewer.");
  if (lpoNumber.length > 80) throw new Error("LPO number must be 80 characters or fewer.");
  if (notes.length > 1000) throw new Error("Acceptance notes must be 1000 characters or fewer.");

  return { acceptedName, lpoNumber, notes };
}

export async function recordPublicAcceptance(
  sql: Sql,
  companyId: string,
  quoteId: string,
  acceptance: PublicAcceptance,
  acceptedAt: string,
): Promise<void> {
  const updated = await sql<{ id: string }>`
    update quotations set
      status = 'accepted',
      accepted_by = ${acceptance.acceptedName},
      accepted_at = ${acceptedAt},
      accepted_lpo = ${acceptance.lpoNumber},
      accepted_notes = ${acceptance.notes},
      updated_at = now()
    where id = ${quoteId} and company_id = ${companyId}
      and status in ('approved', 'sent', 'viewed') and accepted_at is null
    returning id
  `;
  if (!updated.length) throw new Error("This quotation is no longer available for acceptance.");
}

export function customerVisibleQuotation(quote: Quotation): Quotation {
  const costSafe = hideCosts("viewer", quote);
  return {
    ...costSafe,
    lines: costSafe.lines.map((line) => ({ ...line, breakdownItems: [] })),
    internalNotes: "",
    costNotes: "",
    preparedBy: "",
    createdBy: "",
    submittedBy: "",
    approvedBy: "",
    approvedAt: "",
    acceptedBy: "",
    acceptedAt: "",
    acceptedLpo: "",
    acceptedNotes: "",
  };
}

export function customerVisibleInvoice(invoice: Invoice): Invoice {
  const costSafe = hideCosts("viewer", invoice);
  return {
    ...costSafe,
    lines: costSafe.lines.map((line) => ({ ...line, breakdownItems: [] })),
  };
}

export function customerVisibleJobCard(jobCard: JobCard): JobCard {
  return {
    ...jobCard,
    lines: jobCard.lines.map((line) => ({
      ...line,
      unitPriceCents: 0,
      totalCents: 0,
      breakdownItems: [],
    })),
    pricingMode: "technical_no_prices",
    subtotalCents: 0,
    vatCents: 0,
    grandCents: 0,
    companyRep: "",
    internalNotes: "",
  };
}

export function customerVisibleRateCard(rateCard: RateCard): RateCard {
  return {
    ...rateCard,
    items: rateCard.items?.map((item) => ({
      ...item,
      floorCostCents: 0,
      breakdownItems: [],
      notes: "",
    })),
  };
}
