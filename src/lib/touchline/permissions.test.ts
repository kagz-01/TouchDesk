import assert from "node:assert/strict";
import { test } from "node:test";
import { PERMISSION_OPTIONS, presetPermissions } from "./dynamic-roles.ts";
import {
  assertCatalogRead,
  assertFilePermission,
  assertModuleWrite,
  assertPermission,
  assertPricingWrite,
  hasPermission,
  hideCommercialPrices,
  hideCosts,
  protectCatalogItemCosts,
  protectQuoteLineCosts,
  protectRateCardItemCosts,
} from "./permissions.ts";
import type { Permission } from "./permissions.ts";
import type { Role } from "./types.ts";

const PRESET_ROLES: readonly Role[] = ["boss", "admin", "sales", "operations", "finance", "viewer"];

const PRESET_ROLE_GRANTS: Record<Role, readonly Permission[]> = {
  boss: [
    "write",
    "viewOperations",
    "viewRequests",
    "viewCommercialPricing",
    "viewFinancials",
    "manageFinance",
    "viewCosts",
    "editCosts",
    "editPricing",
    "manageCompany",
    "manageWorkspace",
    "manageTeam",
    "viewAudit",
    "viewForms",
    "manageForms",
  ],
  admin: [
    "write",
    "viewOperations",
    "viewRequests",
    "viewCommercialPricing",
    "viewFinancials",
    "manageFinance",
    "viewCosts",
    "editPricing",
    "manageWorkspace",
    "viewAudit",
    "viewForms",
    "manageForms",
  ],
  sales: ["write", "viewRequests", "viewCommercialPricing", "editPricing", "viewForms", "manageForms"],
  operations: ["write", "viewOperations", "viewForms", "manageForms"],
  finance: ["viewCommercialPricing", "viewFinancials", "manageFinance", "viewAudit", "viewForms", "manageForms"],
  viewer: ["viewOperations", "viewForms"],
};

test("preset role matrix stays complete and matches permission checks", () => {
  for (const role of PRESET_ROLES) {
    const granted = new Set(PRESET_ROLE_GRANTS[role]);
    const effective = presetPermissions(role);

    for (const permission of PERMISSION_OPTIONS) {
      const expected = granted.has(permission);
      assert.equal(effective[permission], expected, `${role} preset ${permission}`);
      assert.equal(hasPermission(role, permission), expected, `${role} check ${permission}`);
    }
  }
});

test("module writes require both write access and the module grant", () => {
  assert.throws(
    () => assertPermission(presetPermissions("sales"), "viewOperations"),
    /Operations records are not available/,
  );
  assert.throws(
    () => assertModuleWrite(presetPermissions("sales"), "viewOperations"),
    /Operations records are not available/,
  );
  assert.doesNotThrow(() => assertModuleWrite(presetPermissions("operations"), "viewOperations"));
  assert.throws(
    () => assertModuleWrite({ ...presetPermissions("operations"), write: false }, "viewOperations"),
    /read-only access/,
  );
});

test("file access follows the file group's owning module", () => {
  assert.doesNotThrow(() => assertFilePermission(presetPermissions("sales"), "catalog"));
  assert.doesNotThrow(() => assertFilePermission(presetPermissions("sales"), "catalog", true));
  assert.doesNotThrow(() => assertFilePermission(presetPermissions("operations"), "catalog"));
  assert.throws(
    () => assertFilePermission(presetPermissions("sales"), "job"),
    /Operations records are not available/,
  );
  assert.throws(
    () => assertFilePermission(presetPermissions("operations"), "catalog", true),
    /Commercial prices are not available/,
  );
  assert.doesNotThrow(() => assertFilePermission(presetPermissions("operations"), "job", true));
  assert.throws(() => assertFilePermission(presetPermissions("boss"), "unknown"), /Unsupported file group/);
});

