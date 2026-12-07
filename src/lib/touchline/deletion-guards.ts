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
