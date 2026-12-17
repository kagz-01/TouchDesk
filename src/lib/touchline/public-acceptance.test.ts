import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "@/lib/db";
import { calculate } from "./calc.ts";
import type { Invoice, JobCard, Quotation, RateCard } from "./types.ts";
import {
  customerVisibleInvoice,
  customerVisibleJobCard,
  customerVisibleQuotation,
  customerVisibleRateCard,
  preparePublicAcceptance,
  preparePublicRateCardAcceptance,
  recordPublicAcceptance,
  recordPublicRateCardAcceptance,
} from "./public-acceptance.ts";

const totals = calculate({
  lines: [{
    id: "line-1",
    pricingType: "piece",
    qtyMilli: 1000,
    unitPriceCents: 50000,
    unitCostCents: 20000,
    vatCategory: "standard",
    lineDiscountKind: "none",
    lineDiscountValue: 0,
    optional: false,
    optionGroup: "",
    setupFeeCents: 0,
  }],
  vatMode: "exclusive",
  vatRateBps: 1600,
  discountKind: "none",
  discountValue: 0,
  selectedOptions: ["A"],
  withholdingBps: 0,
  withholdingVatBps: 0,
  paymentsCents: 0,
  creditsCents: 0,
});
const signatureData = "data:image/png;base64,AAAA";

function createSql(db: PGlite): Sql {
  const sql = (async <T>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T[]> => {
    let text = strings[0];
    for (let index = 0; index < values.length; index += 1) {
      text += `$${index + 1}${strings[index + 1]}`;
    }
    return (await db.query(text, values)).rows as T[];
  }) as Sql;
  sql.query = async <T>(text: string, params: unknown[] = []) =>
    (await db.query(text, params)).rows as T[];
  return sql;
}

