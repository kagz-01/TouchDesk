import { useEffect, useMemo, useState } from "react";
import {
  getWorkspace,
  deleteOperationalForm,
  getOperationalForm,
  listJobs,
  listOperationalForms,
  listSuppliers,
  saveOperationalForm,
  transitionOperationalForm,
} from "@/lib/touchline/api";
import type { Workspace } from "@/lib/touchline/types";
import { hasPermission } from "@/lib/touchline/permissions";
import type {
  OperationalForm,
  OperationalFormKind,
  OperationalFormLine,
} from "@/lib/touchline/types";
import { PageTitle } from "./shell";
import {
  Button,
  Field,
  Money,
  Panel,
  Pill,
  Select,
  TextArea,
  TextInput,
  run,
  statusTone,
} from "./ui";

const FORM_KIND_OPTIONS: Array<{
  kind: OperationalFormKind;
  label: string;
  short: string;
  description: string;
}> = [
  { kind: "purchase_requisition", label: "Purchase Requisition", short: "PR", description: "Request goods or services before a supplier purchase is authorised." },
  { kind: "purchase_order", label: "Purchase Order", short: "PO", description: "Authorise a supplier to deliver agreed goods or services." },
  { kind: "goods_received", label: "Goods Received / Inspection", short: "GRN", description: "Record supplier delivery, quantities and inspection condition." },
  { kind: "material_requisition", label: "Material Requisition", short: "MR", description: "Issue or allocate materials to a team, department or job." },
  { kind: "variation_order", label: "Variation / Change Order", short: "VAR", description: "Approve a change in scope, requirement or agreed work." },
  { kind: "work_service_request", label: "Work / Service Request", short: "WSR", description: "Request internal or external work, maintenance or a service." },
];

function kindLabel(kind: OperationalFormKind) {
  return FORM_KIND_OPTIONS.find((option) => option.kind === kind)?.label ?? kind;
}

function newLine(): OperationalFormLine {
  return {
    id: crypto.randomUUID(),
    description: "",
    quantity: 1,
    unit: "",
    amountCents: 0,
    notes: "",
  };
}

