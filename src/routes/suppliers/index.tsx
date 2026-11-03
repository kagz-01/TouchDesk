import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Shell, useWorkspace } from "@/components/shell";
import { Button, Empty, Field, Money, Panel, Pill, run, Select, statusTone, TextArea, TextInput } from "@/components/ui";
import { listJobs, listSuppliers, savePurchase, saveSupplier } from "@/lib/touchline/api";
import { parseKes } from "@/lib/touchline/money";

export const Route = createFileRoute("/suppliers/")({ component: SuppliersPage });

type SupplierRow = {
  id: string;
  name: string;
  phone: string;
  email: string;
  notes: string;
  active: boolean;
};

type PurchaseRow = {
  id: string;
  number: string;
  supplierId: string;
  jobId: string;
  description: string;
  amountCents: number;
  status: string;
  supplierName?: string;
};

type SupplierForm = {
  name: string;
  phone: string;
  email: string;
  notes: string;
  active: boolean;
};

type PurchaseForm = {
  supplierId: string;
  jobId: string;
  description: string;
  amount: string;
};

function SuppliersPage() {
  return (
    <Shell>
      <SuppliersList />
    </Shell>
  );
}

function SuppliersList() {
  const { role } = useWorkspace();
  const canWrite = role !== "viewer";
  const isBoss = role === "boss";
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [purchases, setPurchases] = useState<PurchaseRow[]>([]);
  const [jobs, setJobs] = useState<{ id: string; number: string }[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [supplierForm, setSupplierForm] = useState<SupplierForm>({
    name: "",
    phone: "",
    email: "",
    notes: "",
    active: true,
  });
  const [editingSupplierId, setEditingSupplierId] = useState<string | null>(null);
  const [purchaseForm, setPurchaseForm] = useState<PurchaseForm>({
    supplierId: "",
    jobId: "",
    description: "",
    amount: "",
  });

  useEffect(() => {
    let gone = false;
    listSuppliers()
      .then((next) => {
        if (gone) return;
        setSuppliers(next.suppliers);
        setPurchases(next.purchases);
        setLoaded(true);
      })
      .catch((err: unknown) => {
        if (gone) return;
        setError(err instanceof Error ? err.message : "Could not load suppliers");
        setLoaded(true);
      });
    listJobs()
      .then((next) => {
        if (gone) return;
        setJobs(
          next
            .map((job) => ({ id: job.id, number: job.number }))
            .sort((a, b) => a.number.localeCompare(b.number)),
        );
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, []);

  const input = (key: keyof SupplierForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setSupplierForm((prev) => ({ ...prev, [key]: e.target.value }));
  const check = (key: keyof SupplierForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setSupplierForm((prev) => ({ ...prev, [key]: e.target.checked }));
  const purchaseInput = (key: keyof PurchaseForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setPurchaseForm((prev) => ({ ...prev, [key]: e.target.value }));

  const startEdit = (supplier: SupplierRow | null) => {
    setEditingSupplierId(supplier?.id ?? null);
    setSupplierForm(supplier
      ? {
          name: supplier.name,
          phone: supplier.phone,
          email: supplier.email,
          notes: supplier.notes,
          active: supplier.active,
        }
      : { name: "", phone: "", email: "", notes: "", active: true });
  };

  const saveSupplierRow = () =>
    void run("Supplier saved", async () => {
      if (!supplierForm.name.trim()) throw new Error("Supplier name is required.");
      const next = await saveSupplier({
        data: {
          ...(editingSupplierId ? { id: editingSupplierId } : {}),
          name: supplierForm.name.trim(),
          phone: supplierForm.phone,
          email: supplierForm.email,
          notes: supplierForm.notes,
          active: supplierForm.active,
        },
      });
      setSuppliers(next.suppliers);
      setPurchases(next.purchases);
      setEditingSupplierId(null);
      setSupplierForm({ name: "", phone: "", email: "", notes: "", active: true });
    });

  const deleteSupplierRow = (id: string, name: string) => {
    if (!window.confirm(`Delete supplier "${name}"?`)) return;
    // No delete endpoint exposed; mark inactive instead.
    void run("Supplier archived", async () => {
      const row = suppliers.find((s) => s.id === id);
      if (!row) return;
      const next = await saveSupplier({
        data: { id, name: row.name, phone: row.phone, email: row.email, notes: row.notes, active: false },
      });
      setSuppliers(next.suppliers);
      setPurchases(next.purchases);
    });
  };

  const savePurchaseRow = () =>
    void run("Purchase recorded", async () => {
      const amountCents = parseKes(purchaseForm.amount);
      if (amountCents == null || amountCents <= 0) throw new Error("Enter the amount as shillings, e.g. 2500.50.");
      if (!purchaseForm.description.trim()) throw new Error("Enter a description.");
      if (!purchaseForm.supplierId) throw new Error("Choose a supplier.");
      const next = await savePurchase({
        data: {
          supplierId: purchaseForm.supplierId,
          jobId: purchaseForm.jobId || undefined,
          description: purchaseForm.description.trim(),
          amountCents,
        },
      });
      setSuppliers(next.suppliers);
      setPurchases(next.purchases);
      setPurchaseForm({ supplierId: "", jobId: "", description: "", amount: "" });
    });

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!loaded) return <p className="text-sm text-muted">Loading suppliers…</p>;

  return (
    <div className="grid gap-4">
      <PageTitle title="Suppliers">
        {canWrite ? <Button onClick={() => startEdit(null)}>Add supplier</Button> : null}
      </PageTitle>
      {error ? <p className="text-sm text-danger">{error}</p> : null}

      <Panel title="Suppliers">
        {suppliers.length ? (
          <div className="grid gap-2">
            {suppliers.map((supplier) => (
              <div key={supplier.id} className="rounded-xl border border-line p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <p className="font-display font-semibold">{supplier.name}</p>
                  <Pill tone={supplier.active ? "ok" : "muted"}>{supplier.active ? "Active" : "Inactive"}</Pill>
                </div>
                <p className="text-xs text-muted mb-1">
                  {supplier.phone || "—"} · {supplier.email || "—"}
                </p>
                {supplier.notes ? <p className="text-sm">{supplier.notes}</p> : null}
                <div className="mt-2 flex flex-wrap gap-2">
                  {canWrite ? (
                    <>
                      <Button variant="ghost" size="sm" onClick={() => startEdit(supplier)}>Edit</Button>
                      <Button variant="danger" size="sm" onClick={() => deleteSupplierRow(supplier.id, supplier.name)}>
                        Archive
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Empty text="No suppliers yet." />
        )}
        {canWrite ? (
          <Panel title={editingSupplierId ? "Edit supplier" : "Add supplier"} action={<Button onClick={saveSupplierRow}>Save supplier</Button>}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name *">
                <TextInput value={supplierForm.name} onChange={input("name")} required />
              </Field>
              <Field label="Phone">
                <TextInput value={supplierForm.phone} onChange={input("phone")} />
              </Field>
              <Field label="Email">
                <TextInput value={supplierForm.email} onChange={input("email")} />
              </Field>
              <Field label="Notes">
                <TextArea value={supplierForm.notes} onChange={input("notes")} />
              </Field>
            </div>
            <div className="mt-3 flex items-end gap-2">
              <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                <input type="checkbox" checked={supplierForm.active} onChange={check("active")} /> Active
              </label>
              {editingSupplierId ? <Button variant="ghost" onClick={() => startEdit(null)}>Cancel</Button> : null}
            </div>
          </Panel>
        ) : null}
      </Panel>

      <Panel title="Purchases">
        {purchases.length ? (
          <div className="grid gap-2">
            {purchases.map((purchase) => (
              <div key={purchase.id} className="rounded-xl border border-line p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <p className="font-display font-semibold">{purchase.number || "Purchase"}</p>
                  <Pill tone={statusTone(purchase.status)}>{purchase.status}</Pill>
                </div>
                <p className="text-xs text-muted mb-1">
                  {purchase.supplierName || "—"}{purchase.description ? ` · ${purchase.description}` : ""}
                </p>
                <p className="text-sm font-medium tabular-nums"><Money cents={purchase.amountCents} /></p>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
            No supplier purchases yet.
          </p>
        )}
        {isBoss ? (
          <Panel title="Record purchase" action={<Button onClick={savePurchaseRow}>Record purchase</Button>}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Supplier *">
                <Select value={purchaseForm.supplierId} onChange={purchaseInput("supplierId")} required>
                  <option value="">Choose a supplier</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Job (optional)">
                <Select value={purchaseForm.jobId} onChange={purchaseInput("jobId")}>
                  <option value="">None</option>
                  {jobs.map((job) => (
                    <option key={job.id} value={job.id}>
                      {job.number}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Description *">
                <TextInput value={purchaseForm.description} onChange={purchaseInput("description")} required />
              </Field>
              <Field label="Amount KES *">
                <TextInput value={purchaseForm.amount} onChange={purchaseInput("amount")} placeholder="2500.00" />
              </Field>
            </div>
          </Panel>
        ) : null}
      </Panel>
    </div>
  );
}

function statusToneImport(status: string) {
  return ["approved", "paid", "signed", "completed"].includes(status.toLowerCase())
    ? "ok"
    : ["overdue", "rejected", "void", "cancelled", "hold"].includes(status.toLowerCase())
      ? "danger"
      : ["sent", "viewed", "partial", "issued"].includes(status.toLowerCase())
        ? "gold"
        : "muted";
}