test("public acceptance validates quote state and expiry and trims customer details", () => {
  assert.deepEqual(
    preparePublicAcceptance(
      { acceptedName: "  Alex Client  ", lpoNumber: " PO-42 ", notes: " Proceed ", signatureData },
      "viewed",
      "2026-12-10",
      "2026-12-09",
    ),
    { acceptedName: "Alex Client", lpoNumber: "PO-42", notes: "Proceed", signatureData, stampData: "" },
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
  assert.throws(
    () => preparePublicAcceptance(
      { acceptedName: "Alex Client", signatureData: "data:image/jpeg;base64,AAAA" },
      "sent",
      "",
      "2026-12-09",
    ),
    /sign on screen/,
  );
});

test("public acceptance persists attribution once and rejects replay", async () => {
  const db = new PGlite();
  const sql = createSql(db);
  const acceptance = {
    acceptedName: "Alex Client",
    lpoNumber: "PO-42",
    notes: "Proceed",
    signatureData,
    stampData: "data:image/png;base64,BBBB",
  };
  const acceptedAt = "2026-12-08T10:30:00.000Z";
  try {
    await db.exec(`
      CREATE TABLE quotations (
        id text PRIMARY KEY,
        company_id text NOT NULL,
        status text NOT NULL,
        accepted_by text NOT NULL DEFAULT '',
        accepted_at timestamptz,
        accepted_lpo text NOT NULL DEFAULT '',
        accepted_notes text NOT NULL DEFAULT '',
        accepted_signature text NOT NULL DEFAULT '',
        accepted_stamp_data text NOT NULL DEFAULT '',
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      INSERT INTO quotations (id, company_id, status) VALUES
        ('quote-a', 'company-a', 'sent'),
        ('quote-b', 'company-b', 'sent'),
        ('quote-c', 'company-a', 'draft');
    `);

    await recordPublicAcceptance(sql, "company-a", "quote-a", acceptance, acceptedAt);
    const saved = (await sql<{
      status: string;
      accepted_by: string;
      accepted_at: string;
      accepted_lpo: string;
      accepted_notes: string;
      accepted_signature: string;
      accepted_stamp_data: string;
    }>`
      select status, accepted_by, accepted_at, accepted_lpo, accepted_notes, accepted_signature, accepted_stamp_data
      from quotations where id = 'quote-a'
    `)[0];
    assert.deepEqual(saved, {
      status: "accepted",
      accepted_by: "Alex Client",
      accepted_at: new Date(acceptedAt),
      accepted_lpo: "PO-42",
      accepted_notes: "Proceed",
      accepted_signature: signatureData,
      accepted_stamp_data: "data:image/png;base64,BBBB",
    });

    await assert.rejects(
      recordPublicAcceptance(sql, "company-a", "quote-a", acceptance, acceptedAt),
      /no longer available for acceptance/,
    );
    await assert.rejects(
      recordPublicAcceptance(sql, "company-a", "quote-b", acceptance, acceptedAt),
      /no longer available for acceptance/,
    );
    await assert.rejects(
      recordPublicAcceptance(sql, "company-a", "quote-c", acceptance, acceptedAt),
      /no longer available for acceptance/,
    );
  } finally {
    await db.close();
  }
});

test("public quotations omit staff, cost, BOM, and internal acceptance details", () => {
  const quote = {
    status: "sent",
    totals,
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
    preparedBy: "Brian",
    createdBy: "user-1",
    submittedBy: "user-2",
    approvedBy: "user-3",
    approvedByName: "Silas",
    approvedAt: "2026-12-08T10:00:00Z",
    acceptedBy: "Customer",
    acceptedAt: "2026-12-09T10:00:00Z",
    acceptedLpo: "PO-42",
    acceptedNotes: "Private details",
    acceptedSignature: signatureData,
    acceptedStampData: "data:image/png;base64,BBBB",
  } as Quotation;

  const visible = customerVisibleQuotation(quote);
  assert.equal(visible.internalNotes, "");
  assert.equal(visible.costNotes, "");
  assert.equal(visible.preparedBy, "Brian");
  assert.equal(visible.createdBy, "");
  assert.equal(visible.submittedBy, "");
  assert.equal(visible.approvedBy, "");
  assert.equal(visible.approvedByName, "Silas");
  assert.equal(visible.acceptedBy, "");
  assert.equal(visible.acceptedNotes, "");
  assert.equal(visible.acceptedSignature, "");
  assert.equal(visible.acceptedStampData, "");
  assert.equal(visible.lines[0]?.unitCostCents, 0);
  assert.deepEqual(visible.lines[0]?.breakdownItems, []);
  assert.equal(visible.totals.costCents, 0);
  assert.equal(visible.totals.profitCents, 0);
  assert.equal(visible.totals.marginBps, 0);
  assert.equal(visible.totals.grandCents, quote.totals.grandCents);

  const accepted = customerVisibleQuotation({ ...quote, status: "accepted" });
  assert.equal(accepted.acceptedBy, "Customer");
  assert.equal(accepted.acceptedAt, "2026-12-09T10:00:00Z");
  assert.equal(accepted.acceptedLpo, "PO-42");
  assert.equal(accepted.acceptedNotes, "Private details");
  assert.equal(accepted.acceptedSignature, signatureData);
  assert.equal(accepted.acceptedStampData, "data:image/png;base64,BBBB");
});

test("public invoices omit cost and BOM details but preserve client totals", () => {
  const invoice = { lines: [{
    id: "line-1",
    description: "Signboard",
    spec: "",
    qtyMilli: 1000,
    unit: "pcs",
    pricingType: "piece",
    unitPriceCents: 50000,
    unitCostCents: 20000,
    breakdownItems: [{ id: "bom-1", name: "Aluminium sheet", qty: 1, unit: "sheet", unitPriceCents: 12000 }],
  }], totals } as Invoice;

  const visible = customerVisibleInvoice(invoice);
  assert.equal(visible.lines[0]?.unitCostCents, 0);
  assert.deepEqual(visible.lines[0]?.breakdownItems, []);
  assert.equal(visible.totals.costCents, 0);
  assert.equal(visible.totals.profitCents, 0);
  assert.equal(visible.totals.grandCents, totals.grandCents);
});

test("public job cards omit staff, cost, and BOM details", () => {
  const jobCard = {
    internalNotes: "private hand-off notes",
    companyRep: "Touchline staff",
    pricingMode: "with_prices",
    subtotalCents: 50000,
    vatCents: 8000,
    grandCents: 58000,
    lines: [{
      id: "line-1",
      description: "Signboard",
      qty: 1,
      unitPriceCents: 50000,
      totalCents: 50000,
      breakdownItems: [{ id: "bom-1", name: "Aluminium sheet", qty: 1, unit: "sheet", unitPriceCents: 12000 }],
    }],
  } as JobCard;
  const visible = customerVisibleJobCard(jobCard);
  assert.equal(visible.internalNotes, "");
  assert.equal(visible.companyRep, "");
  assert.equal(visible.pricingMode, "technical_no_prices");
  assert.equal(visible.grandCents, 0);
  assert.equal(visible.lines[0]?.unitPriceCents, 0);
  assert.deepEqual(visible.lines[0]?.breakdownItems, []);
});

test("public rate cards retain customer rates and hide floor costs and BOM", () => {
  const rateCard = { items: [{
    id: "item-1",
    name: "Signboard",
    baseRateCents: 50000,
    floorCostCents: 20000,
    notes: "internal margin floor",
    breakdownItems: [{ id: "bom-1", name: "Aluminium sheet", qty: 1, unit: "sheet", unitPriceCents: 12000 }],
  }] } as RateCard;
  const visible = customerVisibleRateCard(rateCard);
  assert.equal(visible.items?.[0]?.baseRateCents, 50000);
  assert.equal(visible.items?.[0]?.floorCostCents, 0);
  assert.equal(visible.items?.[0]?.notes, "");
  assert.deepEqual(visible.items?.[0]?.breakdownItems, []);
});

test("public rate-card acceptance validates contract eligibility and requires a signature", () => {
  const input = {
    acceptedName: "  Alex Client  ",
    designation: "  Procurement Manager ",
    signatureData,
    stampData: "",
  };
  assert.deepEqual(
    preparePublicRateCardAcceptance(input, "client_contract", "active", "2026-12-01", "2026-12-31", "2026-12-10"),
    { acceptedName: "Alex Client", designation: "Procurement Manager", signatureData, stampData: "" },
  );
  assert.throws(
    () => preparePublicRateCardAcceptance(input, "master", "active", "", "", "2026-12-10"),
    /Only client rate agreements/,
  );
  assert.throws(
    () => preparePublicRateCardAcceptance(input, "client", "draft", "", "", "2026-12-10"),
    /not active/,
  );
  assert.throws(
    () => preparePublicRateCardAcceptance(input, "client", "active", "2026-12-11", "", "2026-12-10"),
    /not effective yet/,
  );
  assert.throws(
    () => preparePublicRateCardAcceptance(input, "client", "active", "", "2026-12-09", "2026-12-10"),
    /has expired/,
  );
  assert.throws(
    () => preparePublicRateCardAcceptance({ ...input, signatureData: "" }, "client", "active", "", "", "2026-12-10"),
    /sign on screen/,
  );
});

test("public rate-card acceptance stores a current sign-off once and can be renewed after edits", async () => {
  const db = new PGlite();
  const sql = createSql(db);
  const acceptance = {
    acceptedName: "Alex Client",
    designation: "Procurement Manager",
    signatureData,
    stampData: "data:image/png;base64,BBBB",
  };
  try {
    await db.exec(`
      CREATE TABLE rate_cards (
        id text PRIMARY KEY,
        company_id text NOT NULL,
        kind text NOT NULL,
        status text NOT NULL,
        valid_from date,
        valid_until date,
        updated_at timestamptz NOT NULL,
        accepted_by text NOT NULL DEFAULT '',
        accepted_designation text NOT NULL DEFAULT '',
        accepted_at timestamptz,
        accepted_signature text NOT NULL DEFAULT '',
        accepted_stamp_data text NOT NULL DEFAULT ''
      );
      INSERT INTO rate_cards (
        id, company_id, kind, status, valid_from, valid_until, updated_at
      ) VALUES (
        'card-a', 'company-a', 'client_contract', 'active',
        '2026-12-01', '2026-12-31', '2026-12-08T10:00:00Z'
      );
    `);

    await recordPublicRateCardAcceptance(sql, "company-a", "card-a", acceptance, "2026-12-09T10:00:00Z", "2026-12-09");
    const saved = (await sql<{
      accepted_by: string;
      accepted_designation: string;
      accepted_at: string;
      accepted_signature: string;
      accepted_stamp_data: string;
    }>`
      select accepted_by, accepted_designation, accepted_at, accepted_signature, accepted_stamp_data
      from rate_cards where id = 'card-a'
    `)[0];
    assert.deepEqual(saved, {
      accepted_by: "Alex Client",
      accepted_designation: "Procurement Manager",
      accepted_at: new Date("2026-12-09T10:00:00Z"),
      accepted_signature: signatureData,
      accepted_stamp_data: "data:image/png;base64,BBBB",
    });

    await assert.rejects(
      recordPublicRateCardAcceptance(sql, "company-a", "card-a", acceptance, "2026-12-09T11:00:00Z", "2026-12-09"),
      /no longer available for acceptance/,
    );
    await db.exec("UPDATE rate_cards SET updated_at = '2026-12-10T10:00:00Z' WHERE id = 'card-a'");
    await recordPublicRateCardAcceptance(sql, "company-a", "card-a", acceptance, "2026-12-11T10:00:00Z", "2026-12-11");
  } finally {
    await db.close();
  }
});

test("Phase 12 migrations add approval and acceptance fields idempotently", async () => {
  const db = new PGlite();
  try {
    await db.exec("CREATE TABLE companies (id text PRIMARY KEY); CREATE TABLE quotations (id text PRIMARY KEY); CREATE TABLE rate_cards (id text PRIMARY KEY);");
    const migrations = [
      readFileSync(new URL("../../../migrations/zz_20261208_phase12_approval_limits.sql", import.meta.url), "utf8"),
      readFileSync(new URL("../../../migrations/zz_20261208_phase12_public_acceptance.sql", import.meta.url), "utf8"),
      readFileSync(new URL("../../../migrations/zz_20261217_customer_acceptance_signatures.sql", import.meta.url), "utf8"),
    ];
    for (const migration of migrations) {
      await db.exec(migration);
      await db.exec(migration);
    }

    const columns = await db.query<{ table_name: string; column_name: string }>(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = 'public'
         AND ((table_name = 'companies' AND column_name = 'admin_approval_limit_cents')
           OR (table_name = 'quotations' AND column_name IN ('accepted_by', 'accepted_at', 'accepted_lpo', 'accepted_notes', 'accepted_signature', 'accepted_stamp_data'))
           OR (table_name = 'rate_cards' AND column_name IN ('accepted_by', 'accepted_designation', 'accepted_at', 'accepted_signature', 'accepted_stamp_data')))`,
    );
    assert.deepEqual(
      columns.rows.map((row) => `${row.table_name}.${row.column_name}`).sort(),
      [
        "companies.admin_approval_limit_cents",
        "quotations.accepted_at",
        "quotations.accepted_by",
        "quotations.accepted_lpo",
        "quotations.accepted_notes",
        "quotations.accepted_signature",
        "quotations.accepted_stamp_data",
        "rate_cards.accepted_at",
        "rate_cards.accepted_by",
        "rate_cards.accepted_designation",
        "rate_cards.accepted_signature",
        "rate_cards.accepted_stamp_data",
      ],
    );
  } finally {
    await db.close();
  }
});