export function FormsPage() {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [error, setError] = useState("");
  const [forms, setForms] = useState<OperationalForm[]>([]);
  const [suppliers, setSuppliers] = useState<Awaited<ReturnType<typeof listSuppliers>>["suppliers"]>([]);
  const [jobs, setJobs] = useState<Awaited<ReturnType<typeof listJobs>>>([]);
  const [selectedId, setSelectedId] = useState("");
  const [selectedKind, setSelectedKind] = useState<"all" | OperationalFormKind>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | OperationalForm["status"]>("all");
  const [search, setSearch] = useState("");
  const [createKind, setCreateKind] = useState<OperationalFormKind | "">("");
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<OperationalForm | null>(null);
  const [reason, setReason] = useState("");
  useEffect(() => {
    getWorkspace().then(setWs).catch((err: unknown) =>
      setError(err instanceof Error ? err.message : "Could not open workspace."),
    );
  }, []);
  const permissions = ws?.effectivePermissions ?? ws?.role;
  const canView = hasPermission(permissions, "viewForms");
  const canManage = hasPermission(permissions, "manageForms");

  const load = () => {
    listOperationalForms().then(setForms).catch((err: unknown) =>
      setError(err instanceof Error ? err.message : "Could not load forms."),
    );
  };

  useEffect(() => {
    if (!canView) return;
    load();
    listSuppliers().then((data) => setSuppliers(data.suppliers)).catch(() => undefined);
    listJobs().then(setJobs).catch(() => undefined);
  }, [canView]);

  useEffect(() => {
    if (!selectedId) {
      setDraft(null);
      return;
    }
    getOperationalForm({ data: selectedId })
      .then(setDraft)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load form."));
  }, [selectedId]);

  const visibleForms = useMemo(() => {
    const query = search.trim().toLowerCase();
    return forms.filter((form) =>
      (selectedKind === "all" || form.kind === selectedKind)
      && (statusFilter === "all" || form.status === statusFilter)
      && (!query
        || `${form.number} ${form.title} ${form.requesterName} ${kindLabel(form.kind)}`
          .toLowerCase().includes(query)),
    );
  }, [forms, search, selectedKind, statusFilter]);

  if (!canView) {
    return (
      <Panel title="Access restricted">
        <p className="text-sm text-muted">Your role cannot view operational forms.</p>
      </Panel>
    );
  }

  const createForm = async (kind: OperationalFormKind) => {
    setSaving(true);
    try {
      const form = await saveOperationalForm({
        data: {
          kind,
          title: kindLabel(kind),
          priority: "normal",
          department: "",
          requesterName: ws?.userName ?? "",
          requestedFor: "",
          dueDate: "",
          payload: {
            purpose: "",
            scope: "",
            reason: "",
            location: "",
            receivedFrom: "",
            receivedAt: "",
            condition: "",
            inspectorName: "",
            paymentTerms: "",
            approvalLimitCents: 0,
            lines: [],
            custom: {},
          },
          preparedBy: ws?.userName ?? "",
        },
      });
      setDraft(form);
      setSelectedId(form.id);
      setCreateKind("");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create form.");
    } finally {
      setSaving(false);
    }
  };

  const saveDraft = async () => {
    if (!draft) return;
    await run("Form saved", () =>
      saveOperationalForm({
        data: {
          id: draft.id,
          kind: draft.kind,
          title: draft.title,
          priority: draft.priority,
          department: draft.department,
          requesterName: draft.requesterName,
          requestedFor: draft.requestedFor,
          dueDate: draft.dueDate,
          supplierId: draft.supplierId,
          jobId: draft.jobId,
          quoteId: draft.quoteId,
          invoiceId: draft.invoiceId,
          payload: draft.payload,
          preparedBy: draft.preparedBy,
        },
      }).then((saved) => {
        setDraft(saved);
        load();
        return saved;
      }),
    );
  };

  const transition = async (action: "submit" | "approve" | "reject" | "cancel") => {
    if (!draft) return;
    await run(
      action === "submit"
        ? "Form submitted"
        : action === "approve"
          ? "Form approved"
          : action === "reject"
            ? "Form rejected"
            : "Form cancelled",
      () =>
        transitionOperationalForm({
          data: {
            id: draft.id,
            action,
            reason: reason.trim() || undefined,
            approvedByName: ws?.userName ?? "",
          },
        }).then((saved) => {
          setDraft(saved);
          setReason("");
          load();
          return saved;
        }),
    );
  };

  const removeDraft = async () => {
    if (!draft) return;
    if (!window.confirm("Delete this form? This action cannot be undone.")) return;
    await run("Form deleted", () =>
      deleteOperationalForm({ data: draft.id }).then((rows) => {
        setForms(rows);
        setDraft(null);
        setSelectedId("");
        return rows;
      }),
    );
  };

  const updatePayload = (key: keyof NonNullable<OperationalForm["payload"]>, value: string | number) => {
    if (!draft) return;
    setDraft({
      ...draft,
      payload: {
        ...draft.payload,
        [key]: value,
      },
    });
  };

  const editable = draft && ["draft", "rejected"].includes(draft.status) && canManage;

  const printForm = () => {
    window.print();
  };

  return (
    <div className="grid gap-5">
      <PageTitle title="Forms & Requisitions">
        {canManage && (
          <Button variant="gold" onClick={() => setCreateKind(createKind ? "" : "purchase_requisition")}>
            + New Form
          </Button>
        )}
        {draft && (
          <Button variant="ghost" onClick={printForm}>
            Print
          </Button>
        )}
      </PageTitle>

      {error && (
        <Panel title="Could not complete the action">
          <p className="text-sm text-danger">{error}</p>
        </Panel>
      )}

      {createKind && canManage && (
        <Panel title="Choose a form type">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FORM_KIND_OPTIONS.map((option) => (
              <button
                key={option.kind}
                type="button"
                disabled={saving}
                onClick={() => void createForm(option.kind)}
                className="rounded-2xl border border-line bg-background/40 p-4 text-left transition hover:border-gold/60 hover:bg-gold/5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-base font-black text-ink">{option.label}</span>
                  <span className="rounded-md bg-gold/15 px-2 py-1 text-[10px] font-black text-gold-deep">{option.short}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted">{option.description}</p>
              </button>
            ))}
          </div>
        </Panel>
      )}

      <Panel title="Find a form">
        <div className="grid gap-3 md:grid-cols-[1fr_220px_180px]">
          <TextInput value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search number, title or requester" />
          <Select value={selectedKind} onChange={(event) => setSelectedKind(event.target.value as "all" | OperationalFormKind)}>
            <option value="all">All form types</option>
            {FORM_KIND_OPTIONS.map((option) => (
              <option key={option.kind} value={option.kind}>{option.label}</option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | OperationalForm["status"])}>
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="submitted">Submitted</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
          </Select>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-[minmax(280px,.8fr)_minmax(0,1.4fr)]">
        <Panel title="Form register">
          {visibleForms.length === 0 ? (
            <p className="text-sm text-muted">No forms match this view.</p>
          ) : (
            <div className="grid gap-2">
              {visibleForms.map((form) => (
                <button
                  key={form.id}
                  type="button"
                  onClick={() => setSelectedId(form.id)}
                  className={[
                    "w-full rounded-xl border p-3 text-left transition",
                    selectedId === form.id
                      ? "border-gold bg-gold/10"
                      : "border-line bg-background/40 hover:border-gold/40",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-black text-action">{form.number}</span>
                    <Pill tone={statusTone(form.status)}>{form.status}</Pill>
                  </div>
                  <p className="mt-1 font-semibold text-ink">{form.title}</p>
                  <p className="mt-1 text-xs text-muted">{kindLabel(form.kind)} · {form.requesterName || "No requester"}</p>
                </button>
              ))}
            </div>
          )}
        </Panel>

        {draft ? (
          <article className="document-sheet rounded-2xl border border-line bg-card p-4 shadow-sm sm:p-6">
            <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-action">{kindLabel(draft.kind)}</p>
                <h2 className="mt-1 font-display text-xl font-black text-ink">{draft.title}</h2>
                <p className="mt-1 font-mono text-xs text-muted">{draft.number}</p>
              </div>
              <Pill tone={statusTone(draft.status)}>{draft.status}</Pill>
            </header>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Document title">
                <TextInput value={draft.title} disabled={!editable} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
              </Field>
              <Field label="Priority">
                <Select value={draft.priority} disabled={!editable} onChange={(event) => setDraft({ ...draft, priority: event.target.value as OperationalForm["priority"] })}>
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </Select>
              </Field>
              <Field label="Requester">
                <TextInput value={draft.requesterName} disabled={!editable} onChange={(event) => setDraft({ ...draft, requesterName: event.target.value })} />
              </Field>
              <Field label="Department">
                <TextInput value={draft.department} disabled={!editable} onChange={(event) => setDraft({ ...draft, department: event.target.value })} />
              </Field>
              <Field label="Requested for">
                <TextInput value={draft.requestedFor} disabled={!editable} onChange={(event) => setDraft({ ...draft, requestedFor: event.target.value })} />
              </Field>
              <Field label="Needed / due date">
                <TextInput type="date" value={draft.dueDate} disabled={!editable} onChange={(event) => setDraft({ ...draft, dueDate: event.target.value })} />
              </Field>
              {["purchase_requisition", "purchase_order", "goods_received"].includes(draft.kind) && (
                <Field label="Supplier">
                  <Select value={draft.supplierId ?? ""} disabled={!editable} onChange={(event) => setDraft({ ...draft, supplierId: event.target.value || undefined })}>
                    <option value="">No supplier selected</option>
                    {suppliers.map((supplier) => (
                      <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
                    ))}
                  </Select>
                </Field>
              )}
              <Field label="Related job">
                <Select value={draft.jobId ?? ""} disabled={!editable} onChange={(event) => setDraft({ ...draft, jobId: event.target.value || undefined })}>
                  <option value="">No job selected</option>
                  {jobs.map((job) => (
                    <option key={job.id} value={job.id}>{job.number} — {job.title}</option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="mt-4 grid gap-3">
              <Field label="Purpose / scope">
                <TextArea value={draft.payload.purpose ?? draft.payload.scope ?? ""} disabled={!editable} onChange={(event) => updatePayload("scope", event.target.value)} />
              </Field>
              <Field label="Reason / justification">
                <TextArea value={draft.payload.reason ?? ""} disabled={!editable} onChange={(event) => updatePayload("reason", event.target.value)} />
              </Field>
              {draft.kind === "work_service_request" && (
                <Field label="Location">
                  <TextInput value={draft.payload.location ?? ""} disabled={!editable} onChange={(event) => updatePayload("location", event.target.value)} />
                </Field>
              )}
              {draft.kind === "goods_received" && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Received from">
                    <TextInput value={draft.payload.receivedFrom ?? ""} disabled={!editable} onChange={(event) => updatePayload("receivedFrom", event.target.value)} />
                  </Field>
                  <Field label="Inspection / received by">
                    <TextInput value={draft.payload.inspectorName ?? ""} disabled={!editable} onChange={(event) => updatePayload("inspectorName", event.target.value)} />
                  </Field>
                  <Field label="Condition">
                    <TextInput value={draft.payload.condition ?? ""} disabled={!editable} onChange={(event) => updatePayload("condition", event.target.value)} />
                  </Field>
                </div>
              )}
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-black text-ink">Items / requirements</h3>
                {editable && (
                  <Button variant="ghost" className="min-h-9 px-3 py-1 text-xs" onClick={() => setDraft({ ...draft, payload: { ...draft.payload, lines: [...draft.payload.lines, newLine()] } })}>
                    + Add line
                  </Button>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-background/40">
                      <th className="border border-line px-2 py-2 text-left">Description</th>
                      <th className="border border-line px-2 py-2 text-right">Qty</th>
                      <th className="border border-line px-2 py-2">Unit</th>
                      <th className="border border-line px-2 py-2 text-right">Amount</th>
                      {editable && <th className="border border-line px-2 py-2" />}
                    </tr>
                  </thead>
                  <tbody>
                    {draft.payload.lines.map((line, index) => (
                      <tr key={line.id}>
                        <td className="border border-line px-2 py-2">
                          {editable ? (
                            <TextInput value={line.description} onChange={(event) => {
                              const lines = [...draft.payload.lines];
                              lines[index] = { ...line, description: event.target.value };
                              setDraft({ ...draft, payload: { ...draft.payload, lines } });
                            }} />
                          ) : line.description}
                        </td>
                        <td className="border border-line px-2 py-2">
                          {editable ? (
                            <TextInput type="number" min="0" value={line.quantity} onChange={(event) => {
                              const lines = [...draft.payload.lines];
                              lines[index] = { ...line, quantity: Number(event.target.value) || 0 };
                              setDraft({ ...draft, payload: { ...draft.payload, lines } });
                            }} />
                          ) : line.quantity}
                        </td>
                        <td className="border border-line px-2 py-2">
                          {editable ? (
                            <TextInput value={line.unit} onChange={(event) => {
                              const lines = [...draft.payload.lines];
                              lines[index] = { ...line, unit: event.target.value };
                              setDraft({ ...draft, payload: { ...draft.payload, lines } });
                            }} />
                          ) : line.unit}
                        </td>
                        <td className="border border-line px-2 py-2 text-right tabular-nums">
                          {editable ? (
                            <TextInput type="number" min="0" step="0.01" value={(line.amountCents / 100).toFixed(2)} onChange={(event) => {
                              const lines = [...draft.payload.lines];
                              lines[index] = { ...line, amountCents: Math.round((Number(event.target.value) || 0) * 100) };
                              setDraft({ ...draft, payload: { ...draft.payload, lines } });
                            }} />
                          ) : <Money cents={line.amountCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />}
                        </td>
                        {editable && (
                          <td className="border border-line px-2 py-2">
                            <Button variant="danger" className="min-h-9 px-2 py-1 text-xs" onClick={() => setDraft({ ...draft, payload: { ...draft.payload, lines: draft.payload.lines.filter((_, lineIndex) => lineIndex !== index) } })}>
                              Remove
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                    {draft.payload.lines.length === 0 && (
                      <tr>
                        <td colSpan={editable ? 5 : 4} className="border border-line px-3 py-6 text-center text-xs text-muted">No items or requirements added.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {draft.payload.lines.length > 0 && (
                <div className="mt-2 flex justify-end border-t border-line pt-2 text-sm">
                  <span className="mr-3 font-semibold text-muted">Total</span>
                  <Money
                    cents={draft.payload.lines.reduce((sum, line) => sum + line.amountCents, 0)}
                    currencyCode={ws?.company.currencyCode}
                    currencySymbol={ws?.company.currencySymbol}
                  />
                </div>
              )}
            </div>

            {editable && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                <Button onClick={() => void saveDraft()} disabled={saving}>Save draft</Button>
                <Button variant="gold" onClick={() => void transition("submit")}>Submit for approval</Button>
                {["draft", "rejected", "cancelled"].includes(draft.status) && (
                  <Button variant="danger" onClick={() => void removeDraft()}>Delete</Button>
                )}
              </div>
            )}

            {draft.status === "submitted" && canManage && (
              <div className="mt-5 grid gap-3 border-t border-line pt-4">
                <TextArea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Optional rejection or cancellation reason" />
                <div className="flex flex-wrap gap-2">
                  <Button variant="gold" onClick={() => void transition("approve")}>Approve</Button>
                  <Button variant="danger" onClick={() => void transition("reject")}>Reject</Button>
                  <Button variant="ghost" onClick={() => void transition("cancel")}>Cancel</Button>
                </div>
              </div>
            )}

            {draft.status === "rejected" && draft.rejectedReason && (
              <p className="mt-4 rounded-xl border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
                Rejected: {draft.rejectedReason}
              </p>
            )}
            {draft.status === "cancelled" && draft.cancelledReason && (
              <p className="mt-4 rounded-xl border border-line bg-background/40 p-3 text-sm text-muted">
                Cancelled: {draft.cancelledReason}
              </p>
            )}
            {draft.status === "approved" && (
              <p className="mt-4 rounded-xl border border-ok/30 bg-ok/10 p-3 text-sm text-ok">
                Approved by {draft.approvedByName || "the approver"}.
              </p>
            )}
          </article>
        ) : (
          <Panel title="Select or create a form">
            <p className="text-sm text-muted">Choose a form from the register or create a new one.</p>
          </Panel>
        )}
      </div>
    </div>
  );
}
