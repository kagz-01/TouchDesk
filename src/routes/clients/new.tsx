import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageTitle, Shell, useWorkspace } from "@/components/shell";
import { Button, Field, Panel, Select, TextArea, TextInput, run } from "@/components/ui";
import { saveClient } from "@/lib/touchline/api";
import { CLIENT_TYPES } from "@/lib/touchline/types";

export const Route = createFileRoute("/clients/new")({ component: NewClientPage });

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

function NewClientPage() {
  return (
    <Shell>
      <NewClient />
    </Shell>
  );
}

function NewClient() {
  const { role } = useWorkspace();
  const navigate = useNavigate();
  const canWrite = role !== "viewer";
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

  const input = (key: keyof ClientForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
  const check = (key: keyof ClientForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.checked }));
  const select = (key: keyof ClientForm) => (e: React.ChangeEvent<HTMLSelectElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const save = () =>
    void run("Client saved", async () => {
      if (!form.name.trim()) throw new Error("Company name is required.");
      const saved = await saveClient({
        data: {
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
      navigate({ to: "/clients/$clientId", params: { clientId: saved.client.id } } as never);
    });

  return (
    <div className="grid gap-4">
      <PageTitle title="New client" />
      {!canWrite ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
          Read-only access — creating clients is disabled.
        </p>
      ) : (
        <Panel title="Client details">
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
              <TextInput value={form.vatStatus} onChange={input("vatStatus")} placeholder="e.g. unknown / registered" />
            </Field>
            <Field label="Client type">
              <Select value={form.clientType} onChange={select("clientType")}>
                {CLIENT_TYPES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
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
                <input type="checkbox" checked={form.whtEnabled} onChange={check("whtEnabled")} />
                Enabled
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.whtVatEnabled} onChange={check("whtVatEnabled")} />
                On VAT
              </label>
            </div>
            <Field label="WHT rate (bps)">
              <TextInput type="number" value={form.whtRateBps} onChange={input("whtRateBps")} placeholder="0" />
            </Field>
            <Field label="WHT VAT rate (bps)">
              <TextInput type="number" value={form.whtVatRateBps} onChange={input("whtVatRateBps")} placeholder="0" />
            </Field>
          </div>
          <div className="mt-4">
            <Button onClick={save}>Save client</Button>
          </div>
        </Panel>
      )}
    </div>
  );
}
