import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Shell, useWorkspace } from "@/components/shell";
import { Button, Empty, Field, Money, Panel, Pill, run, Select, TextInput } from "@/components/ui";
import { listCatalog, saveCatalogItem } from "@/lib/touchline/api";
import { parseKes } from "@/lib/touchline/money";
import type { Division, PricingType, VatCategory } from "@/lib/touchline/types";

export const Route = createFileRoute("/catalog/")({ component: CatalogPage });

const DIVISIONS = ["branding", "signage"] as const;
const PRICING_TYPES = ["piece", "sqm", "letter", "linear", "lump", "apparel"] as const;
const VAT_CATEGORIES = ["standard", "zero", "exempt"] as const;

type CatalogRow = {
  id: string;
  division: Division;
  name: string;
  description: string;
  category: string;
  pricingType: PricingType;
  unit: string;
  defaultPriceCents: number;
  defaultCostCents: number;
  vatCategory: VatCategory;
  setupFeeCents: number;
  active: boolean;
};

type CatalogForm = {
  division: string;
  name: string;
  description: string;
  category: string;
  pricingType: string;
  unit: string;
  defaultPriceCents: string;
  defaultCostCents: string;
  vatCategory: string;
  setupFeeCents: string;
  active: boolean;
};

function divisionLabel(d: Division) {
  return d === "signage" ? "Signage" : "Branding";
}

function CatalogPage() {
  return (
    <Shell>
      <CatalogList />
    </Shell>
  );
}

function CatalogList() {
  const { role } = useWorkspace();
  const canWrite = role !== "viewer";
  const [items, setItems] = useState<CatalogRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<CatalogForm>({
    division: "branding",
    name: "",
    description: "",
    category: "",
    pricingType: "piece",
    unit: "pcs",
    defaultPriceCents: "",
    defaultCostCents: "",
    vatCategory: "standard",
    setupFeeCents: "",
    active: true,
  });
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    listCatalog()
      .then((next) => {
        setItems(next);
        setLoaded(true);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Could not load catalogue");
        setLoaded(true);
      });
  }, []);

  const input = (key: keyof CatalogForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
  const select = (key: keyof CatalogForm) => (e: React.ChangeEvent<HTMLSelectElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
  const check = (key: keyof CatalogForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.checked }));

  const startEdit = (item: CatalogRow | null) => {
    setEditingId(item?.id ?? null);
    setForm(item
      ? {
          division: item.division,
          name: item.name,
          description: item.description,
          category: item.category,
          pricingType: item.pricingType,
          unit: item.unit,
          defaultPriceCents: String(item.defaultPriceCents / 100),
          defaultCostCents: String(item.defaultCostCents / 100),
          vatCategory: item.vatCategory,
          setupFeeCents: String(item.setupFeeCents / 100),
          active: item.active,
        }
      : {
          division: "branding",
          name: "",
          description: "",
          category: "",
          pricingType: "piece",
          unit: "pcs",
          defaultPriceCents: "",
          defaultCostCents: "",
          vatCategory: "standard",
          setupFeeCents: "",
          active: true,
        });
  };

  const save = () =>
    void run("Item saved", async () => {
      const price = parseKes(form.defaultPriceCents);
      const cost = parseKes(form.defaultCostCents);
      const fee = parseKes(form.setupFeeCents);
      if (price == null || cost == null || fee == null) throw new Error("Enter amounts as shillings, e.g. 850 or 850.50.");
      if (!form.name.trim()) throw new Error("Item name is required.");
      const next = await saveCatalogItem({
        data: {
          ...(editingId ? { id: editingId } : {}),
          division: form.division as Division,
          name: form.name.trim(),
          description: form.description,
          category: form.category,
          pricingType: form.pricingType as PricingType,
          unit: form.unit || "pcs",
          defaultPriceCents: price,
          defaultCostCents: cost,
          vatCategory: form.vatCategory as VatCategory,
          setupFeeCents: fee,
          active: form.active,
        },
      });
      setItems(next);
      setEditingId(null);
      setForm({
        division: "branding",
        name: "",
        description: "",
        category: "",
        pricingType: "piece",
        unit: "pcs",
        defaultPriceCents: "",
        defaultCostCents: "",
        vatCategory: "standard",
        setupFeeCents: "",
        active: true,
      });
    });

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!loaded) return <p className="text-sm text-muted">Loading catalogue…</p>;

  return (
    <div className="grid gap-4">
      <PageTitle title="Catalogue">
        {canWrite ? <Button onClick={() => startEdit(null)}>Add item</Button> : null}
      </PageTitle>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {DIVISIONS.map((division) => {
        const divisionItems = items.filter((item) => item.division === division);
        return (
          <Panel key={division} title={divisionLabel(division)}>
            {divisionItems.length ? (
              <div className="grid gap-2">
                {divisionItems.map((item) => (
                  <div key={item.id} className="rounded-xl border border-line p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <p className="font-display font-semibold">{item.name}</p>
                      <Pill tone={item.active ? "ok" : "muted"}>{item.active ? "Active" : "Inactive"}</Pill>
                    </div>
                    <p className="text-xs text-muted mb-1">
                      {item.category}{item.pricingType ? ` · ${item.pricingType}` : ""}{item.unit ? ` · ${item.unit}` : ""}
                    </p>
                    <p className="text-sm font-medium tabular-nums"><Money cents={item.defaultPriceCents} /></p>
                    <p className="text-xs text-muted">VAT {item.vatCategory}</p>
                    {canWrite ? (
                      <Button variant="ghost" size="sm" onClick={() => startEdit(item)}>
                        Edit
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <Empty text={`No ${divisionLabel(division).toLowerCase()} items yet.`} />
            )}
          </Panel>
        );
      })}
      {canWrite ? (
        <Panel title={editingId ? "Edit item" : "Add item"} action={<Button onClick={save}>Save item</Button>}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Division">
              <Select value={form.division} onChange={select("division")}>
                {DIVISIONS.map((item) => (
                  <option key={item} value={item}>
                    {divisionLabel(item)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Name *">
              <TextInput value={form.name} onChange={input("name")} required />
            </Field>
            <Field label="Description">
              <TextInput value={form.description} onChange={input("description")} />
            </Field>
            <Field label="Category">
              <TextInput value={form.category} onChange={input("category")} />
            </Field>
            <Field label="Pricing type">
              <Select value={form.pricingType} onChange={select("pricingType")}>
                {PRICING_TYPES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Unit">
              <TextInput value={form.unit} onChange={input("unit")} placeholder="pcs" />
            </Field>
            <Field label="Default price KES">
              <TextInput value={form.defaultPriceCents} onChange={input("defaultPriceCents")} placeholder="850.00" />
            </Field>
            <Field label="Default cost KES">
              <TextInput value={form.defaultCostCents} onChange={input("defaultCostCents")} placeholder="420.00" />
            </Field>
            <Field label="VAT category">
              <Select value={form.vatCategory} onChange={select("vatCategory")}>
                {VAT_CATEGORIES.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </Select>
            </Field>
            <Field label="Setup fee KES">
              <TextInput value={form.setupFeeCents} onChange={input("setupFeeCents")} placeholder="0" />
            </Field>
          </div>
          <div className="mt-3 flex items-end gap-2">
            <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
              <input type="checkbox" checked={form.active} onChange={check("active")} /> Active
            </label>
            {editingId ? <Button variant="ghost" onClick={() => startEdit(null)}>Cancel</Button> : null}
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
