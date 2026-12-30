import type { Division } from "./types.ts";
import {
  DASHBOARD_METRICS,
  type DashboardCardId,
  type DashboardMetricId,
} from "./workspace-config.ts";

export type DashboardCardVisibility = {
  financials: boolean;
  operations: boolean;
  requests: boolean;
  customForms: boolean;
};

export function filterDashboardMetrics(
  metrics: readonly DashboardMetricId[],
  visibility: Pick<DashboardCardVisibility, "financials" | "operations">,
): DashboardMetricId[] {
  return metrics.filter((metricId) => {
    const metric = DASHBOARD_METRICS.find((item) => item.id === metricId);
    if (!metric) throw new Error(`Dashboard metric "${metricId}" is not registered.`);
    return metric.access === "financials" ? visibility.financials : visibility.operations;
  });
}

type DashboardQuoteMetric = {
  division: string;
  status: string;
  updatedAt: string;
};

type DashboardJobMetric = {
  division: string;
  stage: string;
  deadline: string;
};

type DashboardInvoiceMetric = {
  division: string;
  kind: string;
  status: string;
  balanceCents: number;
};

export type DashboardDivisionStats = {
  quotesThisMonth: number;
  awaiting: number;
  approved: number;
  winRateBps: number;
  jobsDue: number;
  owedCents: number;
  overdueCents: number;
  collectedThisMonthCents: number;
};

export function filterDashboardCards(
  cards: readonly DashboardCardId[],
  visibility: DashboardCardVisibility,
): DashboardCardId[] {
  return cards.filter((card) => {
    if (card === "collected-mtd" || card === "unpaid-invoices" || card === "sales-pipeline") {
      return visibility.financials;
    }
    if (card === "production-due") return visibility.operations;
    if (card === "requests-shortcut") return visibility.requests;
    return visibility.customForms;
  });
}

export function filterDashboardAlarms<T extends { division?: Division }>(
  alarms: readonly T[],
  division: "all" | Division,
): T[] {
  return division === "all"
    ? [...alarms]
    : alarms.filter((alarm) => !alarm.division || alarm.division === division);
}

export function filterDashboardNewRequests<T extends { division: Division }>(
  requests: readonly T[],
  division: "all" | Division,
): T[] {
  return division === "all"
    ? [...requests]
    : requests.filter((request) => request.division === division);
}

export function dashboardDivisionStats(
  division: "all" | Division,
  quotes: readonly DashboardQuoteMetric[],
  jobs: readonly DashboardJobMetric[],
  invoices: readonly DashboardInvoiceMetric[],
  collectedThisMonthCents: number,
  month: string,
  dueBy: string,
): DashboardDivisionStats {
  const inDivision = (row: { division: string }) =>
    division === "all" || row.division === division;
  const divisionQuotes = quotes.filter(inDivision);
  const divisionJobs = jobs.filter(inDivision);
  const divisionInvoices = invoices.filter(inDivision);
  const approved = divisionQuotes.filter((quote) =>
    ["approved", "accepted"].includes(quote.status),
  ).length;
  const closed = divisionQuotes.filter((quote) =>
    ["approved", "accepted", "rejected", "expired"].includes(quote.status),
  ).length;

  return {
    quotesThisMonth: divisionQuotes.filter((quote) =>
      quote.updatedAt.startsWith(month),
    ).length,
    awaiting: divisionQuotes.filter((quote) =>
      ["sent", "viewed"].includes(quote.status),
    ).length,
    approved,
    winRateBps: closed ? Math.round((approved / closed) * 10000) : 0,
    jobsDue: divisionJobs.filter(
      (job) =>
        job.deadline &&
        job.deadline <= dueBy &&
        !["Completed", "Cancelled"].includes(job.stage),
    ).length,
    owedCents: divisionInvoices
      .filter((invoice) => invoice.kind !== "proforma" && invoice.balanceCents > 0)
      .reduce((sum, invoice) => sum + invoice.balanceCents, 0),
    overdueCents: divisionInvoices
      .filter((invoice) => invoice.status === "overdue")
      .reduce((sum, invoice) => sum + invoice.balanceCents, 0),
    collectedThisMonthCents,
  };
}
