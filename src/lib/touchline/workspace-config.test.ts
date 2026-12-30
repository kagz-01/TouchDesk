import assert from "node:assert/strict";
import test from "node:test";
import {
  defaultWorkspaceConfig,
  normalizeWorkspaceConfig,
  DASHBOARD_CARDS,
  WORKSPACE_MODULES,
  workspaceNavigation,
} from "./workspace-config.ts";

test("the default workspace keeps every supported module in exactly one visible section", () => {
  const config = defaultWorkspaceConfig();
  const modules = config.sections.flatMap((section) => [
    ...section.moduleIds,
    ...section.subsections.flatMap((subsection) => subsection.moduleIds),
  ]);
  assert.equal(new Set(modules).size, modules.length);
  assert.equal(modules.length, WORKSPACE_MODULES.length);
  assert.deepEqual(workspaceNavigation(config).map((section) => section.id), [
    "sales",
    "operations",
    "forms",
    "finance",
    "company",
  ]);
});

test("workspace settings can rename, reorder, regroup, and hide modules without losing them", () => {
  const config = defaultWorkspaceConfig();
  const [sales, operations, ...remaining] = config.sections;
  assert.ok(sales && operations);
  const customized = normalizeWorkspaceConfig({
    ...config,
    sections: [
      { ...operations, moduleIds: ["clients", ...operations.moduleIds] },
      {
        ...sales,
        label: "Customer Growth",
        moduleIds: sales.moduleIds.filter((id) => id !== "clients" && id !== "requests"),
      },
      ...remaining,
    ],
    hiddenModuleIds: ["requests"],
    moduleLabels: { clients: "Accounts" },
  });
  const navigation = workspaceNavigation(customized);
  assert.equal(navigation[0]?.label, "Operations & Workshop");
  assert.equal(navigation[0]?.items[0]?.label, "Accounts");
  assert.deepEqual(navigation[1]?.items.map((item) => item.id), ["quotes", "rate-cards"]);
});

test("workspace settings reject missing, duplicate, or unknown modules", () => {
  const config = defaultWorkspaceConfig();
  const incomplete = structuredClone(config);
  incomplete.sections[0]?.moduleIds.pop();
  assert.throws(() => normalizeWorkspaceConfig(incomplete), /Every available module/);

  const duplicate = structuredClone(config);
  duplicate.sections[1]?.moduleIds.push("clients");
  assert.throws(() => normalizeWorkspaceConfig(duplicate), /Every available module/);

  const unsupported = {
    ...config,
    hiddenModuleIds: [...config.hiddenModuleIds, "arbitrary-route"],
  };
  assert.throws(() => normalizeWorkspaceConfig(unsupported), /unsupported module/);
});

test("workspace managers cannot hide or remove access to Settings", () => {
  const hiddenModule = defaultWorkspaceConfig();
  const companyGroup = hiddenModule.sections.find((section) => section.id === "company");
  assert.ok(companyGroup);
  companyGroup.moduleIds = companyGroup.moduleIds.filter((id) => id !== "settings");
  hiddenModule.hiddenModuleIds = ["settings"];
  assert.throws(() => normalizeWorkspaceConfig(hiddenModule), /Settings must remain available/);

  const hiddenSection = defaultWorkspaceConfig();
  const companySection = hiddenSection.sections.find((section) => section.id === "company");
  assert.ok(companySection);
  companySection.hidden = true;
  assert.throws(() => normalizeWorkspaceConfig(hiddenSection), /visible section/);
});

test("malformed persisted workspace JSON fails explicitly", () => {
  assert.throws(() => normalizeWorkspaceConfig("{invalid"), /not valid JSON/);
});

