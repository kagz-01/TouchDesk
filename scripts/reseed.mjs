#!/usr/bin/env node
/**
 * scripts/reseed.mjs
 *
 * Purge all operational data for the confirmed Touchline company and re-seed
 * one realistic "1-of-each" record per module.
 *
 * Usage:
 *   TOUCHDESK_ALLOW_RESEED=YES node scripts/reseed.mjs --confirm-company <company-id>
 *
 * Requires DATABASE_URL or DIRECT_DATABASE_URL in .env / environment.
 * Only connects to a loopback database host.
 */

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import pg from "pg";
import crypto from "node:crypto";
import { canRunReseed, parseReseedCompanyId } from "./reseed-guard.mjs";

// ── load .env ──────────────────────────────────────────────────────────────
const envPath = join(dirname(fileURLToPath(import.meta.url)), "..", ".env");
try {
  const envContent = await readFile(envPath, "utf8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const eqIdx = trimmed.indexOf("=");
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = val;
  }
} catch {
  // .env not present
}

const confirmedCompanyId = parseReseedCompanyId(process.argv.slice(2));
if (!confirmedCompanyId) {
  console.error("[reseed] Pass --confirm-company <company-id> to identify the company being replaced.");
  process.exit(1);
}

const databaseUrl = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("[reseed] DATABASE_URL not set — aborting.");
  process.exit(1);
}
if (!canRunReseed(process.env, databaseUrl)) {
  console.error("[reseed] Refusing to run without opt-in in a non-production environment against a loopback database.");
  process.exit(1);
}

const cleanUrl = databaseUrl.replace(/[?&]sslmode=[^&]+/g, "");
const pool = new pg.Pool({ connectionString: cleanUrl, max: 1, ssl: { rejectUnauthorized: false } });
const client = await pool.connect();

function uid() {
  return crypto.randomBytes(10).toString("hex");
}

function todayNairobi() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
}

function addDays(dateStr, n) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
}

async function q(text, params = []) {
  return client.query(text, params);
}

