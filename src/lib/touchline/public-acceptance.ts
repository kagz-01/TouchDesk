import type { Sql } from "@/lib/db";
import { hideCosts } from "./permissions.ts";
import type { Invoice, JobCard, Quotation, RateCard } from "./types.ts";

type PublicAcceptance = {
  acceptedName: string;
  lpoNumber: string;
  notes: string;
  signatureData: string;
  stampData: string;
};

type PublicRateCardAcceptance = {
  acceptedName: string;
  designation: string;
  signatureData: string;
  stampData: string;
};

export function preparePublicAcceptance(
  input: { acceptedName: unknown; lpoNumber?: unknown; notes?: unknown; signatureData?: unknown; stampData?: unknown },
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
  const signatureData = String(input.signatureData ?? "");
  const stampData = String(input.stampData ?? "");
  if (!acceptedName) throw new Error("Accepted by is required.");
  if (acceptedName.length > 160) throw new Error("Accepted by must be 160 characters or fewer.");
  if (lpoNumber.length > 80) throw new Error("LPO number must be 80 characters or fewer.");
  if (notes.length > 1000) throw new Error("Acceptance notes must be 1000 characters or fewer.");
  if (!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(signatureData)) throw new Error("Please sign on screen first.");
  if (signatureData.length > 1_500_000) throw new Error("Signature data is too large.");
  if (stampData && !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(stampData)) throw new Error("Invalid stamp image.");
  if (stampData.length > 2_000_000) throw new Error("Stamp image is too large.");

  return { acceptedName, lpoNumber, notes, signatureData, stampData };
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
      accepted_signature = ${acceptance.signatureData},
      accepted_stamp_data = ${acceptance.stampData},
      updated_at = now()
    where id = ${quoteId} and company_id = ${companyId}
      and status in ('approved', 'sent', 'viewed') and accepted_at is null
    returning id
  `;
  if (!updated.length) throw new Error("This quotation is no longer available for acceptance.");
}

export function preparePublicRateCardAcceptance(
  input: { acceptedName: unknown; designation?: unknown; signatureData?: unknown; stampData?: unknown },
  cardKind: string,
  cardStatus: string,
  validFrom: string,
  validUntil: string,
  today: string,
): PublicRateCardAcceptance {
  if (!["client", "client_contract"].includes(cardKind)) {
    throw new Error("Only client rate agreements can be accepted online.");
  }
  if (cardStatus !== "active") {
    throw new Error("This rate agreement is not active.");
  }
  if (validFrom && validFrom > today) {
    throw new Error("This rate agreement is not effective yet.");
  }
  if (validUntil && validUntil < today) {
    throw new Error("This rate agreement has expired.");
  }

  const acceptedName = String(input.acceptedName ?? "").trim();
  const designation = String(input.designation ?? "").trim();
  const signatureData = String(input.signatureData ?? "");
  const stampData = String(input.stampData ?? "");
  if (!acceptedName) throw new Error("Accepted by is required.");
  if (acceptedName.length > 160) throw new Error("Accepted by must be 160 characters or fewer.");
  if (designation.length > 160) throw new Error("Designation must be 160 characters or fewer.");
  if (!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(signatureData)) throw new Error("Please sign on screen first.");
  if (signatureData.length > 1_500_000) throw new Error("Signature data is too large.");
  if (stampData && !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(stampData)) throw new Error("Invalid stamp image.");
  if (stampData.length > 2_000_000) throw new Error("Stamp image is too large.");

  return { acceptedName, designation, signatureData, stampData };
}

export async function recordPublicRateCardAcceptance(
  sql: Sql,
  companyId: string,
  rateCardId: string,
  acceptance: PublicRateCardAcceptance,
  acceptedAt: string,
  today: string,
): Promise<void> {
  const updated = await sql<{ id: string }>`
    update rate_cards set
      accepted_by = ${acceptance.acceptedName},
      accepted_designation = ${acceptance.designation},
      accepted_at = ${acceptedAt},
      accepted_signature = ${acceptance.signatureData},
      accepted_stamp_data = ${acceptance.stampData}
    where id = ${rateCardId} and company_id = ${companyId}
      and kind in ('client', 'client_contract') and status = 'active'
      and (valid_from is null or valid_from <= ${today}::date)
      and (valid_until is null or valid_until >= ${today}::date)
      and (accepted_at is null or accepted_at < updated_at)
    returning id
  `;
  if (!updated.length) throw new Error("This rate agreement is no longer available for acceptance.");
}

export function customerVisibleQuotation(quote: Quotation): Quotation {
  const costSafe = hideCosts("viewer", quote);
  const accepted = quote.status === "accepted";
  return {
    ...costSafe,
    lines: costSafe.lines.map((line) => ({ ...line, breakdownItems: [] })),
    internalNotes: "",
    costNotes: "",
    createdBy: "",
    submittedBy: "",
    approvedBy: "",
    approvedAt: "",
    acceptedBy: accepted ? quote.acceptedBy : "",
    acceptedAt: accepted ? quote.acceptedAt : "",
    acceptedLpo: accepted ? quote.acceptedLpo : "",
    acceptedNotes: accepted ? quote.acceptedNotes : "",
    acceptedSignature: accepted ? quote.acceptedSignature || "" : "",
    acceptedStampData: accepted ? quote.acceptedStampData || "" : "",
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
