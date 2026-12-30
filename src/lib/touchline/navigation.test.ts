import assert from "node:assert/strict";
import test from "node:test";
import { presetPermissions } from "./permissions.ts";
import {
  hideUnavailableCustomFormNavigation,
  navigationItemMatchesLocation,
  visibleNavigationGroups,
} from "./navigation.ts";
import type { Role } from "./types.ts";

const groups = [
  { id: "sales", items: ["/clients", "/requests", "/quotes", "/rate-cards"].map((href) => ({ href })) },
  { id: "operations", items: ["/jobs", "/job-cards", "/deliveries", "/catalog", "/suppliers"].map((href) => ({ href })) },
  { id: "finance", items: ["/invoices", "/payments", "/reports"].map((href) => ({ href })) },
  {
    id: "forms",
    items: [
      { href: "/forms" },
      { href: "/custom-forms" },
      { href: "/forms?create=purchase_requisition", requiresManageForms: true },
      { href: "/forms?create=purchase_order", requiresManageForms: true },
      { href: "/forms?create=goods_received", requiresManageForms: true },
      { href: "/forms?create=material_requisition", requiresManageForms: true },
      { href: "/forms?create=variation_order", requiresManageForms: true },
      { href: "/forms?create=work_service_request", requiresManageForms: true },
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
      "/forms", "/custom-forms", "/forms?create=purchase_requisition", "/forms?create=purchase_order",
      "/forms?create=goods_received", "/forms?create=material_requisition",
      "/forms?create=variation_order", "/forms?create=work_service_request",
      "/stamps", "/compliance", "/guide", "/settings",
    ],
    admin: [
      "/clients", "/requests", "/quotes", "/rate-cards",
      "/jobs", "/job-cards", "/deliveries", "/catalog", "/suppliers",
      "/invoices", "/payments", "/reports",
      "/forms", "/custom-forms", "/forms?create=purchase_requisition", "/forms?create=purchase_order",
      "/forms?create=goods_received", "/forms?create=material_requisition",
      "/forms?create=variation_order", "/forms?create=work_service_request",
      "/stamps", "/compliance", "/guide", "/settings",
    ],
    sales: [
      "/clients", "/requests", "/quotes", "/rate-cards",
      "/forms", "/custom-forms", "/forms?create=purchase_requisition", "/forms?create=purchase_order",
      "/forms?create=goods_received", "/forms?create=material_requisition",
      "/forms?create=variation_order", "/forms?create=work_service_request",
    ],
    operations: [
      "/jobs", "/job-cards", "/deliveries", "/catalog",
      "/forms", "/custom-forms", "/forms?create=purchase_requisition", "/forms?create=purchase_order",
      "/forms?create=goods_received", "/forms?create=material_requisition",
      "/forms?create=variation_order", "/forms?create=work_service_request",
    ],
    finance: [
      "/invoices", "/payments", "/reports",
      "/forms", "/custom-forms", "/forms?create=purchase_requisition", "/forms?create=purchase_order",
      "/forms?create=goods_received", "/forms?create=material_requisition",
      "/forms?create=variation_order", "/forms?create=work_service_request", "/settings",
    ],
    viewer: [
      "/jobs", "/job-cards", "/deliveries", "/catalog", "/forms", "/custom-forms",
      "/compliance", "/guide",
    ],
  };

  for (const role of Object.keys(expected) as Role[]) {
    assert.deepEqual(paths(role, presetPermissions(role)), expected[role], role);
  }
});

test("filtered form navigation highlights only its matching form type", () => {
  const search = { kind: "purchase_order" };
  assert.equal(navigationItemMatchesLocation("/forms", "/forms", search, ["create"]), true);
  assert.equal(navigationItemMatchesLocation("/forms?kind=purchase_order", "/forms", search), true);
  assert.equal(navigationItemMatchesLocation("/forms?kind=goods_received", "/forms", search), false);
  assert.equal(
    navigationItemMatchesLocation("/forms?create=purchase_order", "/forms", { create: "purchase_order" }),
    true,
  );
  assert.equal(
    navigationItemMatchesLocation("/forms", "/forms", { create: "purchase_order" }, ["create"]),
    false,
  );
  assert.equal(navigationItemMatchesLocation("/forms", "/forms", {}), true);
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

test("form creation shortcuts require form-management permission", () => {
  assert.deepEqual(paths("form-reader", { viewForms: true, manageForms: false }), ["/forms", "/custom-forms"]);
});

test("the shared custom Forms entry appears only while the company has a published form", () => {
  const forms = [
    { id: "forms", items: [{ href: "/forms" }, { href: "/custom-forms" }] },
  ];

  assert.deepEqual(
    hideUnavailableCustomFormNavigation(forms, false).flatMap((group) => group.items.map((item) => item.href)),
    ["/forms"],
  );
  assert.deepEqual(
    hideUnavailableCustomFormNavigation(forms, true).flatMap((group) => group.items.map((item) => item.href)),
    ["/forms", "/custom-forms"],
  );
});

test("moving modules between client-defined sections does not change role access", () => {
  const regrouped = [
    { id: "customer-success", items: [
      { href: "/clients", accessGroup: "sales" },
      { href: "/requests", accessGroup: "sales" },
      { href: "/quotes", accessGroup: "sales" },
      { href: "/forms", accessGroup: "forms" },
    ] },
    { id: "delivery-team", items: [
      { href: "/jobs", accessGroup: "operations" },
      { href: "/suppliers", accessGroup: "operations" },
      { href: "/invoices", accessGroup: "finance" },
      { href: "/settings", accessGroup: "company" },
    ] },
  ];

  assert.deepEqual(
    visibleNavigationGroups(regrouped, "operations", presetPermissions("operations"))
      .flatMap((group) => group.items.map((item) => item.href)),
    ["/forms", "/jobs"],
  );
  assert.deepEqual(
    visibleNavigationGroups(regrouped, "finance", presetPermissions("finance"))
      .flatMap((group) => group.items.map((item) => item.href)),
    ["/forms", "/invoices", "/settings"],
  );
});

test("nested workspace subsections inherit item permissions without exposing filtered modules", () => {
  const grouped = [{
    id: "company-work",
    items: [
      { href: "/clients", accessGroup: "sales" },
      { href: "/jobs", accessGroup: "operations" },
      { href: "/invoices", accessGroup: "finance" },
    ],
    subsections: [{
      id: "sub-everything",
      label: "Daily work",
      items: [
        { href: "/clients", accessGroup: "sales" },
        { href: "/jobs", accessGroup: "operations" },
        { href: "/invoices", accessGroup: "finance" },
      ],
    }],
  }];
  const salesView = visibleNavigationGroups(
    grouped,
    "sales",
    presetPermissions("sales"),
  );
  assert.deepEqual(salesView[0]?.items.map((item) => item.href), ["/clients"]);
  assert.deepEqual(
    salesView[0]?.subsections?.flatMap((subsection) => subsection.items.map((item) => item.href)),
    ["/clients"],
  );
});

test("workspace managers can reach Settings without company-profile privileges", () => {
  assert.deepEqual(
    paths("workspace-manager", { manageWorkspace: true }),
    ["/settings"],
  );
});
