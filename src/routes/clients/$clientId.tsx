import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { DetailHeader, RowLink } from "@/components/list";
import { Shell, useWorkspace } from "@/components/shell";
import { AttachmentsPanel } from "@/components/attachments-panel";
import { Button, Empty, Field, Money, Panel, Pill, Select, TextArea, TextInput, run, statusTone } from "@/components/ui";
import {
  deleteContact,
  deleteSite,
  getClient,
  saveClient,
  saveContact,
  saveSite,
  setRequestStatus,
} from "@/lib/touchline/api";
import { clientStatement } from "@/lib/touchline/api";
import type { Contact, Site } from "@/lib/touchline/types";

export const Route = createFileRoute("/clients/$clientId")({ component: ClientDetailPage });

type ClientPayload = Awaited<ReturnType<typeof getClient>>;

type ClientForm = {
  name: string;
  tradingName: string;
  kraPin: string;
  vatStatus: string;
  clientType: string;
  physicalAddress: string;
  postalAddress: string;
  town: string;
  industry: string;
  notes: string;
  paymentTermsDays: string;
  flag: string;
  whtEnabled: boolean;
  whtRateBps: string;
  whtVatEnabled: boolean;
  whtVatRateBps: string;
};

const FLAGS = ["active", "slow", "hold"] as const;
const CLIENT_TYPES = [
  "Government / County",
  "Corporate",
  "Retail chain",
  "NGO",
  "School / Institution",
  "Individual",
] as const;

function flagTone(flag: string) {
  return flag === "active" ? "ok" : flag === "slow" ? "gold" : "danger";
}

function ClientDetailPage() {
  return (
    <Shell>
      <ClientDetail />
    </Shell>
  );
}

