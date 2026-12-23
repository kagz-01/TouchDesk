import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  customerVisibleBreakdownItems,
  quotationPriceModeLabel,
  quotationSignoffRows,
  quotationVatLabel,
} from "./quote-document.ts";
import { generateQuotationDocxBlob } from "./docx-export.ts";
import type { Company, Quotation } from "./types.ts";

const company: Company = {
  id: "company-1",
  legalName: "Touchline Branding Limited",
  tradingName: "Touchline",
  slogan: "YOUR IMAGE . YOUR SUCCESS",
  poBox: "",
  city: "",
  country: "",
  phones: "",
  email: "",
  website: "",
  kraPin: "",
  vatNumber: "",
  vatRateBps: 1600,
  currencyCode: "KES",
  currencySymbol: "",
  bankName: "",
  bankBranch: "",
  bankPoBox: "",
  bankAccountName: "",
  bankAccountNumber: "",
  bankCode: "",
  mpesaPaybill: "",
  mpesaAccount: "",
  mpesaBusinessName: "",
  mpesaContact: "",
  defaultTerms: "",
  defaultValidityDays: 14,
  defaultDepositPercent: 0,
  sessionIdleMinutes: 60,
  adminApprovalLimitCents: 0,
  quotePrefixBranding: "TBR-Q",
  quotePrefixSignage: "TSG-Q",
  divisionBrandingLabel: "Touchline Branding",
  divisionSignageLabel: "Touchline Signage",
  jobPrefix: "JOB",
  jcPrefix: "JC",
  dnPrefix: "DN",
  invPrefix: "INV",
  rctPrefix: "RCT",
  cnPrefix: "CN",
  poPrefix: "PO",
  publicRequestToken: "",
  etimsMode: "off",
  logoCompany: "",
  logoBranding: "data:image/png;base64,branding-logo",
  logoSignage: "data:image/png;base64,signage-logo",
};

const quote: Quotation = {
  id: "quote-1",
  rootId: "quote-1",
  number: "TBR-Q-1",
  revision: 1,
  division: "branding",
  clientId: "client-1",
  contactId: "",
  projectTitle: "Logo test",
  clientRef: "",
  status: "draft",
  vatMode: "exclusive",
  discountKind: "none",
  discountValue: 0,
  selectedOptions: [],
  validityUntil: "",
  terms: "",
  internalNotes: "",
  costNotes: "",
  preparedBy: "",
  createdBy: "",
  submittedBy: "",
  approvedBy: "",
  approvedByName: "",
  approvedAt: "",
  acceptedBy: "",
  acceptedAt: "",
  acceptedLpo: "",
  acceptedNotes: "",
  lines: [],
  totals: {
    lines: [],
    subtotalCents: 0,
    discountCents: 0,
    byVat: {
      standard: { netCents: 0, vatCents: 0, grossCents: 0 },
      zero: { netCents: 0, vatCents: 0, grossCents: 0 },
      exempt: { netCents: 0, vatCents: 0, grossCents: 0 },
    },
    taxableNetCents: 0,
    vatCents: 0,
    grandCents: 0,
    withholdingCents: 0,
    withholdingVatCents: 0,
    paymentsCents: 0,
    creditsCents: 0,
    balanceCents: 0,
    costCents: 0,
    profitCents: 0,
    marginBps: 0,
  },
  isTemplate: false,
  templateName: "",
  tender: false,
};

test("customer quote breakdowns retain descriptions and quantities but omit internal costs", () => {
  const visible = customerVisibleBreakdownItems([
    {
      id: "material-1",
      name: "Aluminium sheet",
      qty: 2,
      unit: "sheets",
      unitPriceCents: 12_500,
    },
  ]);

  assert.deepEqual(visible, [{
    id: "material-1",
    name: "Aluminium sheet",
    qty: 2,
    unit: "sheets",
  }]);
  assert.equal("unitPriceCents" in (visible[0] ?? {}), false);
});

test("quotation VAT labels use the configured company rate and respect exemptions", () => {
  assert.equal(quotationVatLabel("exclusive", 1600), "VAT (16%):");
  assert.equal(quotationVatLabel("inclusive", 875), "Of which VAT (8.75%):");
  assert.equal(quotationVatLabel("exempt", 1600), "");
  assert.equal(quotationPriceModeLabel("exempt"), "No VAT");
});

test("quotation sign-off metadata prints both named roles with an empty-value fallback", () => {
  assert.deepEqual(quotationSignoffRows("Brian", "Silas"), [
    { label: "Prepared by", value: "Brian" },
    { label: "Approved by", value: "Silas" },
  ]);
  assert.deepEqual(quotationSignoffRows("", ""), [
    { label: "Prepared by", value: "—" },
    { label: "Approved by", value: "—" },
  ]);
});

test("Word quotations embed the logo for the quote's division", async () => {
  const originalImage = Object.getOwnPropertyDescriptor(globalThis, "Image");
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const logoSources: string[] = [];
  const png = readFileSync(new URL("../../../public/brand/branding-dark.png", import.meta.url));

  class TestImage {
    naturalWidth = 600;
    naturalHeight = 200;
    private source = "";

    set src(value: string) {
      this.source = value;
      logoSources.push(value);
    }

    get src() {
      return this.source;
    }

    async decode() {}
  }

  const testDocument = {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: () => undefined }),
      toDataURL: () => `data:image/png;base64,${png.toString("base64")}`,
    }),
  };

  Object.defineProperty(globalThis, "Image", { configurable: true, value: TestImage });
  Object.defineProperty(globalThis, "document", { configurable: true, value: testDocument });

  try {
    const blob = await generateQuotationDocxBlob(quote, company, "Client");
    const zipBytes = new TextDecoder().decode(await blob.arrayBuffer());
    assert.ok(blob.size > 0);
    assert.match(zipBytes, /word\/media\/image1\.png/);
    assert.deepEqual(logoSources, [company.logoBranding]);

    logoSources.length = 0;
    const signageQuote = { ...quote, division: "signage" as const };
    const signageBlob = await generateQuotationDocxBlob(signageQuote, company, "Client");
    assert.match(new TextDecoder().decode(await signageBlob.arrayBuffer()), /word\/media\/image1\.png/);
    assert.deepEqual(logoSources, [company.logoSignage]);
  } finally {
    if (originalImage) Object.defineProperty(globalThis, "Image", originalImage);
    else Reflect.deleteProperty(globalThis, "Image");
    if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
