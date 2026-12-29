import assert from "node:assert/strict";
import test from "node:test";
import {
  defaultWorkspaceConfig,
  normalizeWorkspaceConfig,
  WORKSPACE_MODULES,
  workspaceNavigation,
} from "./workspace-config.ts";

test("the default workspace keeps every supported module in exactly one visible section", () => {
  const config = defaultWorkspaceConfig();
  const modules = config.sections.flatMap((section) => section.moduleIds);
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
