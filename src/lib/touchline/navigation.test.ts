import assert from "node:assert/strict";
import test from "node:test";
import { visibleNavigationGroups } from "./navigation.ts";

const groups = [
  { id: "sales", items: ["/clients", "/requests", "/quotes", "/rate-cards"].map((href) => ({ href })) },
  { id: "operations", items: ["/jobs", "/job-cards", "/deliveries", "/catalog", "/suppliers"].map((href) => ({ href })) },
  { id: "finance", items: ["/invoices", "/payments", "/reports"].map((href) => ({ href })) },
  { id: "company", items: ["/stamps", "/compliance", "/guide", "/settings"].map((href) => ({ href })) },
];

const paths = (role: string, permissions: Record<string, boolean> = {}) =>
  visibleNavigationGroups(groups, role, permissions).flatMap((group) => group.items.map((item) => item.href));

test("preset sales, operations, and finance roles see their intended navigation", () => {
  assert.deepEqual(paths("sales"), ["/clients", "/requests", "/quotes", "/rate-cards"]);
  assert.deepEqual(paths("operations"), ["/jobs", "/job-cards", "/deliveries", "/catalog"]);
  assert.deepEqual(paths("finance"), ["/invoices", "/payments", "/reports"]);
});

test("custom roles see only modules granted by their permission map", () => {
  assert.deepEqual(
    paths("field-coordinator", { viewOperations: true, write: false }),
    ["/jobs", "/job-cards", "/deliveries", "/catalog", "/suppliers", "/compliance", "/guide"],
  );
  assert.deepEqual(
    paths("finance-lead", { viewFinancials: true }),
    ["/invoices", "/payments", "/reports"],
  );
  assert.deepEqual(
    paths("field-representative", { viewRequests: true }),
    ["/requests"],
  );
});

test("custom company links require the corresponding admin grants", () => {
  assert.deepEqual(
    paths("access-manager", { manageTeam: true }),
    ["/settings"],
  );
});