test("previous navigation settings gain the new custom-form module without losing their layout", () => {
  const previous = defaultWorkspaceConfig();
  const oldConfig = {
    version: 1,
    sections: previous.sections.map((section) => ({
      ...section,
      moduleIds: section.moduleIds.filter((id) => id !== "custom-forms"),
    })),
    hiddenModuleIds: previous.hiddenModuleIds,
    moduleLabels: previous.moduleLabels,
  };
  const upgraded = normalizeWorkspaceConfig(oldConfig);
  assert.equal(upgraded.version, 5);
  const formSection = upgraded.sections.find((section) => section.id === "forms");
  assert.ok(formSection);
  assert.ok(formSection.moduleIds.includes("custom-forms"));
  assert.deepEqual(upgraded.dashboardCardIds, DASHBOARD_CARDS.map((card) => card.id));
  assert.deepEqual(upgraded.dashboardCardOrder, DASHBOARD_CARDS.map((card) => card.id));
  assert.deepEqual(upgraded.customDashboardCards, []);
});

test("saved version-two navigation settings gain the default dashboard cards", () => {
  const previous = defaultWorkspaceConfig();
  const upgraded = normalizeWorkspaceConfig({
    version: 2,
    sections: previous.sections,
    hiddenModuleIds: previous.hiddenModuleIds,
    moduleLabels: previous.moduleLabels,
  });
  assert.equal(upgraded.version, 5);
  assert.deepEqual(upgraded.dashboardCardIds, DASHBOARD_CARDS.map((card) => card.id));
  assert.deepEqual(upgraded.dashboardCardOrder, DASHBOARD_CARDS.map((card) => card.id));
});

test("saved version-four workspace layouts gain empty subsection lists without losing dashboard cards", () => {
  const previous = defaultWorkspaceConfig();
  const upgraded = normalizeWorkspaceConfig({
    ...previous,
    version: 4,
    sections: previous.sections.map(({ id, label, icon, hidden, moduleIds }) => ({
      id,
      label,
      icon,
      hidden,
      moduleIds,
    })),
  });
  assert.equal(upgraded.version, 5);
  assert.ok(upgraded.sections.every((section) => section.subsections.length === 0));
  assert.deepEqual(upgraded.dashboardCardIds, previous.dashboardCardIds);
  assert.deepEqual(upgraded.customDashboardCards, previous.customDashboardCards);
});

test("workspace subsections group existing modules while preserving a flat role-filterable navigation list", () => {
  const config = defaultWorkspaceConfig();
  const sales = config.sections.find((section) => section.id === "sales");
  assert.ok(sales);
  sales.moduleIds = sales.moduleIds.filter((id) => id !== "quotes");
  sales.subsections = [{
    id: "sub-commercial",
    label: "Quotes & Pricing",
    moduleIds: ["quotes"],
  }];
  const normalized = normalizeWorkspaceConfig(config);
  const salesNavigation = workspaceNavigation(normalized)[0];
  assert.ok(salesNavigation);
  assert.deepEqual(salesNavigation.subsections.map((subsection) => subsection.label), ["Quotes & Pricing"]);
  assert.deepEqual(salesNavigation.subsections[0]?.items.map((item) => item.id), ["quotes"]);
  assert.deepEqual(
    salesNavigation.items.map((item) => item.id).sort(),
    ["clients", "quotes", "rate-cards", "requests"].sort(),
  );
});

test("workspace subsections reject duplicate, missing, and invalid module assignments", () => {
  const config = defaultWorkspaceConfig();
  const sales = config.sections.find((section) => section.id === "sales");
  assert.ok(sales);
  const duplicate = structuredClone(config);
  duplicate.sections.find((section) => section.id === "sales")!.subsections = [{
    id: "sub-sales",
    label: "Sales",
    moduleIds: ["clients"],
  }];
  assert.throws(() => normalizeWorkspaceConfig(duplicate), /Every available module/);

  const missing = structuredClone(config);
  missing.sections.find((section) => section.id === "sales")!.moduleIds = [];
  assert.throws(() => normalizeWorkspaceConfig(missing), /Every available module/);

  const invalid = structuredClone(config);
  invalid.sections.find((section) => section.id === "sales")!.subsections = [{
    id: "invalid-id",
    label: "Sales",
    moduleIds: [],
  }];
  assert.throws(() => normalizeWorkspaceConfig(invalid), /identifiers must be unique and valid/);
});

