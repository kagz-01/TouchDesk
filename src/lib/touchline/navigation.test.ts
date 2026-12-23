import assert from "node:assert/strict";
import test from "node:test";
import { presetPermissions } from "./permissions.ts";
import { navigationItemMatchesLocation, visibleNavigationGroups } from "./navigation.ts";
import type { Role } from "./types.ts";

const groups = [
  { id: "sales", items: ["/clients", "/requests", "/quotes", "/rate-cards"].map((href) => ({ href })) },
  { id: "operations", items: ["/jobs", "/job-cards", "/deliveries", "/catalog", "/suppliers"].map((href) => ({ href })) },
  { id: "finance", items: ["/invoices", "/payments", "/reports"].map((href) => ({ href })) },
  {
    id: "forms",
    items: [
      { href: "/forms" },
      { href: "/forms?kind=purchase_requisition" },
      { href: "/forms?kind=purchase_order" },
      { href: "/forms?kind=goods_received" },
      { href: "/forms?kind=material_requisition" },
      { href: "/forms?kind=variation_order" },
      { href: "/forms?kind=work_service_request" },
    ],
  },
  { id: "company", items: ["/stamps", "/compliance", "/guide", "/settings"].map((href) => ({ href })) },
];

const paths = (role: string, permissions: Record<string, boolean> = {}) =>
  visibleNavigationGroups(groups, role, permissions).flatMap((group) => group.items.map((item) => item.href));

test("the six preset roles see only their intended navigation modules", () => {
  const expected: Record<Role, string[]> = {
    boss: [
      "/clients", "/requests", "/quotes", "/rate-cards",
      "/jobs", "/job-cards", "/deliveries", "/catalog", "/suppliers",
      "/invoices", "/payments", "/reports",
      "/forms", "/forms?kind=purchase_requisition", "/forms?kind=purchase_order",
      "/forms?kind=goods_received", "/forms?kind=material_requisition",
      "/forms?kind=variation_order", "/forms?kind=work_service_request",
      "/stamps", "/compliance", "/guide", "/settings",
    ],
    admin: [
      "/clients", "/requests", "/quotes", "/rate-cards",
      "/jobs", "/job-cards", "/deliveries", "/catalog", "/suppliers",
      "/invoices", "/payments", "/reports",
      "/forms", "/forms?kind=purchase_requisition", "/forms?kind=purchase_order",
      "/forms?kind=goods_received", "/forms?kind=material_requisition",
      "/forms?kind=variation_order", "/forms?kind=work_service_request",
      "/stamps", "/compliance", "/guide", "/settings",
    ],
    sales: [
      "/clients", "/requests", "/quotes", "/rate-cards",
      "/forms", "/forms?kind=purchase_requisition", "/forms?kind=purchase_order",
      "/forms?kind=goods_received", "/forms?kind=material_requisition",
      "/forms?kind=variation_order", "/forms?kind=work_service_request",
    ],
    operations: [
      "/jobs", "/job-cards", "/deliveries", "/catalog",
      "/forms", "/forms?kind=purchase_requisition", "/forms?kind=purchase_order",
      "/forms?kind=goods_received", "/forms?kind=material_requisition",
      "/forms?kind=variation_order", "/forms?kind=work_service_request",
    ],
    finance: [
      "/invoices", "/payments", "/reports",
      "/forms", "/forms?kind=purchase_requisition", "/forms?kind=purchase_order",
      "/forms?kind=goods_received", "/forms?kind=material_requisition",
      "/forms?kind=variation_order", "/forms?kind=work_service_request", "/settings",
    ],
    viewer: [
      "/jobs", "/job-cards", "/deliveries", "/catalog",
      "/forms", "/forms?kind=purchase_requisition", "/forms?kind=purchase_order",
      "/forms?kind=goods_received", "/forms?kind=material_requisition",
      "/forms?kind=variation_order", "/forms?kind=work_service_request",
      "/compliance", "/guide",
    ],
  };

  for (const role of Object.keys(expected) as Role[]) {
    assert.deepEqual(paths(role, presetPermissions(role)), expected[role], role);
  }
});

test("filtered form navigation highlights only its matching form type", () => {
  const search = { kind: "purchase_order" };
  assert.equal(navigationItemMatchesLocation("/forms", "/forms", search, true), false);
  assert.equal(navigationItemMatchesLocation("/forms?kind=purchase_order", "/forms", search), true);
  assert.equal(navigationItemMatchesLocation("/forms?kind=goods_received", "/forms", search), false);
  assert.equal(navigationItemMatchesLocation("/forms", "/forms", {}, true), true);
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
