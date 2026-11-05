import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { calculate, emptyLine } from "@/lib/touchline/calc";
import type { PricingType, VatCategory } from "@/lib/touchline/calc";
import { amountInWords, dimensionToMm, formatKes, formatMilli, parseKes, parseMilli, type DimUnit } from "@/lib/touchline/money";
import {
  createInvoice,
  duplicateQuote,
  getClient,
  getQuote,
  listCatalog,
  listClients,
  listQuotes,
  openJob,
  reviseQuote,
  saveClient,
  saveContact,
  saveQuote,
  setQuoteStatus,
} from "@/lib/touchline/api";
import type { CatalogItem, Client, Company, DocLine, Quotation } from "@/lib/touchline/types";
import { QuotePaper } from "./paper";
import { SendDialog } from "./send-dialog";
import { Button, Field, Money, Panel, Select, TextArea, TextInput, run } from "./ui";

type Draft = {
  id: string;
  description: string;
  spec: string;
  pricingType: PricingType;
  qty: string;
  price: string;
  width: string;
  height: string;
  length: string;
  letters: string;
  dimUnit: DimUnit;
  unit: string;
  vatCategory: VatCategory;
  optional: boolean;
  optionGroup: string;
  setup: string;
  cost: string;
  siteName: string;
};

function blank(): Draft {
  return {
    id: crypto.randomUUID(),
    description: "",
    spec: "",
    pricingType: "piece",
    qty: "1",
    price: "",
    width: "",
    height: "",
    length: "",
    letters: "",
    dimUnit: "m",
    unit: "pcs",
    vatCategory: "standard",
    optional: false,
    optionGroup: "",
    setup: "",
    cost: "",
    siteName: "",
  };
}

function fromDoc(line: DocLine): Draft {
  return {
    id: line.id,
    description: line.description,
    spec: line.spec,
    pricingType: line.pricingType,
    qty: formatMilli(line.qtyMilli),
    price: formatKes(line.unitPriceCents),
    width: line.widthMm ? formatMilli(line.widthMm) : "",
    height: line.heightMm ? formatMilli(line.heightMm) : "",
    length: line.lengthMm ? formatMilli(line.lengthMm) : "",
    letters: line.letterCount ? String(line.letterCount) : "",
    dimUnit: "mm",
    unit: line.unit,
    vatCategory: line.vatCategory,
    optional: line.optional,
    optionGroup: line.optionGroup,
    setup: line.setupFeeCents ? formatKes(line.setupFeeCents) : "",
    cost: line.unitCostCents ? formatKes(line.unitCostCents) : "",
    siteName: line.siteName,
  };
}

function toDoc(draft: Draft): DocLine {
  const qty = parseMilli(draft.qty) ?? 0;
  const width = draft.pricingType === "sqm" ? dimensionToMm(draft.width || "0", draft.dimUnit) ?? 0 : 0;
  const height = draft.pricingType === "sqm" ? dimensionToMm(draft.height || "0", draft.dimUnit) ?? 0 : 0;
  const length = draft.pricingType === "linear" ? dimensionToMm(draft.length || "0", draft.dimUnit) ?? 0 : 0;
  return {
    ...emptyLine(draft.id),
    description: draft.description,
    spec: draft.spec,
    pricingType: draft.pricingType,
    qtyMilli: qty,
    unitPriceCents: parseKes(draft.price) ?? 0,
    widthMm: width,
    heightMm: height,
    lengthMm: length,
    letterCount: Number(draft.letters) || 0,
    unit: draft.unit,
    vatCategory: draft.vatCategory,
    optional: draft.optional,
    optionGroup: draft.optionGroup,
    setupFeeCents: parseKes(draft.setup) ?? 0,
    unitCostCents: parseKes(draft.cost) ?? 0,
    siteName: draft.siteName,
    siteId: "",
    apparel: [],
  };
}