async function nextNumber(companyId, prefix) {
  // doc_sequences schema: (company_id, seq_key, next_no)
  const res = await q(
    `INSERT INTO doc_sequences (company_id, seq_key, next_no)
       VALUES ($1, $2, 2)
       ON CONFLICT (company_id, seq_key) DO UPDATE SET next_no = doc_sequences.next_no + 1
       RETURNING next_no - 1 AS n`,
    [companyId, prefix]
  );
  const n = String(res.rows[0].n).padStart(4, "0");
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${n}`;
}

try {
  await client.query("BEGIN");

  // ── 1. Identify company ──────────────────────────────────────────────────
  const { rows: companies } = await q(
    `SELECT id, default_terms, quote_prefix_signage, job_prefix, dn_prefix, inv_prefix, rct_prefix
     FROM companies WHERE id = $1`,
    [confirmedCompanyId],
  );
  if (!companies.length) {
    throw new Error(`Company ${confirmedCompanyId} was not found; no records were changed.`);
  }
  const company = companies[0];
  const companyId = company.id;
  console.log(`[reseed] Company: ${companyId}`);

  // ── 2. Purge operational tables ──────────────────────────────────────────
  const purge = [
    "receipts", "payments", "credit_notes", "invoices",
    "delivery_notes", "job_cards", "jobs", "quotations",
    "purchases", "expenses", "suppliers", "requests",
    "contacts", "sites", "clients", "audit_log", "doc_sequences",
  ];
  for (const t of purge) {
    await q(`DELETE FROM ${t} WHERE company_id = $1`, [companyId]);
    console.log(`[reseed]   purged ${t}`);
  }

  // Also purge catalog so we start clean
  await q(`DELETE FROM catalog_items WHERE company_id = $1`, [companyId]);
  console.log(`[reseed]   purged catalog_items`);

  // ── 3. Seed catalog ──────────────────────────────────────────────────────
  const catalogItems = [
    ["branding","Branded polo shirt","Apparel","apparel","pcs",85000,42000],
    ["branding","Ceramic mug","Merchandise","piece","pcs",45000,18000],
    ["branding","Embroidered cap","Apparel","piece","pcs",65000,25000],
    ["branding","Screen setup","Production","lump","job",350000,150000],
    ["signage","Fascia sign","Signboards","sqm","sqm",650000,280000],
    ["signage","Installation","Installation","lump","job",800000,350000],
    ["signage","3D channel letter","Letters","letter","letter",220000,90000],
    ["signage","Vehicle wrap vinyl","Vehicle graphics","sqm","sqm",480000,210000],
    ["signage","Transport","Logistics","lump","trip",500000,400000],
  ];
  for (const [division, name, category, pricing_type, unit, price_cents, cost_cents] of catalogItems) {
    const breaks = name === "Branded polo shirt"
      ? JSON.stringify([
          { minQtyMilli: 1000, maxQtyMilli: 49000, unitPriceCents: 95000 },
          { minQtyMilli: 50000, maxQtyMilli: 99000, unitPriceCents: 85000 },
          { minQtyMilli: 100000, maxQtyMilli: null, unitPriceCents: 75000 },
        ])
      : "[]";
    await q(`INSERT INTO catalog_items (id,company_id,division,name,description,category,pricing_type,unit,default_price_cents,default_cost_cents,vat_category,setup_fee_cents,breaks_json,active)
      VALUES ($1,$2,$3,$4,$4,$5,$6,$7,$8,$9,'standard',0,$10,true)`,
      [uid(), companyId, division, name, category, pricing_type, unit, price_cents, cost_cents, breaks]);
  }
  console.log(`[reseed]   seeded catalog_items (${catalogItems.length} items)`);

  // ── 4. Client + contact + site ───────────────────────────────────────────
  const clientId = uid();
  await q(`INSERT INTO clients (id,company_id,name,kra_pin,vat_status,client_type,physical_address,postal_address,town,industry,payment_terms_days,flag,notes)
    VALUES ($1,$2,'Family Bank Kenya','P051123456A','registered','Corporate','Four Ways Towers, Muindi Mbingu Street','P.O. Box 74145 - 00200 Nairobi','Nairobi','Banking & Finance',30,'active','Branch fascia signage and corporate apparel rollout.')`,
    [clientId, companyId]);

  const contactId = uid();
  await q(`INSERT INTO contacts (id,company_id,client_id,name,job_title,phone,whatsapp,email,primary_quotes,primary_invoices)
    VALUES ($1,$2,$3,'Sarah Mwangi','Procurement Officer','+254 722 310 450','+254 722 310 450','smwangi@familybank.co.ke',true,true)`,
    [uid(), companyId, clientId]);
  // keep contactId for later references
  const { rows: contactRows } = await q(`SELECT id FROM contacts WHERE company_id=$1 LIMIT 1`, [companyId]);
  const cId = contactRows[0]?.id ?? uid();

  await q(`INSERT INTO sites (id,company_id,client_id,name,address,contact_name,phone)
    VALUES ($1,$2,$3,'Kamukunji Branch','Kamukunji Road, Nairobi','Branch Operations','+254 722 310 451')`,
    [uid(), companyId, clientId]);

  console.log(`[reseed]   seeded client, contact, site`);

  // ── 5. Quotation ─────────────────────────────────────────────────────────
  const today = todayNairobi();
  const quotePrefix = company.quote_prefix_signage || "QTS";
  const quoteNo = await nextNumber(companyId, quotePrefix);
  const quoteId = uid();

  const lines = [
    {
      id: uid(), description: "3D Illuminated Fascia Sign",
      spec: "4.0 m × 1.0 m ACM cladding with LED channel letters",
      pricingType: "sqm", qtyMilli: 1000, unitPriceCents: 650000,
      widthMm: 4000, heightMm: 1000, lengthMm: 0, letterCount: 0, unit: "sqm",
      vatCategory: "standard", lineDiscountKind: "none", lineDiscountValue: 0,
      optional: false, optionGroup: "", setupFeeCents: 0, unitCostCents: 280000,
      siteId: "", siteName: "", apparel: [],
    },
    {
      id: uid(), description: "Site Installation & Rigging",
      spec: "Kamukunji Branch — scaffolding & electrical hookup",
      pricingType: "lump", qtyMilli: 1000, unitPriceCents: 800000,
      widthMm: 0, heightMm: 0, lengthMm: 0, letterCount: 0, unit: "job",
      vatCategory: "standard", lineDiscountKind: "none", lineDiscountValue: 0,
      optional: false, optionGroup: "", setupFeeCents: 0, unitCostCents: 350000,
      siteId: "", siteName: "", apparel: [],
    },
    {
      id: uid(), description: "Embroidered Corporate Polo Shirts",
      spec: "260gsm Navy Cotton — left chest logo embroidery",
      pricingType: "apparel", qtyMilli: 100000, unitPriceCents: 85000,
      widthMm: 0, heightMm: 0, lengthMm: 0, letterCount: 0, unit: "pcs",
      vatCategory: "standard", lineDiscountKind: "none", lineDiscountValue: 0,
      optional: false, optionGroup: "", setupFeeCents: 0, unitCostCents: 42000,
      siteId: "", siteName: "",
      apparel: [
        { size: "M", color: "Navy", qtyMilli: 40000 },
        { size: "L", color: "Navy", qtyMilli: 40000 },
        { size: "XL", color: "Navy", qtyMilli: 20000 },
      ],
    },
  ];

  // compute totals (simple: subtotal excl VAT)
  const subtotalCents = lines.reduce((acc, l) => {
    const qty = l.qtyMilli / 1000;
    return acc + Math.round(qty * l.unitPriceCents);
  }, 0);
  const vatCents = Math.round(subtotalCents * 0.16);
  const grandCents = subtotalCents + vatCents;
  const totals = { subtotalCents, vatCents, grandCents, discountCents: 0, whtCents: 0, selectedOptions: ["A"] };

  const terms = company.default_terms || "50% deposit, balance on delivery.";
  await q(`INSERT INTO quotations (id,company_id,root_id,number,revision,division,client_id,contact_id,project_title,client_ref,status,vat_mode,discount_kind,discount_value,selected_options,validity_until,terms,internal_notes,cost_notes,prepared_by,lines_json,totals_json,is_template,template_name,tender,created_by)
    VALUES ($1,$2,$1,$3,1,'signage',$4,$5,'Kamukunji Branch Fascia & Staff Polos','FBK-LPO-2026-014','approved','exclusive','none',0,'A',$6,$7,'Approved branch branding & fascia signage package.','3mm ACM + 12V waterproof LEDs.','Kenneth',$8,$9,false,'',false,'seed')`,
    [quoteId, companyId, quoteNo, clientId, cId, addDays(today, 14), terms, JSON.stringify(lines), JSON.stringify(totals)]);

  console.log(`[reseed]   seeded quotation ${quoteNo}`);

  // ── 6. Job ───────────────────────────────────────────────────────────────
  const jobId = uid();
  const jobPrefix = company.job_prefix || "JOB";
  const jobNo = await nextNumber(companyId, jobPrefix);
  await q(`INSERT INTO jobs (id,company_id,number,quote_id,client_id,division,title,lpo_number,stage,deadline,priority,assignee,notes,created_at,updated_at)
    VALUES ($1,$2,$3,$4,$5,'signage','Kamukunji Branch Fascia & Staff Polos','FBK-LPO-2026-014','Production / Sourcing',$6,'normal','Kenneth','Fascia fabrication and polo embroidery underway.',now(),now())`,
    [jobId, companyId, jobNo, quoteId, clientId, addDays(today, 14)]);

  console.log(`[reseed]   seeded job ${jobNo}`);

  // ── 7. Job Card ──────────────────────────────────────────────────────────
  const jcNo = await nextNumber(companyId, "JC");
  const jcLines = lines.map((l) => ({
    id: uid(),
    description: l.description,
    spec: l.spec,
    qtyMilli: l.pricingType === "sqm" ? Math.round(((l.widthMm * l.heightMm) / 1_000_000) * l.qtyMilli) : l.qtyMilli,
    unit: l.unit,
    unitPriceCents: l.unitPriceCents,
    lineTotalCents: Math.round(((l.pricingType === "sqm" ? Math.round(((l.widthMm * l.heightMm) / 1_000_000) * l.qtyMilli) : l.qtyMilli) / 1000) * l.unitPriceCents),
  }));
  await q(`INSERT INTO job_cards (id,company_id,number,job_id,quote_id,client_id,division,status,doc_date,date_work_ready,repairs_works,company_rep,company_rep_date,pricing_mode,lines_json,subtotal_cents,vat_cents,grand_cents,internal_notes)
    VALUES ($1,$2,$3,$4,$5,$6,'signage','issued',$7,$8,'Fabricate 4.0m x 1.0m illuminated fascia and embroider 100 polo shirts.','Kenneth',$9,'with_prices',$10,$11,$12,$13,'Workshop production sheet for Kamukunji branch.')`,
    [uid(), companyId, jcNo, jobId, quoteId, clientId, today, addDays(today, 10), today, JSON.stringify(jcLines), subtotalCents, vatCents, grandCents]);

  console.log(`[reseed]   seeded job card ${jcNo}`);

  // ── 8. Delivery Note ─────────────────────────────────────────────────────
  const dnPrefix = company.dn_prefix || "DN";
  const dnNo = await nextNumber(companyId, dnPrefix);
  const dnLines = lines.map((l) => ({
    id: uid(), description: l.description, spec: l.spec,
    qtyMilli: l.pricingType === "sqm" ? Math.round(((l.widthMm * l.heightMm) / 1_000_000) * l.qtyMilli) : l.qtyMilli,
    unit: l.unit, deliveredQtyMilli: 0, remarks: "Pending dispatch",
  }));
  await q(`INSERT INTO delivery_notes (id,company_id,number,job_id,client_id,division,status,doc_date,lpo_number,recipient_name,delivery_address,driver_name,driver_phone,vehicle_reg,lines_json,goods_condition)
    VALUES ($1,$2,$3,$4,$5,'signage','draft',$6,'FBK-LPO-2026-014','Sarah Mwangi','Kamukunji Road, Nairobi','Joseph Kamau','+254 720 555 101','KDM 418C',$7,'Good condition')`,
    [uid(), companyId, dnNo, jobId, clientId, today, JSON.stringify(dnLines)]);

  console.log(`[reseed]   seeded delivery note ${dnNo}`);

  // ── 9. Invoice ───────────────────────────────────────────────────────────
  const invPrefix = company.inv_prefix || "INV";
  const invNo = await nextNumber(companyId, invPrefix);
  const invoiceId = uid();
  await q(`INSERT INTO invoices (id,company_id,number,kind,status,division,client_id,contact_id,quote_id,job_id,project_title,lpo_number,doc_date,due_date,vat_mode,discount_kind,discount_value,lines_json,totals_json,terms,etims_control,etims_qr,etims_provider,created_by)
    VALUES ($1,$2,$3,'full','partial','signage',$4,$5,$6,$7,'Kamukunji Branch Fascia & Staff Polos','FBK-LPO-2026-014',$8,$9,'exclusive','none',0,$10,$11,'50% deposit received; balance due on installation.',concat('ETIMS-',$3),'','mock','seed')`,
    [invoiceId, companyId, invNo, clientId, cId, quoteId, jobId, today, addDays(today, 30), JSON.stringify(lines), JSON.stringify(totals)]);

  console.log(`[reseed]   seeded invoice ${invNo}`);

  // ── 10. Payment + Receipt ────────────────────────────────────────────────
  const depositCents = Math.round(grandCents / 2);
  const payId = uid();
  await q(`INSERT INTO payments (id,company_id,client_id,invoice_id,amount_cents,method,reference,paid_on,status,created_by)
    VALUES ($1,$2,$3,$4,$5,'bank','FBK-EFT-8841',$6,'posted','seed')`,
    [payId, companyId, clientId, invoiceId, depositCents, today]);

  const rctPrefix = company.rct_prefix || "RCT";
  const rctNo = await nextNumber(companyId, rctPrefix);
  const snapshot = { ...totals, paymentsCents: depositCents, balanceCents: grandCents - depositCents };
  await q(`INSERT INTO receipts (id,company_id,number,payment_id,client_id,invoice_id,amount_cents,status,snapshot_json)
    VALUES ($1,$2,$3,$4,$5,$6,$7,'issued',$8)`,
    [uid(), companyId, rctNo, payId, clientId, invoiceId, depositCents, JSON.stringify(snapshot)]);

  console.log(`[reseed]   seeded payment + receipt (deposit: KES ${(depositCents / 100).toLocaleString()})`);

  // ── 11. Website Request ──────────────────────────────────────────────────
  await q(`INSERT INTO requests (id,company_id,source,contact_name,company_name,phone,email,product,quantity,deadline,message,division,status)
    VALUES ($1,$2,'website','Peter Otieno','Harbour Logistics','+254 722 100 200','peter@harbourlogistics.co.ke','Vehicle branding for 6 vans','6',$3,'Please quote full vinyl wraps and door logos.','signage','new')`,
    [uid(), companyId, addDays(today, 30)]);

  console.log(`[reseed]   seeded website request`);

  // ── 12. Supplier + Purchase Order ────────────────────────────────────────
  const supplierId = uid();

  // detect suppliers table columns
  const { rows: suppCols } = await q(
    `SELECT column_name FROM information_schema.columns WHERE table_name='suppliers' AND table_schema='public'`
  );
  const cols = suppCols.map((r) => r.column_name);
  const hasCategory = cols.includes("category");
  const hasKraPin = cols.includes("kra_pin");
  const hasAddress = cols.includes("address");
  const hasMaterials = cols.includes("materials");

  if (hasCategory && hasKraPin && hasAddress && hasMaterials) {
    await q(`INSERT INTO suppliers (id,company_id,name,category,kra_pin,phone,email,address,materials,notes)
      VALUES ($1,$2,'Nairobi Flex & Acrylics Ltd','Materials & Acrylics','P051889900K','+254 700 111 222','sales@nairobiflex.co.ke','Kirinyaga Road, Nairobi','3mm ACM, Cast Vinyl, 12V LEDs','Primary signage materials supplier.')`,
      [supplierId, companyId]);
  } else {
    await q(`INSERT INTO suppliers (id,company_id,name,phone,email,notes)
      VALUES ($1,$2,'Nairobi Flex & Acrylics Ltd','+254 700 111 222','sales@nairobiflex.co.ke','Primary signage materials supplier.')`,
      [supplierId, companyId]);
  }

  const poNo = await nextNumber(companyId, "PO");
  await q(`INSERT INTO purchases (id,company_id,number,supplier_id,job_id,description,amount_cents,status)
    VALUES ($1,$2,$3,$4,$5,'2 sheets 3mm White ACM + 12V waterproof LED modules',1850000,'issued')`,
    [uid(), companyId, poNo, supplierId, jobId]);

  console.log(`[reseed]   seeded supplier + purchase order ${poNo}`);

  // ── 13. Compliance docs ──────────────────────────────────────────────────
  const { rows: existingDocs } = await q(`SELECT id FROM compliance_docs WHERE company_id=$1 LIMIT 1`, [companyId]);
  if (!existingDocs.length) {
    await q(`INSERT INTO compliance_docs (id,company_id,name,reference,notes) VALUES
      ($1,$2,'Tax compliance certificate','','Add the certificate and its expiry.'),
      ($3,$2,'Single business permit','','Add the permit and its expiry.'),
      ($4,$2,'Certificate of incorporation','','Touchline Branding Limited.')`,
      [uid(), companyId, uid(), uid()]);
    console.log(`[reseed]   seeded compliance_docs`);
  }

  // ── 14. Audit entry ──────────────────────────────────────────────────────
  await q(`INSERT INTO audit_log (company_id,user_id,action,entity,entity_id,detail)
    VALUES ($1,'seed','seed','company',$1,'Clean 1-of-each baseline seeded by reseed.mjs.')`,
    [companyId]);

  await client.query("COMMIT");
  console.log(`\n✅ [reseed] Done — ${companyId}. Realistic 1-of-each data is live.`);
} catch (err) {
  await client.query("ROLLBACK");
  console.error("[reseed] ROLLED BACK:", err);
  process.exit(1);
} finally {
  client.release();
  await pool.end();
}
