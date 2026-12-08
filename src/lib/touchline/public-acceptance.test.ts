import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { JobCard, Quotation } from "./types.ts";
import {
  customerVisibleJobCard,
  customerVisibleQuotation,
  preparePublicAcceptance,
} from "./public-acceptance.ts";

test("public acceptance validates quote state and expiry and trims customer details", () => {
  assert.deepEqual(
    preparePublicAcceptance(
      { acceptedName: "  Alex Client  ", lpoNumber: " PO-42 ", notes: " Proceed " },
      "viewed",
      "2026-12-10",
      "2026-12-09",
    ),
    { acceptedName: "Alex Client", lpoNumber: "PO-42", notes: "Proceed" },
  );
  assert.throws(
    () => preparePublicAcceptance({ acceptedName: "Alex" }, "revised", "", "2026-12-09"),
    /no longer available/,
  );
  assert.throws(
    () => preparePublicAcceptance({ acceptedName: "Alex" }, "sent", "2026-12-08", "2026-12-09"),
    /quotation has expired/,
  );
  assert.throws(
    () => preparePublicAcceptance({ acceptedName: " " }, "sent", "", "2026-12-09"),
    /Accepted by is required/,
  );
});

test("public quotation payload omits staff and internal acceptance details", () => {
  const quote = {
    lines: [{
      id: "line-1",
      description: "Signboard",
      spec: "",
      qtyMilli: 1000,
      unit: "pcs",
      pricingType: "piece",
      unitPriceCents: 50000,
      unitCostCents: 20000,
      breakdownItems: [{ id: "bom-1", name: "Aluminium sheet", qty: 1, unit: "sheet", unitPriceCents: 12000 }],
    }],
    internalNotes: "margin exception",
    costNotes: "supplier cost",
    preparedBy: "staff@example.test",
    createdBy: "user-1",
    submittedBy: "user-2",
    approvedBy: "user-3",
    approvedAt: "2026-12-08T10:00:00Z",
    acceptedBy: "Customer",
    acceptedAt: "2026-12-09T10:00:00Z",
    acceptedLpo: "PO-42",
    acceptedNotes: "Private details",
  } as Quotation;

  assert.deepEqual(
    customerVisibleQuotation(quote),
    {
      ...quote,
      lines: [{ ...quote.lines[0], breakdownItems: [] }],
      internalNotes: "",
      costNotes: "",
      preparedBy: "",
      createdBy: "",
      submittedBy: "",
      approvedBy: "",
      approvedAt: "",
      acceptedBy: "",
      acceptedAt: "",
      acceptedLpo: "",
      acceptedNotes: "",
    },
  );
});

test("public job cards omit staff-only notes", () => {
  const jobCard = {
    internalNotes: "private hand-off notes",
    companyRep: "Touchline staff",
    lines: [{
      id: "line-1",
      description: "Signboard",
      qty: 1,
      unitPriceCents: 0,
      totalCents: 0,
      breakdownItems: [{ id: "bom-1", name: "Aluminium sheet", qty: 1, unit: "sheet", unitPriceCents: 0 }],
    }],
  } as JobCard;
  const visible = customerVisibleJobCard(jobCard);
  assert.equal(visible.internalNotes, "");
  assert.equal(visible.companyRep, "");
  assert.deepEqual(visible.lines[0]?.breakdownItems, []);
});

test("Phase 12 migrations add approval and acceptance fields idempotently", async () => {
  const db = new PGlite();
  try {
    await db.exec("CREATE TABLE companies (id text PRIMARY KEY); CREATE TABLE quotations (id text PRIMARY KEY);");
    const migrations = [
      readFileSync(new URL("../../../migrations/zz_20261208_phase12_approval_limits.sql", import.meta.url), "utf8"),
      readFileSync(new URL("../../../migrations/zz_20261208_phase12_public_acceptance.sql", import.meta.url), "utf8"),
    ];
    for (const migration of migrations) {
      await db.exec(migration);
      await db.exec(migration);
    }

    const columns = await db.query<{ table_name: string; column_name: string }>(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = 'public'
         AND ((table_name = 'companies' AND column_name = 'admin_approval_limit_cents')
           OR (table_name = 'quotations' AND column_name IN ('accepted_by', 'accepted_at', 'accepted_lpo', 'accepted_notes')))`,
    );
    assert.deepEqual(
      columns.rows.map((row) => `${row.table_name}.${row.column_name}`).sort(),
      [
        "companies.admin_approval_limit_cents",
        "quotations.accepted_at",
        "quotations.accepted_by",
        "quotations.accepted_lpo",
        "quotations.accepted_notes",
      ],
    );
  } finally {
    await db.close();
  }
});