export function QuoteEditor({ quoteId, initialClientId, company, role }: { quoteId: string; initialClientId?: string; company: Company; role: string }) {
  const navigate = useNavigate();
  const fresh = quoteId === "new";
  const [clients, setClients] = useState<Client[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [division, setDivision] = useState<"branding" | "signage">("branding");
  const [clientId, setClientId] = useState(initialClientId || "");
  const [projectTitle, setProjectTitle] = useState("");
  const [clientRef, setClientRef] = useState("");
  const [vatMode, setVatMode] = useState<"exclusive" | "inclusive">("exclusive");
  const [discountKind, setDiscountKind] = useState<"none" | "percent" | "fixed">("none");
  const [discountValue, setDiscountValue] = useState("0");
  const [validity, setValidity] = useState("");
  const [terms, setTerms] = useState(company.defaultTerms);
  const [notes, setNotes] = useState("");
  const [costNotes, setCostNotes] = useState("");
  const [tender, setTender] = useState(false);
  const [lines, setLines] = useState<Draft[]>([blank()]);
  const [status, setStatus] = useState("draft");
  const [number, setNumber] = useState("");
  const [revision, setRevision] = useState(1);
  const [locked, setLocked] = useState(false);
  const [preview, setPreview] = useState(false);
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [showQuickClient, setShowQuickClient] = useState(false);
  const [quickClientName, setQuickClientName] = useState("");
  const [quickClientPhone, setQuickClientPhone] = useState("");
  const [quickClientSaving, setQuickClientSaving] = useState(false);
  const [pastQuotes, setPastQuotes] = useState<Awaited<ReturnType<typeof listQuotes>>>([]);

  useEffect(() => {
    listClients({ data: "" }).then((rows) => setClients(rows)).catch(() => undefined);
    listCatalog().then(setCatalog).catch(() => undefined);
    if (fresh) {
      listQuotes().then((rows) => setPastQuotes(rows.filter((q) => !q.isTemplate))).catch(() => undefined);
    }
  }, [fresh]);

  useEffect(() => {
    if (!clientId) {
      setContactPhone("");
      setContactEmail("");
      return;
    }
    getClient({ data: clientId })
      .then((payload) => {
        const primary = payload.client.contacts?.find((c) => c.primaryQuotes) || payload.client.contacts?.[0];
        if (primary) {
          setContactPhone(primary.phone || primary.whatsapp || "");
          setContactEmail(primary.email || "");
        }
      })
      .catch(() => undefined);
  }, [clientId]);

  useEffect(() => {
    if (fresh) return;
    getQuote({ data: quoteId }).then((payload) => {
      const quote = payload.quote;
      setDivision(quote.division);
      setClientId(quote.clientId);
      setProjectTitle(quote.projectTitle);
      setClientRef(quote.clientRef);
      setVatMode(quote.vatMode);
      setDiscountKind(quote.discountKind);
      setDiscountValue(quote.discountKind === "percent" ? String(quote.discountValue / 100) : formatKes(quote.discountValue));
      setValidity(quote.validityUntil);
      setTerms(quote.terms);
      setNotes(quote.internalNotes);
      setCostNotes(quote.costNotes);
      setTender(quote.tender);
      setLines(quote.lines.map(fromDoc));
      setStatus(quote.status);
      setNumber(quote.number);
      setRevision(quote.revision);
      setLocked(!quote.isTemplate && !["draft", "rejected"].includes(quote.status));
    }).catch(() => undefined);
  }, [fresh, quoteId]);

  useEffect(() => {
    const client = clients.find((item) => item.id === clientId);
    const contact = client?.contacts?.find((item) => item.primaryQuotes) ?? client?.contacts?.[0];
    setContactPhone(contact?.whatsapp || contact?.phone || "");
    setContactEmail(contact?.email || "");
  }, [clients, clientId]);

  const docs = useMemo(() => lines.map(toDoc), [lines]);
  const discount = discountKind === "percent" ? Math.round((Number(discountValue) || 0) * 100) : parseKes(discountValue) ?? 0;
  const totals = useMemo(
    () =>
      calculate({
        lines: docs,
        vatMode,
        vatRateBps: company.vatRateBps,
        discountKind,
        discountValue: discount,
        selectedOptions: ["A", "B", "C"],
        withholdingBps: 0,
        withholdingVatBps: 0,
        paymentsCents: 0,
        creditsCents: 0,
      }),
    [docs, vatMode, company.vatRateBps, discountKind, discount],
  );

  const quoteView: Quotation = {
    id: quoteId,
    rootId: quoteId,
    number,
    revision,
    division,
    clientId,
    contactId: "",
    projectTitle,
    clientRef,
    status,
    vatMode,
    discountKind,
    discountValue: discount,
    selectedOptions: ["A"],
    validityUntil: validity,
    terms,
    internalNotes: notes,
    costNotes,
    preparedBy: "",
    lines: docs,
    totals,
    isTemplate: false,
    templateName: "",
    tender,
    updatedAt: new Date().toISOString(),
  };

  const handleQuickAddClient = async () => {
    if (!quickClientName.trim()) return;
    setQuickClientSaving(true);
    try {
      const res = await saveClient({
        data: {
          name: quickClientName.trim(),
          town: "Nairobi",
          clientType: "Direct",
          flag: "active",
          paymentTermsDays: 14,
        },
      });
      if (res?.client) {
        if (quickClientPhone.trim()) {
          await saveContact({
            data: {
              clientId: res.client.id,
              name: quickClientName.trim(),
              phone: quickClientPhone.trim(),
              whatsapp: quickClientPhone.trim(),
              primaryQuotes: true,
            },
          }).catch(() => undefined);
        }
        setClients((prev) => [...prev, res.client]);
        setClientId(res.client.id);
        if (quickClientPhone.trim()) setContactPhone(quickClientPhone.trim());
        setQuickClientName("");
        setQuickClientPhone("");
        setShowQuickClient(false);
      }
    } finally {
      setQuickClientSaving(false);
    }
  };

  const loadFromPastQuote = async (pastId: string) => {
    if (!pastId) return;
    try {
      const payload = await getQuote({ data: pastId });
      const q = payload.quote;
      setDivision(q.division);
      setProjectTitle(q.projectTitle ? `${q.projectTitle} (copy)` : "");
      setClientRef(q.clientRef);
      setVatMode(q.vatMode);
      setDiscountKind(q.discountKind);
      setDiscountValue(q.discountKind === "percent" ? String(q.discountValue / 100) : formatKes(q.discountValue));
      setTerms(q.terms);
      setNotes(q.internalNotes);
      setCostNotes(q.costNotes);
      setLines(q.lines.map(fromDoc).map((l) => ({ ...l, id: Math.random().toString(36).slice(2) })));
    } catch {
      /* ignore */
    }
  };

  const update = (id: string, patch: Partial<Draft>) => setLines((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  const addFromCatalog = (itemId: string) => {
    const item = catalog.find((entry) => entry.id === itemId);
    if (!item) return;
    const row = blank();
    row.description = item.name;
    row.pricingType = item.pricingType;
    row.unit = item.unit;
    row.price = formatKes(item.defaultPriceCents);
    row.cost = item.defaultCostCents ? formatKes(item.defaultCostCents) : "";
    row.setup = item.setupFeeCents ? formatKes(item.setupFeeCents) : "";
    row.vatCategory = item.vatCategory;
    setLines((rows) => [...rows.filter((line) => line.description || line.price), row]);
    setDivision(item.division);
  };

  const save = () =>
    run("Quotation saved", async () => {
      const saved = await saveQuote({
        data: {
          id: fresh ? undefined : quoteId,
          division,
          clientId,
          projectTitle,
          clientRef,
          vatMode,
          discountKind,
          discountValue: discount,
          selectedOptions: ["A"],
          validityUntil: validity,
          terms,
          internalNotes: notes,
          costNotes,
          tender,
          lines: docs,
        },
      });
      if (saved && fresh) navigate({ to: "/quotes/$quoteId", params: { quoteId: saved.quote.id } });
      return saved;
    });

  return (
    <div className="grid gap-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-extrabold">{fresh ? "New quotation" : number || "Quotation"}{revision > 1 ? ` Rev ${revision}` : ""}</h1>
          <p className="text-sm text-muted">{status} · {division === "signage" ? "Touchline Signage" : "Touchline Branding"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => setPreview((v) => !v)}>{preview ? "Edit" : "Preview"}</Button>
          {!locked && role !== "viewer" ? <Button onClick={() => void save()}>Save</Button> : null}
          {!fresh && locked && role !== "viewer" ? <Button variant="ghost" onClick={() => void run("Revision created", () => reviseQuote({ data: quoteId }).then((q) => navigate({ to: "/quotes/$quoteId", params: { quoteId: q.quote.id } })))}>Revise</Button> : null}
          {!fresh ? (
            <Button
              variant="ghost"
              onClick={() =>
                void run("Template copied to new quote", () =>
                  duplicateQuote({ data: quoteId }).then((q) => navigate({ to: "/quotes/$quoteId", params: { quoteId: q.quote.id } }))
                )
              }
            >
              📄 Use as Template
            </Button>
          ) : null}
        </div>
      </div>

      {fresh && pastQuotes.length > 0 && !preview ? (
        <div className="rounded-2xl border border-line bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-action">⚡ Speed up with a past quote</p>
            <p className="text-xs text-muted">Copy lines, dimensions &amp; specs from a previous quote</p>
          </div>
          <Select
            className="w-full sm:max-w-xs text-xs"
            value=""
            onChange={(e) => {
              void loadFromPastQuote(e.target.value);
              e.target.value = "";
            }}
          >
            <option value="">Choose past quote to copy…</option>
            {pastQuotes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.number || "Draft"} · {item.clientName || "Client"} · {item.projectTitle || "Project"}
              </option>
            ))}
          </Select>
        </div>
      ) : null}

      {preview ? (
        <div>
          <div className="no-print mb-3 flex flex-wrap items-center gap-2">
            <Button variant="gold" onClick={() => window.print()}>Print or save PDF</Button>
            {!fresh ? (
              <SendDialog
                kind="quote"
                entity="quotation"
                docId={quoteId}
                title={`Quotation ${number || ""}`.trim()}
                messageLine={projectTitle}
                defaultPhone={contactPhone}
                defaultEmail={contactEmail}
              />
            ) : null}
          </div>
          <QuotePaper company={company} quote={quoteView} words={amountInWords(totals.grandCents)} clientName={clients.find((c) => c.id === clientId)?.name || "Client"} />
        </div>
      ) : (
        <>
          <Panel>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Division / Brand">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-card p-1.5 shadow-2xs">
                    <img
                      src={division === "signage" ? "/brand/signage-dark.png" : "/brand/branding-dark.png"}
                      alt={division}
                      className="theme-light-only max-h-full max-w-full object-contain"
                    />
                    <img
                      src={division === "signage" ? "/brand/signage-light.png" : "/brand/branding-light.png"}
                      alt={division}
                      className="theme-dark-only max-h-full max-w-full object-contain"
                    />
                  </div>
                  <Select
                    className="flex-1"
                    value={division}
                    onChange={(e) => setDivision(e.target.value === "signage" ? "signage" : "branding")}
                  >
                    <option value="branding">Touchline Branding (Apparel, Promo, Print)</option>
                    <option value="signage">Touchline Signage (3D, LED, Boards, Outdoor)</option>
                  </Select>
                </div>
              </Field>
              <div>
                <div className="flex items-center justify-between pb-1">
                  <label className="text-xs font-semibold text-muted">Client</label>
                  <button
                    type="button"
                    onClick={() => setShowQuickClient((v) => !v)}
                    className="text-xs font-semibold text-action hover:underline"
                  >
                    {showQuickClient ? "Cancel" : "+ Quick Add"}
                  </button>
                </div>
                {showQuickClient ? (
                  <div className="rounded-xl border border-line bg-background/50 p-3 grid gap-2">
                    <TextInput
                      placeholder="Company or Client Name"
                      value={quickClientName}
                      onChange={(e) => setQuickClientName(e.target.value)}
                    />
                    <TextInput
                      type="tel"
                      placeholder="WhatsApp phone (e.g. 0712345678)"
                      value={quickClientPhone}
                      onChange={(e) => setQuickClientPhone(e.target.value)}
                    />
                    <Button
                      type="button"
                      disabled={quickClientSaving || !quickClientName.trim()}
                      onClick={() => void handleQuickAddClient()}
                      className="text-xs py-1.5 h-auto"
                    >
                      {quickClientSaving ? "Saving…" : "Save & Select Client"}
                    </Button>
                  </div>
                ) : (
                  <Select value={clientId} onChange={(e) => setClientId(e.target.value)}>
                    <option value="">Choose</option>
                    {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
                  </Select>
                )}
              </div>
              <Field label="Project">
                <TextInput value={projectTitle} onChange={(e) => setProjectTitle(e.target.value)} placeholder="Fascia signage for 5 branches" />
              </Field>
              <Field label="Client reference / tender">
                <TextInput value={clientRef} onChange={(e) => setClientRef(e.target.value)} />
              </Field>
              <Field label="Prices">
                <Select value={vatMode} onChange={(e) => setVatMode(e.target.value === "inclusive" ? "inclusive" : "exclusive")}>
                  <option value="exclusive">VAT exclusive</option>
                  <option value="inclusive">VAT inclusive</option>
                </Select>
              </Field>
              <Field label="Valid until">
                <TextInput type="date" value={validity} onChange={(e) => setValidity(e.target.value)} />
              </Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={tender} onChange={(e) => setTender(e.target.checked)} /> Tender</label>
            </div>
          </Panel>

          <Panel title="Lines" action={
            <Select className="max-w-64" value="" onChange={(e) => { addFromCatalog(e.target.value); e.target.value = ""; }}>
              <option value="">Add from catalog</option>
              {catalog.filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.division === "signage" ? "Signage" : "Branding"} · {item.name}</option>)}
            </Select>
          }>
            <div className="grid gap-3">
              {lines.map((line, index) => (
                <div key={line.id} className="grid gap-2 rounded-xl border border-line p-3">
                  <div className="flex items-center justify-between">
                    <p className="font-display text-sm font-bold">Line {index + 1}</p>
                    <button type="button" className="text-sm text-danger" onClick={() => setLines((rows) => rows.filter((row) => row.id !== line.id))}>Remove</button>
                  </div>
                  <TextInput value={line.description} placeholder="Description" onChange={(e) => update(line.id, { description: e.target.value })} />
                  <div className="grid gap-2 sm:grid-cols-4">
                    <Select value={line.pricingType} onChange={(e) => update(line.id, { pricingType: e.target.value as PricingType })}>
                      <option value="piece">Per piece</option>
                      <option value="sqm">Per sqm</option>
                      <option value="letter">Per letter</option>
                      <option value="linear">Per metre</option>
                      <option value="lump">Lump sum</option>
                      <option value="apparel">Apparel</option>
                    </Select>
                    <TextInput value={line.qty} inputMode="decimal" placeholder="Qty" onChange={(e) => update(line.id, { qty: e.target.value })} />
                    <TextInput value={line.price} inputMode="decimal" placeholder="Unit price KES" onChange={(e) => update(line.id, { price: e.target.value })} />
                    <Select value={line.vatCategory} onChange={(e) => update(line.id, { vatCategory: e.target.value as VatCategory })}>
                      <option value="standard">VAT 16%</option>
                      <option value="zero">Zero-rated</option>
                      <option value="exempt">Exempt</option>
                    </Select>
                  </div>
                  {(line.pricingType === "sqm" || line.pricingType === "linear") && (
                    <div className="grid gap-2 sm:grid-cols-4">
                      {line.pricingType === "sqm" ? <TextInput value={line.width} placeholder="Width" onChange={(e) => update(line.id, { width: e.target.value })} /> : null}
                      {line.pricingType === "sqm" ? <TextInput value={line.height} placeholder="Height" onChange={(e) => update(line.id, { height: e.target.value })} /> : null}
                      {line.pricingType === "linear" ? <TextInput value={line.length} placeholder="Length" onChange={(e) => update(line.id, { length: e.target.value })} /> : null}
                      <Select value={line.dimUnit} onChange={(e) => update(line.id, { dimUnit: e.target.value as DimUnit })}>
                        <option value="mm">mm</option>
                        <option value="cm">cm</option>
                        <option value="m">m</option>
                        <option value="ft">ft</option>
                      </Select>
                    </div>
                  )}
                  {line.pricingType === "letter" ? <TextInput value={line.letters} placeholder="Number of letters" onChange={(e) => update(line.id, { letters: e.target.value })} /> : null}
                  <div className="grid gap-2 sm:grid-cols-3">
                    <TextInput value={line.spec} placeholder="Size or spec" onChange={(e) => update(line.id, { spec: e.target.value })} />
                    <TextInput value={line.siteName} placeholder="Site / branch" onChange={(e) => update(line.id, { siteName: e.target.value })} />
                    <TextInput value={line.optionGroup} placeholder="Option A or B" onChange={(e) => update(line.id, { optionGroup: e.target.value })} />
                  </div>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={line.optional} onChange={(e) => update(line.id, { optional: e.target.checked })} /> Optional, not in the total</label>
                  {role === "boss" ? <TextInput value={line.cost} placeholder="Private unit cost KES" onChange={(e) => update(line.id, { cost: e.target.value })} /> : null}
                </div>
              ))}
              <Button variant="ghost" onClick={() => setLines((rows) => [...rows, blank()])}>Add line</Button>
            </div>
          </Panel>

          <Panel title="Totals">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Discount">
                <Select value={discountKind} onChange={(e) => setDiscountKind(e.target.value as typeof discountKind)}>
                  <option value="none">None</option>
                  <option value="percent">Percent</option>
                  <option value="fixed">Fixed KES</option>
                </Select>
              </Field>
              {discountKind !== "none" ? <Field label={discountKind === "percent" ? "Percent" : "Amount"}><TextInput value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} /></Field> : null}
            </div>
            <div className="mt-4 grid gap-1 text-sm">
              <p className="flex justify-between"><span>Subtotal</span><Money cents={totals.subtotalCents} /></p>
              <p className="flex justify-between"><span>Discount</span><Money cents={totals.discountCents} /></p>
              <p className="flex justify-between"><span>VAT</span><Money cents={totals.vatCents} /></p>
              <p className="flex justify-between font-display text-lg font-bold"><span>Total</span><Money cents={totals.grandCents} /></p>
              <p className="text-pretty text-muted">{amountInWords(totals.grandCents)}</p>
              {role === "boss" ? <p className="text-muted">Margin {(totals.marginBps / 100).toFixed(1)}% · profit <Money cents={totals.profitCents} /></p> : null}
            </div>
          </Panel>

          <Panel title="Terms and notes">
            <TextArea value={terms} onChange={(e) => setTerms(e.target.value)} />
            <div className="mt-3">
              <Field label="Internal note (not printed)"><TextArea value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
            </div>
            {role === "boss" ? <div className="mt-3"><Field label="Cost build-up (boss only)"><TextArea value={costNotes} onChange={(e) => setCostNotes(e.target.value)} /></Field></div> : null}
          </Panel>

          {!fresh && role !== "viewer" ? (
            <Panel title="Status">
              <div className="flex flex-wrap gap-2">
                {["draft", "sent", "viewed", "approved", "rejected", "expired"].map((item) => (
                  <Button key={item} variant={status === item ? "gold" : "ghost"} onClick={() => void run("Status updated", () => setQuoteStatus({ data: { id: quoteId, status: item } }).then(() => setStatus(item)))}>{item}</Button>
                ))}
                {status === "approved" ? (
                  <Button onClick={() => void run("Job opened", async () => {
                    const lpo = window.prompt("Client LPO number", "") ?? "";
                    const job = await openJob({ data: { quoteId, lpoNumber: lpo } });
                    navigate({ to: "/jobs/$jobId", params: { jobId: job.job.id } });
                  })}>Open job</Button>
                ) : null}
                {status === "approved" ? (
                  <Button variant="ghost" onClick={() => void run("Invoice draft created", () => createInvoice({ data: { quoteId, kind: "full" } }).then((inv) => navigate({ to: "/invoices/$invoiceId", params: { invoiceId: inv.invoice.id } })))}>Invoice</Button>
                ) : null}
              </div>
            </Panel>
          ) : null}

          {/* Sticky Mobile Summary & Action Bar */}
          <div className="no-print fixed inset-x-0 bottom-14 z-30 flex items-center justify-between border-t border-line bg-card/95 px-4 py-3 shadow-lg backdrop-blur lg:hidden">
            <div>
              <p className="text-[11px] font-semibold text-muted uppercase tracking-wider">Total Amount</p>
              <p className="font-display text-lg font-extrabold text-ink">
                <Money cents={totals.grandCents} />
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                className="text-xs px-3 py-2 h-auto"
                onClick={() => setPreview(true)}
              >
                Preview
              </Button>
              {!locked && role !== "viewer" ? (
                <Button
                  className="text-xs px-4 py-2 h-auto font-bold"
                  onClick={() => void save()}
                >
                  Save
                </Button>
              ) : null}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