test("dashboard cards preserve order, allow hiding all cards, and reject unsupported or duplicate IDs", () => {
  const config = defaultWorkspaceConfig();
  const reordered = normalizeWorkspaceConfig({
    ...config,
    dashboardCardIds: ["production-due", "collected-mtd"],
    dashboardCardOrder: [
      "production-due",
      ...config.dashboardCardOrder.filter((id) => id !== "production-due" && id !== "collected-mtd"),
      "collected-mtd",
    ],
  });
  assert.deepEqual(reordered.dashboardCardIds, ["production-due", "collected-mtd"]);

  assert.deepEqual(normalizeWorkspaceConfig({ ...config, dashboardCardIds: [] }).dashboardCardIds, []);
  assert.throws(
    () => normalizeWorkspaceConfig({ ...config, dashboardCardIds: ["production-due", "production-due"] }),
    /must be unique/,
  );
  assert.throws(
    () => normalizeWorkspaceConfig({ ...config, dashboardCardIds: ["external-data"] }),
    /unsupported card/,
  );
});

test("custom dashboard cards support shortcuts and approved metrics in one ordered layout", () => {
  const config = defaultWorkspaceConfig();
  const shortcut = {
    id: "custom-card-0123456789abcdef0123456789abcdef",
    label: "Team jobs",
    description: "Open the jobs board",
    kind: "shortcut",
    moduleId: "jobs",
    enabled: true,
  } as const;
  const metric = {
    id: "custom-card-fedcba9876543210fedcba9876543210",
    label: "Cash this month",
    description: "",
    kind: "metric",
    metricId: "collected-mtd",
    enabled: true,
  } as const;
  const normalized = normalizeWorkspaceConfig({
    ...config,
    customDashboardCards: [shortcut, metric],
    dashboardCardOrder: [
      shortcut.id,
      metric.id,
      ...config.dashboardCardOrder.filter((id) => id !== "production-due"),
      "production-due",
    ],
  });

  assert.deepEqual(normalized.dashboardCardOrder[0], shortcut.id);
  assert.deepEqual(normalized.customDashboardCards, [shortcut, metric]);
  assert.deepEqual(
    normalized.dashboardCardIds,
    normalized.dashboardCardOrder.filter((id) => DASHBOARD_CARDS.some((card) => card.id === id)),
  );
});

test("custom dashboard cards reject arbitrary data, invalid IDs, and incomplete ordering", () => {
  const config = defaultWorkspaceConfig();
  const shortcut = {
    id: "custom-card-0123456789abcdef0123456789abcdef",
    label: "Team jobs",
    description: "Open the jobs board",
    kind: "shortcut",
    moduleId: "jobs",
    enabled: true,
  };
  assert.throws(
    () => normalizeWorkspaceConfig({
      ...config,
      customDashboardCards: [{ ...shortcut, moduleId: "/external-site" }],
      dashboardCardOrder: [...config.dashboardCardOrder, shortcut.id],
    }),
    /unsupported module/,
  );
  assert.throws(
    () => normalizeWorkspaceConfig({
      ...config,
      customDashboardCards: [{
        id: "custom-card-0123456789abcdef0123456789abcdef",
        label: "Unknown metric",
        description: "Not available",
        kind: "metric",
        metricId: "external-data",
        enabled: true,
      }],
      dashboardCardOrder: [...config.dashboardCardOrder, "custom-card-0123456789abcdef0123456789abcdef"],
    }),
    /supported dashboard card type/,
  );
  assert.throws(
    () => normalizeWorkspaceConfig({
      ...config,
      customDashboardCards: [{ ...shortcut, id: "custom-card-invalid" }],
      dashboardCardOrder: [...config.dashboardCardOrder, "custom-card-invalid"],
    }),
    /identifiers must be unique and valid/,
  );
  assert.throws(
    () => normalizeWorkspaceConfig({
      ...config,
      customDashboardCards: [shortcut],
      dashboardCardOrder: config.dashboardCardOrder,
    }),
    /must contain each available card exactly once/,
  );
});