test("catalog read access supports commercial, finance, and operational modules", () => {
  assert.doesNotThrow(() => assertCatalogRead(presetPermissions("sales")));
  assert.doesNotThrow(() => assertCatalogRead(presetPermissions("operations")));
  assert.doesNotThrow(() => assertCatalogRead(presetPermissions("viewer")));
  assert.doesNotThrow(() => assertCatalogRead(presetPermissions("finance")));
  assert.throws(
    () => assertCatalogRead({ ...presetPermissions("viewer"), viewOperations: false }),
    /Catalog records are not available/,
  );
});

test("pricing edits require general write, commercial access, and pricing authority", () => {
  assert.doesNotThrow(() => assertPricingWrite(presetPermissions("boss")));
  assert.doesNotThrow(() => assertPricingWrite(presetPermissions("admin")));
  assert.doesNotThrow(() => assertPricingWrite(presetPermissions("sales")));
  assert.throws(
    () => assertPricingWrite({ ...presetPermissions("boss"), write: false }),
    /read-only access/,
  );
  assert.throws(
    () => assertPricingWrite({ ...presetPermissions("boss"), viewCommercialPricing: false }),
    /Commercial prices are not available/,
  );
});

test("custom permissions control cost masking", () => {
  const document = { costNotes: "internal" };
  const customPermissions = { ...presetPermissions("viewer"), viewCosts: true };

  assert.equal(hideCosts(customPermissions, document), document);
  assert.equal(hideCosts(presetPermissions("viewer"), document).costNotes, "");
});

test("operational quote reads omit commercial amounts while preserving authorized costs", () => {
  const quote = {
    discountValue: 5,
    lines: [{
      unitPriceCents: 1200,
      setupFeeCents: 300,
      lineDiscountValue: 10,
      unitCostCents: 500,
    }],
    totals: {
      lines: [{ id: "line", included: true, measureMilli: 1000, netCents: 1200, grossCents: 1392, costCents: 500 }],
      subtotalCents: 1200,
      discountCents: 0,
      byVat: {
        standard: { netCents: 1200, vatCents: 192, grossCents: 1392 },
        zero: { netCents: 0, vatCents: 0, grossCents: 0 },
        exempt: { netCents: 0, vatCents: 0, grossCents: 0 },
      },
      taxableNetCents: 1200,
      vatCents: 192,
      grandCents: 1392,
      withholdingCents: 0,
      withholdingVatCents: 0,
      paymentsCents: 0,
      creditsCents: 0,
      balanceCents: 1392,
      costCents: 500,
      profitCents: 892,
      marginBps: 6410,
    },
  };

  const safe = hideCommercialPrices(quote);
  assert.equal(safe.lines[0]?.unitPriceCents, 0);
  assert.equal(safe.lines[0]?.setupFeeCents, 0);
  assert.equal(safe.lines[0]?.unitCostCents, 500);
  assert.equal(safe.totals.grandCents, 0);
  assert.equal(safe.totals.lines[0]?.costCents, 500);
});

test("admin can manage finance and view costs while editing negotiated pricing", () => {
  assert.equal(hasPermission("admin", "viewFinancials"), true);
  assert.equal(hasPermission("admin", "manageFinance"), true);
  assert.equal(hasPermission("admin", "viewCosts"), true);
  assert.equal(hasPermission("admin", "editCosts"), false);
  assert.equal(hasPermission("admin", "editPricing"), true);
  assert.equal(hasPermission("admin", "manageTeam"), false);
  assert.equal(hasPermission("admin", "viewAudit"), true);
});

test("viewer remains operationally read-only without financial access", () => {
  assert.equal(hasPermission("viewer", "write"), false);
  assert.equal(hasPermission("viewer", "viewFinancials"), false);
  assert.equal(hasPermission("viewer", "viewCosts"), false);
  assert.equal(hasPermission("viewer", "manageFinance"), false);
  assert.equal(hasPermission("viewer", "viewAudit"), false);
});

test("boss retains full company and pricing controls", () => {
  assert.equal(hasPermission("boss", "manageCompany"), true);
  assert.equal(hasPermission("boss", "manageTeam"), true);
  assert.equal(hasPermission("boss", "editPricing"), true);
  assert.equal(hasPermission("boss", "editCosts"), true);
});

