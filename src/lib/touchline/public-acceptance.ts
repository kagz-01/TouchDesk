import type { JobCard, Quotation } from "./types.ts";

export function preparePublicAcceptance(
  input: { acceptedName: unknown; lpoNumber?: unknown; notes?: unknown },
  quoteStatus: string,
  validityUntil: string,
  today: string,
): { acceptedName: string; lpoNumber: string; notes: string } {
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

export function customerVisibleQuotation(quote: Quotation): Quotation {
  return {
    ...quote,
    lines: quote.lines.map((line) => ({ ...line, breakdownItems: [] })),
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

export function customerVisibleJobCard(jobCard: JobCard): JobCard {
  return {
    ...jobCard,
    lines: jobCard.lines.map((line) => ({ ...line, breakdownItems: [] })),
    companyRep: "",
    internalNotes: "",
  };
}
