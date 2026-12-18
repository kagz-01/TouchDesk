export type QuoteDeletionDependencies = {
  status: string;
  revisionFamilyCount: number;
  jobs: number;
  invoices: number;
  deliveries: number;
  jobCards: number;
  requests: number;
  files: number;
  shareLinks: number;
  shareEvents: number;
};

export function quoteDeletionBlockers(dependencies: QuoteDeletionDependencies): string[] {
  const blockers: string[] = [];
  if (dependencies.status !== "draft") blockers.push("only unissued draft quotations can be deleted");
  if (dependencies.revisionFamilyCount !== 1) blockers.push("quotation revision history must be preserved");

  const linkedRecords: [string, number][] = [
    ["production job(s)", dependencies.jobs],
    ["invoice(s)", dependencies.invoices],
    ["delivery note(s)", dependencies.deliveries],
    ["job card(s)", dependencies.jobCards],
    ["request(s)", dependencies.requests],
    ["file(s)", dependencies.files],
    ["share link(s)", dependencies.shareLinks],
    ["share event(s)", dependencies.shareEvents],
  ];
  for (const [label, count] of linkedRecords) {
    if (count > 0) blockers.push(`${count} linked ${label}`);
  }
  return blockers;
}

export type QuotePromotionDependencies = {
  status: string;
  revision: number;
  latestRevision: number;
  familyStatuses: string[];
  jobs: number;
  invoices: number;
  deliveries: number;
  jobCards: number;
  requests: number;
  allocations: number;
  files: number;
  shareLinks: number;
  shareEvents: number;
};

export function quotePromotionBlockers(dependencies: QuotePromotionDependencies): string[] {
  const blockers: string[] = [];
  if (dependencies.status !== "draft") blockers.push("only the latest draft revision can be promoted");
  if (dependencies.revision < 2 || dependencies.revision !== dependencies.latestRevision) {
    blockers.push("only the latest quotation revision can be promoted");
  }
  if (dependencies.familyStatuses.length < 2) blockers.push("quotation revision history was not found");
  if (dependencies.familyStatuses.some((status) => !["draft", "revised"].includes(status))) {
    blockers.push("issued or approved quotation history must be preserved");
  }

  const linkedRecords: [string, number][] = [
    ["production job(s)", dependencies.jobs],
    ["invoice(s)", dependencies.invoices],
    ["delivery note(s)", dependencies.deliveries],
    ["job card(s)", dependencies.jobCards],
    ["request(s)", dependencies.requests],
    ["quotation allocation(s)", dependencies.allocations],
    ["file(s)", dependencies.files],
    ["share link(s)", dependencies.shareLinks],
    ["share event(s)", dependencies.shareEvents],
  ];
  for (const [label, count] of linkedRecords) {
    if (count > 0) blockers.push(`${count} linked ${label}`);
  }
  return blockers;
}

export type DraftDocumentDeletionDependencies = {
  status: string;
  signed?: boolean;
  dispatched?: boolean;
  payments?: number;
  receipts?: number;
  creditNotes?: number;
  files: number;
  shareLinks: number;
};

export function draftDocumentDeletionBlockers(
  dependencies: DraftDocumentDeletionDependencies,
): string[] {
  const blockers: string[] = [];
  if (dependencies.status !== "draft") blockers.push("only unissued drafts can be deleted");
  if (dependencies.signed) blockers.push("signed documents must be preserved");
  if (dependencies.dispatched) blockers.push("dispatched documents must be preserved");

  const linkedRecords: [string, number][] = [
    ["payment(s)", dependencies.payments ?? 0],
    ["receipt(s)", dependencies.receipts ?? 0],
    ["credit note(s)", dependencies.creditNotes ?? 0],
    ["file(s)", dependencies.files],
    ["share link(s)", dependencies.shareLinks],
  ];
  for (const [label, count] of linkedRecords) {
    if (count > 0) blockers.push(`${count} linked ${label}`);
  }
  return blockers;
}

export type ClientDeletionDependencies = {
  quotations: number;
  invoices: number;
  jobs: number;
  deliveries: number;
  jobCards: number;
  payments: number;
  receipts: number;
  creditNotes: number;
  files: number;
  rateCards: number;
  shareLinks: number;
};

export function clientDeletionBlockers(dependencies: ClientDeletionDependencies): string[] {
  const linkedRecords: [string, number][] = [
    ["quotation(s)", dependencies.quotations],
    ["invoice(s)", dependencies.invoices],
    ["production job(s)", dependencies.jobs],
    ["delivery note(s)", dependencies.deliveries],
    ["job card(s)", dependencies.jobCards],
    ["payment(s)", dependencies.payments],
    ["receipt(s)", dependencies.receipts],
    ["credit note(s)", dependencies.creditNotes],
    ["file(s)", dependencies.files],
    ["rate card(s)", dependencies.rateCards],
    ["share link record(s)", dependencies.shareLinks],
  ];
  return linkedRecords
    .filter(([, count]) => count > 0)
    .map(([label, count]) => `${count} linked ${label}`);
}