test("field sales has commercial access without financial or cost access", () => {
  assert.equal(hasPermission("sales", "write"), true);
  assert.equal(hasPermission("sales", "viewFinancials"), false);
  assert.equal(hasPermission("sales", "manageFinance"), false);
  assert.equal(hasPermission("sales", "viewCosts"), false);
  assert.equal(hasPermission("sales", "editPricing"), true);
  assert.equal(hasPermission("sales", "viewCommercialPricing"), true);
});

test("operations has job access without finance or cost access", () => {
  assert.equal(hasPermission("operations", "write"), true);
  assert.equal(hasPermission("operations", "viewFinancials"), false);
  assert.equal(hasPermission("operations", "editCosts"), false);
  assert.equal(hasPermission("operations", "editPricing"), false);
});

test("finance can manage finance without operational write or cost access", () => {
  assert.equal(hasPermission("finance", "manageFinance"), true);
  assert.equal(hasPermission("finance", "viewFinancials"), true);
  assert.equal(hasPermission("finance", "write"), false);
  assert.equal(hasPermission("finance", "viewCosts"), false);
});

test("admin quote edits preserve existing costs and discard costs on new lines", () => {
  const submitted = {
    unitCostCents: 500,
    breakdownItems: [{ id: "submitted", name: "New", qty: 1, unit: "pcs", unitPriceCents: 500 }],
    unitPriceCents: 1200,
  };
  const previous = {
    unitCostCents: 300,
    breakdownItems: [{ id: "saved", name: "Existing", qty: 1, unit: "pcs", unitPriceCents: 300 }],
    unitPriceCents: 1000,
  };

  assert.deepEqual(protectQuoteLineCosts("admin", submitted), {
    ...submitted,
    unitCostCents: 0,
    breakdownItems: [],
  });
  assert.deepEqual(protectQuoteLineCosts("admin", submitted, previous), {
    ...submitted,
    unitCostCents: previous.unitCostCents,
    breakdownItems: previous.breakdownItems,
  });
});

test("boss quote edits may update internal line costs", () => {
  const submitted = {
    unitCostCents: 500,
    breakdownItems: [{ id: "submitted", name: "New", qty: 1, unit: "pcs", unitPriceCents: 500 }],
  };
  assert.equal(protectQuoteLineCosts("boss", submitted), submitted);
});

test("pricing-only custom roles cannot add or change catalog and rate-card costs", () => {
  const pricingOnly = {
    ...presetPermissions("boss"),
    editCosts: false,
  };
  const catalogItem = {
    defaultCostCents: 500,
    breakdownItems: [{ id: "submitted", name: "Material", unitPriceCents: 300 }],
  };
  const rateCardItem = {
    floorCostCents: 700,
    breakdownItems: [{ id: "submitted", name: "Material", unitPriceCents: 400 }],
  };

  assert.deepEqual(protectCatalogItemCosts(pricingOnly, catalogItem), {
    defaultCostCents: 0,
    breakdownItems: [{ id: "submitted", name: "Material", unitPriceCents: 0 }],
  });
  assert.deepEqual(
    protectCatalogItemCosts(
      pricingOnly,
      catalogItem,
      { defaultCostCents: 200, breakdownItems: [{ id: "saved", name: "Existing", unitPriceCents: 100 }] },
    ),
    {
      defaultCostCents: 200,
      breakdownItems: [{ id: "saved", name: "Existing", unitPriceCents: 100 }],
    },
  );
  assert.deepEqual(protectRateCardItemCosts(pricingOnly, rateCardItem), {
    floorCostCents: 0,
    breakdownItems: [{ id: "submitted", name: "Material", unitPriceCents: 0 }],
  });
  assert.deepEqual(
    protectRateCardItemCosts(
      pricingOnly,
      rateCardItem,
      { floorCostCents: 250, breakdownItems: [{ id: "saved", name: "Existing", unitPriceCents: 150 }] },
    ),
    {
      floorCostCents: 250,
      breakdownItems: [{ id: "saved", name: "Existing", unitPriceCents: 150 }],
    },
  );
});