function ClientDetail() {
  const { clientId } = Route.useParams();
  const { role } = useWorkspace();
  const navigate = useNavigate();
  const canWrite = role !== "viewer";
  const [data, setData] = useState<ClientPayload | null>(null);
  const [statement, setStatement] = useState<Awaited<ReturnType<typeof clientStatement>> | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<ClientForm>({
    name: "",
    tradingName: "",
    kraPin: "",
    vatStatus: "",
    clientType: "Corporate",
    physicalAddress: "",
    postalAddress: "",
    town: "",
    industry: "",
    notes: "",
    paymentTermsDays: "30",
    flag: "active",
    whtEnabled: false,
    whtRateBps: "",
    whtVatEnabled: false,
    whtVatRateBps: "",
  });
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [editingSite, setEditingSite] = useState<Site | null>(null);

  const input = (key: keyof ClientForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
  const check = (key: keyof ClientForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.checked }));
  const select = (key: keyof ClientForm) => (e: React.ChangeEvent<HTMLSelectElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const applyClient = (next: ClientPayload) => {
    setData(next);
    setForm({
      name: next.client.name,
      tradingName: next.client.tradingName,
      kraPin: next.client.kraPin,
      vatStatus: next.client.vatStatus,
      clientType: next.client.clientType,
      physicalAddress: next.client.physicalAddress,
      postalAddress: next.client.postalAddress,
      town: next.client.town,
      industry: next.client.industry,
      notes: next.client.notes,
      paymentTermsDays: String(next.client.paymentTermsDays ?? 30),
      flag: next.client.flag,
      whtEnabled: next.client.whtEnabled,
      whtRateBps: String(next.client.whtRateBps ?? 0),
      whtVatEnabled: next.client.whtVatEnabled,
      whtVatRateBps: String(next.client.whtVatRateBps ?? 0),
    });
  };

  useEffect(() => {
    let gone = false;
    getClient({ data: clientId })
      .then((next) => {
        if (gone) return;
        applyClient(next);
        setLoaded(true);
      })
      .catch((err: unknown) => {
        if (gone) return;
        setError(err instanceof Error ? err.message : "Could not load this client");
        setLoaded(true);
      });
    clientStatement({ data: clientId })
      .then((next) => {
        if (gone) return;
        setStatement(next);
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [clientId]);

  const saveClientEdit = () =>
    void run("Client saved", async () => {
      if (!form.name.trim()) throw new Error("Company name is required.");
      const saved = await saveClient({
        data: {
          id: clientId,
          name: form.name.trim(),
          tradingName: form.tradingName,
          kraPin: form.kraPin,
          vatStatus: form.vatStatus || "unknown",
          clientType: form.clientType || "Corporate",
          physicalAddress: form.physicalAddress,
          postalAddress: form.postalAddress,
          town: form.town,
          industry: form.industry,
          notes: form.notes,
          paymentTermsDays: Number(form.paymentTermsDays) || 0,
          flag: form.flag as "active" | "slow" | "hold",
          whtEnabled: form.whtEnabled,
          whtRateBps: Number(form.whtRateBps) || 0,
          whtVatEnabled: form.whtVatEnabled,
          whtVatRateBps: Number(form.whtVatRateBps) || 0,
        },
      });
      applyClient(saved);
    });

  const startContact = (contact: Contact | null) => {
    setEditingContact(contact ?? { id: "", clientId, name: "", jobTitle: "", phone: "", whatsapp: "", email: "", primaryQuotes: false, primaryInvoices: false });
  };

  const saveContactRow = () =>
    void run("Contact saved", async () => {
      if (!editingContact || !editingContact.name.trim()) throw new Error("Contact name is required.");
      const saved = await saveContact({
        data: {
          ...(editingContact.id ? { id: editingContact.id } : {}),
          clientId,
          name: editingContact.name.trim(),
          jobTitle: editingContact.jobTitle,
          phone: editingContact.phone,
          whatsapp: editingContact.whatsapp,
          email: editingContact.email,
          primaryQuotes: editingContact.primaryQuotes,
          primaryInvoices: editingContact.primaryInvoices,
        },
      });
      setData(saved);
      setEditingContact(null);
    });

  const deleteContactRow = (id: string, name: string) => {
    if (!window.confirm(`Delete contact "${name}"?`)) return;
    void run("Contact deleted", async () => {
      const saved = await deleteContact({ data: id });
      setData(saved);
      setEditingContact(null);
    });
  };

  const startSite = (site: Site | null) => {
    setEditingSite(site ?? { id: "", clientId, name: "", address: "", contactName: "", phone: "" });
  };

  const saveSiteRow = () =>
    void run("Site saved", async () => {
      if (!editingSite || !editingSite.name.trim()) throw new Error("Site name is required.");
      const saved = await saveSite({
        data: {
          ...(editingSite.id ? { id: editingSite.id } : {}),
          clientId,
          name: editingSite.name.trim(),
          address: editingSite.address,
          contactName: editingSite.contactName,
          phone: editingSite.phone,
        },
      });
      setData(saved);
      setEditingSite(null);
    });

  const deleteSiteRow = (id: string, name: string) => {
    if (!window.confirm(`Delete site "${name}"?`)) return;
    void run("Site deleted", async () => {
      const saved = await deleteSite({ data: id });
      setData(saved);
      setEditingSite(null);
    });
  };

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!loaded || !data) return <p className="text-sm text-muted">Opening the client…</p>;

  const { client, quotes, invoices, payments } = data;

  return (
    <div className="grid gap-4">
      <DetailHeader
        backTo="/clients"
        backLabel="Clients"
        title={client.name}
        pill={<Pill tone={flagTone(client.flag)}>{client.flag}</Pill>}
        subtitle={
          <span>
            Outstanding <Money cents={client.outstandingCents ?? 0} />{" · "}
            {client.tradingName ? `Trading as ${client.tradingName}` : "No trading name"}
          </span>
        }
        actions={
          canWrite ? (
            <>
              <Button onClick={() => navigate({ to: "/quotes/new", params: {} } as never)}>New quotation</Button>
              <Button variant="gold" onClick={saveClientEdit}>Save changes</Button>
            </>
          ) : null
        }
      />

      {canWrite ? (
        <Panel title="Edit client" action={<Button onClick={saveClientEdit}>Save changes</Button>}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Company name *">
              <TextInput value={form.name} onChange={input("name")} required />
            </Field>
            <Field label="Trading name">
              <TextInput value={form.tradingName} onChange={input("tradingName")} />
            </Field>
            <Field label="KRA PIN">
              <TextInput value={form.kraPin} onChange={input("kraPin")} />
            </Field>
            <Field label="VAT status">
              <TextInput value={form.vatStatus} onChange={input("vatStatus")} />
            </Field>
            <Field label="Client type">
              <Select value={form.clientType} onChange={select("clientType")}>
                {CLIENT_TYPES.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </Select>
            </Field>
            <Field label="Flag">
              <Select value={form.flag} onChange={select("flag")}>
                {FLAGS.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </Select>
            </Field>
            <Field label="Physical address">
              <TextInput value={form.physicalAddress} onChange={input("physicalAddress")} />
            </Field>
            <Field label="Postal address">
              <TextInput value={form.postalAddress} onChange={input("postalAddress")} />
            </Field>
            <Field label="Town">
              <TextInput value={form.town} onChange={input("town")} />
            </Field>
            <Field label="Industry">
              <TextInput value={form.industry} onChange={input("industry")} />
            </Field>
            <Field label="Payment terms (days)">
              <TextInput type="number" value={form.paymentTermsDays} onChange={input("paymentTermsDays")} />
            </Field>
          </div>
          <Field label="Notes">
            <TextArea value={form.notes} onChange={input("notes")} />
          </Field>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-2">
              <label className="text-sm text-muted">Withholding tax</label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.whtEnabled} onChange={check("whtEnabled")} /> Enabled
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.whtVatEnabled} onChange={check("whtVatEnabled")} /> On VAT
              </label>
            </div>
            <Field label="WHT rate (bps)">
              <TextInput type="number" value={form.whtRateBps} onChange={input("whtRateBps")} />
            </Field>
            <Field label="WHT VAT rate (bps)">
              <TextInput type="number" value={form.whtVatRateBps} onChange={input("whtVatRateBps")} />
            </Field>
          </div>
        </Panel>
      ) : null}

      <Panel title="Contacts">
        {client.contacts && client.contacts.length ? (
          <div className="grid gap-2">
            {client.contacts.map((contact) => (
              <div key={contact.id} className="rounded-xl border border-line p-3 text-sm">
                <p className="font-display font-semibold">{contact.name}</p>
                <p className="text-xs text-muted">
                  {contact.jobTitle}{contact.phone ? ` · ${contact.phone}` : ""}{contact.email ? ` · ${contact.email}` : ""}
                  {contact.whatsapp ? ` · WhatsApp ${contact.whatsapp}` : ""}
                  {contact.primaryQuotes ? " · primary quotes" : ""}
                  {contact.primaryInvoices ? " · primary invoices" : ""}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button variant="ghost" size="sm" onClick={() => startContact(contact)}>Edit</Button>
                  <Button variant="danger" size="sm" onClick={() => deleteContactRow(contact.id, contact.name)}>
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
            No contacts yet.
          </p>
        )}
        {canWrite ? (
          <Panel title={editingContact ? "Edit contact" : "Add contact"}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name *">
                <TextInput
                  required
                  value={editingContact?.name ?? ""}
                  onChange={(e) => setEditingContact((prev) => (prev ? { ...prev, name: e.target.value } : null))}
                />
              </Field>
              <Field label="Job title">
                <TextInput
                  value={editingContact?.jobTitle ?? ""}
                  onChange={(e) => setEditingContact((prev) => (prev ? { ...prev, jobTitle: e.target.value } : null))}
                />
              </Field>
              <Field label="Phone">
                <TextInput
                  value={editingContact?.phone ?? ""}
                  onChange={(e) => setEditingContact((prev) => (prev ? { ...prev, phone: e.target.value } : null))}
                />
              </Field>
              <Field label="WhatsApp">
                <TextInput
                  value={editingContact?.whatsapp ?? ""}
                  onChange={(e) => setEditingContact((prev) => (prev ? { ...prev, whatsapp: e.target.value } : null))}
                />
              </Field>
              <Field label="Email">
                <TextInput
                  value={editingContact?.email ?? ""}
                  onChange={(e) => setEditingContact((prev) => (prev ? { ...prev, email: e.target.value } : null))}
                />
              </Field>
              <div className="col-span-2 flex items-end gap-2">
                <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                  <input type="checkbox" checked={editingContact?.primaryQuotes ?? false} readOnly />
                  Primary for quotes
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                  <input type="checkbox" checked={editingContact?.primaryInvoices ?? false} readOnly />
                  Primary for invoices
                </label>
              </div>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditingContact(null)}>Cancel</Button>
              <Button onClick={saveContactRow} disabled={!canWrite}>
                {editingContact ? "Save contact" : "Add contact"}
              </Button>
            </div>
          </Panel>
        ) : null}
      </Panel>

      <Panel title="Sites">
        {client.sites && client.sites.length ? (
          <div className="grid gap-2">
            {client.sites.map((site) => (
              <div key={site.id} className="rounded-xl border border-line p-3 text-sm">
                <p className="font-display font-semibold">{site.name}</p>
                <p className="text-xs text-muted">{site.address}{site.contactName ? ` · ${site.contactName}` : ""}{site.phone ? ` · ${site.phone}` : ""}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button variant="ghost" size="sm" onClick={() => startSite(site)}>Edit</Button>
                  <Button variant="danger" size="sm" onClick={() => deleteSiteRow(site.id, site.name)}>Delete</Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
            No sites yet.
          </p>
        )}
        {canWrite ? (
          <Panel title={editingSite ? "Edit site" : "Add site"}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name *">
                <TextInput
                  required
                  value={editingSite?.name ?? ""}
                  onChange={(e) => setEditingSite((prev) => (prev ? { ...prev, name: e.target.value } : null))}
                />
              </Field>
              <Field label="Address">
                <TextInput
                  value={editingSite?.address ?? ""}
                  onChange={(e) => setEditingSite((prev) => (prev ? { ...prev, address: e.target.value } : null))}
                />
              </Field>
              <Field label="Contact name">
                <TextInput
                  value={editingSite?.contactName ?? ""}
                  onChange={(e) => setEditingSite((prev) => (prev ? { ...prev, contactName: e.target.value } : null))}
                />
              </Field>
              <Field label="Phone">
                <TextInput
                  value={editingSite?.phone ?? ""}
                  onChange={(e) => setEditingSite((prev) => (prev ? { ...prev, phone: e.target.value } : null))}
                />
              </Field>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditingSite(null)}>Cancel</Button>
              <Button onClick={saveSiteRow} disabled={!canWrite}>
                {editingSite ? "Save site" : "Add site"}
              </Button>
            </div>
          </Panel>
        ) : null}
      </Panel>

      <Panel title="Quotations">
        {quotes.length ? (
          <div className="grid gap-2">
            {quotes.map((quote) => (
              <RowLink key={quote.id} to={`/quotes/${quote.id}`}>
                <div className="min-w-0">
                  <p className="font-display font-semibold">{quote.number}</p>
                  <p className="text-xs text-muted">
                    Rev {quote.revision} · {quote.division === "signage" ? "Signage" : "Branding"} · {quote.projectTitle || "—"}
                  </p>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <Money cents={quote.grandCents} />
                  <Pill tone={statusTone(quote.status)}>{quote.status}</Pill>
                </div>
              </RowLink>
            ))}
          </div>
        ) : (
          <Empty text="No quotations for this client yet." />
        )}
      </Panel>

      <Panel title="Invoices">
        {invoices.length ? (
          <div className="grid gap-2">
            {invoices.map((inv) => (
              <RowLink key={inv.id} to={`/invoices/${inv.id}`}>
                <div className="min-w-0">
                  <p className="font-display font-semibold">{inv.number}</p>
                  <p className="text-xs text-muted">{inv.kind} · {inv.docDate || "—"}</p>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <Money cents={inv.grandCents} />
                  <Pill tone={statusTone(inv.status)}>{inv.status}</Pill>
                </div>
              </RowLink>
            ))}
          </div>
        ) : (
          <Empty text="No invoices for this client yet." />
        )}
      </Panel>

      {payments.length ? (
        <Panel title="Payments">
          <div className="grid gap-2">
            {payments.map((p) => (
              <RowLink key={p.id} to={`/payments/${p.receiptId}`}>
                <div className="min-w-0">
                  <p className="font-display font-semibold">{p.receiptNumber || "Receipt"}</p>
                  <p className="text-xs text-muted">
                    {p.method || "—"} · {p.paidOn || "—"}{p.reference ? ` · ${p.reference}` : ""}
                  </p>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <Money cents={p.amountCents} />
                  <Pill tone={statusTone(p.status)}>{p.status}</Pill>
                </div>
              </RowLink>
            ))}
          </div>
        </Panel>
      ) : (
        <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
          No payments recorded for this client.
        </p>
      )}

      {statement ? (
        <Panel title="Statement" action={<Button variant="ghost" onClick={() => window.print()}>Print</Button>}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="text-left text-muted border-b border-line/60">
                  <th className="pb-2">Number</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2">Kind</th>
                  <th className="pb-2 text-right">Grand</th>
                  <th className="pb-2 text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {statement.invoicesFull.map((inv) => (
                  <tr key={inv.id} className="border-b border-line/30">
                    <td className="py-2">{inv.number}</td>
                    <td className="py-2"><Pill tone={statusTone(inv.status)}>{inv.status}</Pill></td>
                    <td className="py-2 text-muted">{inv.kind}</td>
                    <td className="py-2 text-right tabular-nums"><Money cents={inv.totals.grandCents} /></td>
                    <td className="py-2 text-right tabular-nums"><Money cents={inv.balanceCents ?? 0} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-sm text-muted">
            Statements are printed from this page — loadPublic does not support statement kind, so there is no public share link.
          </p>
        </Panel>
      ) : null}

      <AttachmentsPanel entity="client" entityId={clientId} />
    </div>
  );
}
