import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Shell, useWorkspace } from "@/components/shell";
import { Button, Empty, Field, Panel, Pill, TextArea, TextInput, run } from "@/components/ui";
import { todayNairobi } from "@/lib/touchline/money";
import { listCompliance, saveCompliance } from "@/lib/touchline/api";
import type { ComplianceDoc } from "@/lib/touchline/types";

export const Route = createFileRoute("/compliance/")({ component: CompliancePage });

type ComplianceRow = ComplianceDoc & {
  days: number;
};

function CompliancePage() {
  const { role } = useWorkspace();
  const [docs, setDocs] = useState<ComplianceRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<ComplianceDoc>>({ name: "", reference: "", expiresOn: "", notes: "" });

  const daysUntil = (expiresOn: string): number => {
    if (!expiresOn) return 9999;
    const today = todayNairobi();
    return Math.round((Date.parse(expiresOn) - Date.parse(today)) / 86400000);
  };

  const toneFor = (days: number): "muted" | "gold" | "danger" => {
    if (days <= 0) return "danger";
    if (days <= 30) return "gold";
    return "muted";
  };

  const labelFor = (days: number): string => {
    if (days <= 0) return "Expired";
    if (days <= 30) return `Expires in ${days} day${days === 1 ? "" : "s"}`;
    return `Expires in ${days} days`;
  };

  useEffect(() => {
    let mounted = true;
    listCompliance()
      .then((next) => {
        if (mounted) setDocs(next.map((d) => ({ ...d, days: daysUntil(d.expiresOn) })));
      })
      .catch(() => {
        // Load failure is non-fatal.
      })
      .then(() => {
        if (mounted) setLoaded(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const load = async () => {
    const next = await listCompliance();
    setDocs(next.map((d) => ({ ...d, days: daysUntil(d.expiresOn) })));
  };

  const onSave = async () => {
    await run("Saved", () =>
      saveCompliance({
        data: { id: editing ?? undefined, ...form },
      }),
    );
    setEditing(null);
    setForm({ name: "", reference: "", expiresOn: "", notes: "" });
    await load();
  };

  if (!loaded) {
    return (
      <Shell>
        <PageTitle title="Compliance" />
        <p className="text-sm text-muted">Opening compliance…</p>
      </Shell>
    );
  }

  return (
    <Shell>
      <PageTitle title="Compliance" />
      <Panel title="Compliance documents">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left text-muted">
              <th className="text-left py-2 pr-4">Document</th>
              <th className="text-left py-2 pr-4">Reference</th>
              <th className="text-left py-2 pr-4">Expires on</th>
              <th className="text-right py-2 pr-4">Status</th>
              <th className="text-left py-2 pr-4">Notes</th>
            </tr>
          </thead>
          <tbody>
            {docs.map((d) => (
              <tr key={d.id} className="border-b border-line/60">
                <td className="py-2 pr-4">{d.name}</td>
                <td className="py-2 pr-4">{d.reference || "–"}</td>
                <td className="py-2 pr-4">{d.expiresOn || "–"}</td>
                <td className="py-2 text-right pr-4">
                  <Pill tone={toneFor(d.days)}>{labelFor(d.days)}</Pill>
                </td>
                <td className="py-2 text-pretty pr-4">{d.notes || "–"}</td>
              </tr>
            ))}
            {docs.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-sm text-muted">
                  No compliance documents on file.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Panel>

      {role !== "viewer" ? (
        <Panel title={`Compliance document${editing ? " (editing)" : ""}`}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Document name">
              <TextInput
                value={form.name ?? ""}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <Field label="Reference number">
              <TextInput
                value={form.reference ?? ""}
                onChange={(e) => setForm({ ...form, reference: e.target.value })}
              />
            </Field>
            <Field label="Expires on">
              <TextInput
                type="date"
                value={form.expiresOn ?? ""}
                onChange={(e) => setForm({ ...form, expiresOn: e.target.value })}
              />
            </Field>
            <Field label="Notes">
              <TextArea
                value={form.notes ?? ""}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </Field>
            <div className="flex items-end gap-2 col-span-2 sm:col-span-2">
              <Button onClick={onSave}>Save document</Button>
              <Button variant="ghost" onClick={() => {
                setEditing(null);
                setForm({ name: "", reference: "", expiresOn: "", notes: "" });
              }}>
                Cancel
              </Button>
            </div>
          </div>
        </Panel>
      ) : null}
    </Shell>
  );
}
