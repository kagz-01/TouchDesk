import assert from "node:assert/strict";
import test from "node:test";
import {
  dashboardDivisionStats,
  filterDashboardAlarms,
  filterDashboardCards,
  filterDashboardMetrics,
  filterDashboardNewRequests,
} from "./dashboard-metrics.ts";

test("dashboard cards preserve configured order and enforce role visibility", () => {
  const cards = [
    "custom-forms-shortcut",
    "collected-mtd",
    "requests-shortcut",
    "production-due",
  ] as const;
  assert.deepEqual(
    filterDashboardCards(cards, {
      financials: false,
      operations: true,
      requests: false,
      customForms: true,
    }),
    ["custom-forms-shortcut", "production-due"],
  );
});

test("the Forms dashboard shortcut stays hidden until a published form is available", () => {
  assert.deepEqual(
    filterDashboardCards(["custom-forms-shortcut"], {
      financials: true,
      operations: true,
      requests: true,
      customForms: false,
    }),
    [],
  );
  assert.deepEqual(
    filterDashboardCards(["custom-forms-shortcut"], {
      financials: true,
      operations: true,
      requests: true,
      customForms: true,
    }),
    ["custom-forms-shortcut"],
  );
});

test("custom dashboard metrics follow financial and operations permissions", () => {
  const metrics = ["collected-mtd", "production-due"] as const;
  assert.deepEqual(
    filterDashboardMetrics(metrics, { financials: false, operations: true }),
    ["production-due"],
  );
  assert.deepEqual(
    filterDashboardMetrics(metrics, { financials: true, operations: false }),
    ["collected-mtd"],
  );
});

test("dashboard alarm filter scopes division alerts and retains company-wide alerts", () => {
  const alarms = [
    { id: "branding-job", division: "branding" as const },
    { id: "signage-job", division: "signage" as const },
    { id: "company-compliance" },
  ];

  assert.deepEqual(
    filterDashboardAlarms(alarms, "branding").map((alarm) => alarm.id),
    ["branding-job", "company-compliance"],
  );
  assert.deepEqual(
    filterDashboardAlarms(alarms, "all").map((alarm) => alarm.id),
    ["branding-job", "signage-job", "company-compliance"],
  );
});

test("dashboard new-request queue follows the selected division", () => {
  const requests = [
    { id: "branding-request", division: "branding" as const },
    { id: "signage-request", division: "signage" as const },
  ];

  assert.deepEqual(
    filterDashboardNewRequests(requests, "branding").map((request) => request.id),
    ["branding-request"],
  );
  assert.deepEqual(
    filterDashboardNewRequests(requests, "all").map((request) => request.id),
    ["branding-request", "signage-request"],
  );
});

test("dashboard division stats scope pipeline, production, and financial metrics", () => {
  const quotes = [
    { division: "branding", status: "accepted", updatedAt: "2026-04-04" },
    { division: "signage", status: "viewed", updatedAt: "2026-04-05" },
  ];
  const jobs = [
    { division: "branding", stage: "Production / Sourcing", deadline: "2026-04-10" },
    { division: "signage", stage: "Completed", deadline: "2026-04-08" },
  ];
  const invoices = [
    { division: "branding", kind: "tax", status: "overdue", balanceCents: 5000 },
    { division: "signage", kind: "tax", status: "sent", balanceCents: 3000 },
  ];

  assert.deepEqual(
    dashboardDivisionStats("branding", quotes, jobs, invoices, 1200, "2026-04", "2026-04-11"),
    {
      quotesThisMonth: 1,
      awaiting: 0,
      approved: 1,
      winRateBps: 10000,
      jobsDue: 1,
      owedCents: 5000,
      overdueCents: 5000,
      collectedThisMonthCents: 1200,
    },
  );
  assert.equal(
    dashboardDivisionStats("signage", quotes, jobs, invoices, 800, "2026-04", "2026-04-11").jobsDue,
    0,
  );
  assert.equal(
    dashboardDivisionStats("all", quotes, jobs, invoices, 2000, "2026-04", "2026-04-11").owedCents,
    8000,
  );
});
