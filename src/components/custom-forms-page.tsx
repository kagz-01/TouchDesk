import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Archive,
  FileText,
  Plus,
  Printer,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  getWorkspace,
  listCustomFormSubmissions,
  listCustomFormTemplates,
  saveCustomFormSubmission,
  saveCustomFormTemplate,
  setCustomFormTemplateActive,
  transitionCustomFormSubmission,
} from "@/lib/touchline/api";
import { hasPermission } from "@/lib/touchline/permissions";
import {
  CUSTOM_FORM_FIELD_TYPES,
  normalizeCustomFormTemplate,
} from "@/lib/touchline/custom-form-engine";
import type {
  CustomFormField,
  CustomFormFieldType,
  CustomFormSubmission,
  CustomFormTemplate,
  CustomFormTemplateInput,
  CustomFormValue,
} from "@/lib/touchline/custom-form-engine";
import type { Workspace } from "@/lib/touchline/types";
import { Button, Empty, Field, Panel, Pill, Select, Spinner, TextArea, TextInput, run, statusTone } from "./ui";

type ResponseEditor = {
  template: CustomFormTemplate;
  values: Record<string, CustomFormValue>;
  submission?: CustomFormSubmission;
};

function newField(): CustomFormField {
  return {
    id: `field-${crypto.randomUUID().replaceAll("-", "").slice(0, 32)}`,
    label: "New field",
    type: "text",
    required: false,
    helpText: "",
    options: [],
  };
}

function newTemplate(): CustomFormTemplateInput {
  return {
    name: "",
    category: "General",
    description: "",
    active: true,
    fields: [newField()],
  };
}

function cloneTemplate(template: CustomFormTemplate): CustomFormTemplateInput {
  return { ...template, fields: template.fields.map((field) => ({ ...field, options: [...field.options] })) };
}

function emptyValues(template: CustomFormTemplate): Record<string, CustomFormValue> {
  return Object.fromEntries(
    template.fields.map((field) => [field.id, field.type === "checkbox" ? false : ""]),
  );
}

function displayDate(value: string): string {
  if (!value) return "";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString("en-KE", { timeZone: "Africa/Nairobi" });
}

function displayValue(field: CustomFormField, value: CustomFormValue | undefined): string {
  if (field.type === "checkbox") return value === true ? "Yes" : "No";
  if (value === undefined || value === "") return "—";
  return String(value);
}

export function CustomFormsPage() {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [templates, setTemplates] = useState<CustomFormTemplate[]>([]);
  const [submissions, setSubmissions] = useState<CustomFormSubmission[]>([]);
  const [templateDraft, setTemplateDraft] = useState<CustomFormTemplateInput | null>(null);
  const [responseEditor, setResponseEditor] = useState<ResponseEditor | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getWorkspace()
      .then(async (nextWorkspace) => {
        const canView = hasPermission(nextWorkspace.effectivePermissions, "viewForms");
        const canManage = hasPermission(nextWorkspace.effectivePermissions, "manageWorkspace");
        if (!canView && !canManage) throw new Error("You do not have permission to view or configure custom forms.");
        const [nextTemplates, nextSubmissions] = await Promise.all([
          listCustomFormTemplates(),
          canView ? listCustomFormSubmissions() : Promise.resolve([] as CustomFormSubmission[]),
        ]);
        if (!active) return;
        setWorkspace(nextWorkspace);
        setTemplates(nextTemplates);
        setSubmissions(nextSubmissions);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load custom forms.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const canManageWorkspace = hasPermission(workspace?.effectivePermissions, "manageWorkspace");
  const canManageForms = hasPermission(workspace?.effectivePermissions, "manageForms");
  const canViewForms = hasPermission(workspace?.effectivePermissions, "viewForms");
  const groupedTemplates = useMemo(() => {
    const groups = new Map<string, CustomFormTemplate[]>();
    for (const template of templates) {
      const current = groups.get(template.category) ?? [];
      current.push(template);
      groups.set(template.category, current);
    }
    return [...groups.entries()];
  }, [templates]);

  const saveTemplate = async () => {
    if (!templateDraft) return;
    const saved = await run("Custom form template saved", async () =>
      saveCustomFormTemplate({ data: normalizeCustomFormTemplate(templateDraft) }),
    );
    if (saved) {
      setTemplates(saved);
      setTemplateDraft(null);
    }
  };

  const changeTemplateAvailability = async (template: CustomFormTemplate) => {
    const next = await run(
      template.active ? "Form template archived" : "Form template restored",
      () => setCustomFormTemplateActive({ data: { id: template.id, active: !template.active } }),
    );
    if (next) setTemplates(next);
  };

  const openNewResponse = (template: CustomFormTemplate) => {
    setResponseEditor({ template, values: emptyValues(template) });
    setRejectReason("");
    setRejecting(false);
  };

  const openSubmission = (submission: CustomFormSubmission) => {
    setResponseEditor({
      submission,
      template: submission.template,
      values: { ...submission.values },
    });
    setRejectReason("");
    setRejecting(false);
  };

  const saveResponse = async (action: "save" | "submit") => {
    if (!responseEditor?.template.id) return;
    const saved = await run(
      action === "submit" ? "Custom form submitted" : "Custom form draft saved",
      () => saveCustomFormSubmission({
        data: {
          id: responseEditor.submission?.id,
          templateId: responseEditor.template.id,
          action,
          values: responseEditor.values,
        },
      }),
    );
    if (saved) {
      setSubmissions((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
      setResponseEditor({ submission: saved, template: saved.template, values: { ...saved.values } });
      setRejectReason("");
      setRejecting(false);
    }
  };

  const transitionResponse = async (action: "approve" | "reject" | "cancel") => {
    const submission = responseEditor?.submission;
    if (!submission) return;
    const next = await run(
      action === "approve" ? "Custom form approved" : action === "reject" ? "Custom form rejected" : "Custom form cancelled",
      () => transitionCustomFormSubmission({
        data: {
          id: submission.id,
          action,
          reason: action === "reject" ? rejectReason : undefined,
          approvedByName: workspace?.userName,
        },
      }),
    );
    if (next) {
      setSubmissions((current) => [next, ...current.filter((item) => item.id !== next.id)]);
      setResponseEditor({ submission: next, template: next.template, values: { ...next.values } });
      setRejectReason("");
      setRejecting(false);
    }
  };

  const updateField = (fieldId: string, patch: Partial<CustomFormField>) => {
    setTemplateDraft((current) => current ? ({
      ...current,
      fields: current.fields.map((field) => field.id === fieldId ? { ...field, ...patch } : field),
    }) : current);
  };

  const updateResponseValue = (field: CustomFormField, raw: string | boolean) => {
    setResponseEditor((current) => current ? ({
      ...current,
      values: { ...current.values, [field.id]: raw },
    }) : current);
  };

  if (loading) {
    return <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-muted"><Spinner className="size-4" /><span>Loading custom forms…</span></div>;
  }
  if (!workspace) {
    return <div role="alert" className="rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger">{error || "Workspace access is unavailable."}</div>;
  }

  const responseIsReadOnly = Boolean(
    responseEditor?.submission
      && !["draft", "rejected"].includes(responseEditor.submission.status),
  );

  return (
    <main className="grid gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-black tracking-tight sm:text-3xl">Custom Forms</h1>
          <p className="mt-1 text-sm text-muted">Create reusable forms for the way your company works, then track submissions and approvals.</p>
        </div>
        {!templateDraft && !responseEditor && canManageWorkspace && (
          <Button variant="gold" onClick={() => setTemplateDraft(newTemplate())}>
            <Plus className="size-4" />
            Build a form
          </Button>
        )}
      </header>

      {error && <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{error}</p>}

      {templateDraft ? (
        <Panel
          title={templateDraft.id ? "Edit form template" : "Build a form template"}
          action={<Button variant="ghost" onClick={() => setTemplateDraft(null)}><ArrowLeft className="size-4" />Back to forms</Button>}
        >
          <div className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Form name">
                <TextInput value={templateDraft.name} maxLength={80} onChange={(event) => setTemplateDraft((current) => current ? { ...current, name: event.target.value } : current)} placeholder="e.g. Equipment request" />
              </Field>
              <Field label="Category">
                <TextInput value={templateDraft.category} maxLength={48} onChange={(event) => setTemplateDraft((current) => current ? { ...current, category: event.target.value } : current)} placeholder="e.g. Operations" />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Description" hint="Briefly explain when staff should use this form.">
                  <TextArea value={templateDraft.description} maxLength={240} onChange={(event) => setTemplateDraft((current) => current ? { ...current, description: event.target.value } : current)} />
                </Field>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold">Fields</h2>
                <p className="text-xs text-muted">Choose a field type, label, and whether staff must complete it.</p>
              </div>
              <Button variant="ghost" onClick={() => setTemplateDraft((current) => current ? { ...current, fields: [...current.fields, newField()] } : current)}>
                <Plus className="size-4" />Add field
              </Button>
            </div>

            {templateDraft.fields.map((field, index) => (
              <section key={field.id} className="grid gap-3 rounded-2xl border border-line bg-background/40 p-3 sm:p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">Field {index + 1}</h3>
                  <div className="flex items-center gap-1">
                    <Button type="button" variant="ghost" className="min-h-10 px-3" aria-label={`Move field ${index + 1} up`} disabled={index === 0} onClick={() => setTemplateDraft((current) => {
                      if (!current) return current;
                      const fields = [...current.fields];
                      [fields[index - 1], fields[index]] = [fields[index]!, fields[index - 1]!];
                      return { ...current, fields };
                    })}><ArrowUp className="size-4" /></Button>
                    <Button type="button" variant="ghost" className="min-h-10 px-3" aria-label={`Move field ${index + 1} down`} disabled={index === templateDraft.fields.length - 1} onClick={() => setTemplateDraft((current) => {
                      if (!current) return current;
                      const fields = [...current.fields];
                      [fields[index + 1], fields[index]] = [fields[index]!, fields[index + 1]!];
                      return { ...current, fields };
                    })}><ArrowDown className="size-4" /></Button>
                    <Button type="button" variant="danger" className="min-h-10 px-3" aria-label={`Remove field ${index + 1}`} disabled={templateDraft.fields.length === 1} onClick={() => setTemplateDraft((current) => current ? { ...current, fields: current.fields.filter((item) => item.id !== field.id) } : current)}><Trash2 className="size-4" /></Button>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Field label">
                    <TextInput value={field.label} maxLength={80} onChange={(event) => updateField(field.id, { label: event.target.value })} />
                  </Field>
                  <Field label="Field type">
                    <Select value={field.type} onChange={(event) => {
                      const type = event.target.value as CustomFormFieldType;
                      updateField(field.id, { type, options: type === "select" ? ["Option 1", "Option 2"] : [] });
                    }}>
                      {CUSTOM_FORM_FIELD_TYPES.map((type) => <option key={type} value={type}>{type === "text" ? "Short text" : type === "textarea" ? "Long text" : type === "checkbox" ? "Checkbox" : type === "select" ? "Choose from a list" : type === "date" ? "Date" : "Number"}</option>)}
                    </Select>
                  </Field>
                  <Field label="Help text (optional)">
                    <TextInput value={field.helpText} maxLength={240} onChange={(event) => updateField(field.id, { helpText: event.target.value })} />
                  </Field>
                  <label className="flex min-h-12 items-center gap-2 rounded-xl border border-line px-3 text-sm text-muted">
                    <input type="checkbox" checked={field.required} onChange={(event) => updateField(field.id, { required: event.target.checked })} className="accent-gold-deep" />
                    Required field
                  </label>
                  {field.type === "select" && (
                    <div className="sm:col-span-2">
                      <Field label="Choices" hint="Enter one choice per line; provide at least two unique choices.">
                        <TextArea value={field.options.join("\n")} onChange={(event) => updateField(field.id, { options: event.target.value.split("\n") })} />
                      </Field>
                    </div>
                  )}
                </div>
              </section>
            ))}

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setTemplateDraft(null)}>Cancel</Button>
              <Button variant="gold" onClick={() => void saveTemplate()}><Save className="size-4" />Save template</Button>
            </div>
          </div>
        </Panel>
      ) : responseEditor ? (
        <div className="grid gap-4">
          <header className="no-print flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold">{responseEditor.template.name}</h2>
              <p className="text-sm text-muted">{responseEditor.template.category}{responseEditor.submission ? ` · ${responseEditor.submission.number}` : " · Draft"}</p>
            </div>
            <div className="flex items-center gap-2">
              {responseEditor.submission && <Pill tone={statusTone(responseEditor.submission.status)}>{responseEditor.submission.status}</Pill>}
              <Button variant="ghost" onClick={() => setResponseEditor(null)}><ArrowLeft className="size-4" />Back to forms</Button>
              <Button type="button" variant="ghost" onClick={() => window.print()}><Printer className="size-4" />Print</Button>
            </div>
          </header>

          {!responseIsReadOnly && (
            <div className="no-print">
              <Panel title="Fill in response">
                <div className="grid gap-3 sm:grid-cols-2">
                  {responseEditor.template.fields.map((field) => {
                    const value = responseEditor.values[field.id] ?? (field.type === "checkbox" ? false : "");
                    return (
                      <div key={field.id}>
                        {field.type === "checkbox" ? (
                          <label className="flex min-h-12 items-center gap-2 rounded-xl border border-line px-3 text-sm">
                            <input type="checkbox" checked={value === true} onChange={(event) => updateResponseValue(field, event.target.checked)} className="accent-gold-deep" />
                            {field.label}{field.required ? " *" : ""}
                          </label>
                        ) : field.type === "textarea" ? (
                          <Field label={`${field.label}${field.required ? " *" : ""}`} hint={field.helpText}>
                            <TextArea value={String(value)} required={field.required} onChange={(event) => updateResponseValue(field, event.target.value)} />
                          </Field>
                        ) : field.type === "select" ? (
                          <Field label={`${field.label}${field.required ? " *" : ""}`} hint={field.helpText}>
                            <Select value={String(value)} required={field.required} onChange={(event) => updateResponseValue(field, event.target.value)}>
                              <option value="">Choose…</option>
                              {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
                            </Select>
                          </Field>
                        ) : (
                          <Field label={`${field.label}${field.required ? " *" : ""}`} hint={field.helpText}>
                            <TextInput
                              type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
                              value={String(value)}
                              required={field.required}
                              onChange={(event) => updateResponseValue(field, event.target.value)}
                            />
                          </Field>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Panel>
            </div>
          )}

          <article className="document-sheet mx-auto w-full max-w-3xl rounded-2xl border border-line bg-card p-5 shadow-sm sm:p-8">
            <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-line/80 pb-4">
              <div>
                <p className="font-display text-lg font-black">{workspace.company.tradingName || workspace.company.legalName}</p>
                <p className="text-xs text-muted">{workspace.company.email} · {workspace.company.phones}</p>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Custom form</p>
                <h2 className="mt-1 font-display text-xl font-black">{responseEditor.submission?.number ?? "DRAFT"}</h2>
                {responseEditor.submission && <p className="mt-1 text-xs font-bold uppercase tracking-wider text-muted">{responseEditor.submission.status}</p>}
              </div>
            </header>
            <div className="mt-5">
              <h3 className="font-display text-xl font-bold">{responseEditor.template.name}</h3>
              {responseEditor.template.description && <p className="mt-1 text-sm text-muted">{responseEditor.template.description}</p>}
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {responseEditor.template.fields.map((field) => {
                  const value = responseEditor.values[field.id] ?? (field.type === "checkbox" ? false : "");
                  return (
                    <div key={field.id} className="rounded-xl border-b border-line/60 px-1 py-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{field.label}</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm font-medium">{displayValue(field, value)}</p>
                    </div>
                  );
                })}
              </div>
            </div>
            {responseEditor.submission && (
              <div className="mt-5 grid gap-2 border-t border-line pt-4 text-xs text-muted sm:grid-cols-2">
                <p>Created: {displayDate(responseEditor.submission.createdAt)}</p>
                {responseEditor.submission.submittedBy && <p>Submitted by: {responseEditor.submission.submittedBy}</p>}
                {responseEditor.submission.approvedByName && <p>Approved by: {responseEditor.submission.approvedByName}</p>}
                {responseEditor.submission.rejectedReason && <p>Rejection reason: {responseEditor.submission.rejectedReason}</p>}
                {responseEditor.submission.cancelledReason && <p>Cancellation reason: {responseEditor.submission.cancelledReason}</p>}
              </div>
            )}
          </article>
          {responseEditor.submission?.status === "submitted" && canManageForms && (
            <div className="no-print mt-4 flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={() => void transitionResponse("cancel")}><Undo2 className="size-4" />Cancel form</Button>
              <Button variant="danger" onClick={() => setRejecting(true)}><Archive className="size-4" />Reject</Button>
              <Button variant="gold" onClick={() => void transitionResponse("approve")}><ShieldCheck className="size-4" />Approve</Button>
            </div>
          )}
          {rejecting && responseEditor.submission?.status === "submitted" && (
            <div className="no-print mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
              <Field label="Reason for rejection">
                <TextArea value={rejectReason} onChange={(event) => setRejectReason(event.target.value)} maxLength={1000} />
              </Field>
              <div className="flex items-end gap-2">
                <Button variant="ghost" onClick={() => { setRejecting(false); setRejectReason(""); }}>Keep form</Button>
                <Button variant="danger" disabled={!rejectReason.trim()} onClick={() => void transitionResponse("reject")}>Confirm rejection</Button>
              </div>
            </div>
          )}
          {!responseIsReadOnly && canManageForms && (
            <div className="no-print mt-4 flex flex-wrap justify-end gap-2">
              {responseEditor.submission && <Button variant="ghost" onClick={() => void transitionResponse("cancel")}><Undo2 className="size-4" />Cancel form</Button>}
              <Button variant="ghost" onClick={() => void saveResponse("save")}><Save className="size-4" />Save draft</Button>
              <Button variant="gold" onClick={() => void saveResponse("submit")}><Send className="size-4" />Submit form</Button>
            </div>
          )}
        </div>
      ) : (
        <>
          {(canViewForms || canManageWorkspace) && (
            <Panel title={canManageWorkspace ? "Form templates" : "Available forms"}>
              {groupedTemplates.length === 0 ? (
                <Empty text="No custom forms yet. Build a reusable template for the information your team needs to collect." />
              ) : (
                <div className="grid gap-4">
                  {groupedTemplates.map(([category, items]) => (
                    <section key={category}>
                      <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">{category}</h3>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {items.map((template) => (
                          <article key={template.id} className="rounded-xl border border-line bg-background/40 p-3.5">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="font-semibold">{template.name}</h4>
                                <p className="mt-0.5 text-xs text-muted">{template.description || `${template.fields.length} fields`}</p>
                              </div>
                              {!template.active && <Pill>Archived</Pill>}
                            </div>
                            <p className="mt-2 text-xs text-muted">{template.fields.length} fields · {template.fields.filter((field) => field.required).length} required</p>
                            <div className="mt-3 flex flex-wrap justify-end gap-2">
                              {template.active && canManageForms && canViewForms && <Button variant="gold" className="min-h-10 px-3" onClick={() => openNewResponse(template)}><FileText className="size-4" />Use form</Button>}
                              {canManageWorkspace && <Button variant="ghost" className="min-h-10 px-3" onClick={() => setTemplateDraft(cloneTemplate(template))}><FileText className="size-4" />Edit</Button>}
                              {canManageWorkspace && <Button variant="ghost" className="min-h-10 px-3" onClick={() => void changeTemplateAvailability(template)}>
                                {template.active ? <Archive className="size-4" /> : <Undo2 className="size-4" />}
                                {template.active ? "Archive" : "Restore"}
                              </Button>}
                            </div>
                          </article>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </Panel>
          )}

          {canViewForms && <Panel title="Submissions">
            {submissions.length === 0 ? (
              <Empty text="No custom form submissions yet. Active templates will appear above when available." />
            ) : (
              <div className="grid gap-2">
                {submissions.map((submission) => (
                  <article key={submission.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-background/40 p-3.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{submission.template.name}</h3>
                        <Pill tone={statusTone(submission.status)}>{submission.status}</Pill>
                      </div>
                      <p className="mt-0.5 text-xs text-muted">{submission.number} · {displayDate(submission.createdAt)}{submission.submittedBy ? ` · Submitted by ${submission.submittedBy}` : ""}</p>
                    </div>
                    <Button variant="ghost" className="min-h-10 px-3" onClick={() => openSubmission(submission)}>Open</Button>
                  </article>
                ))}
              </div>
            )}
          </Panel>}
        </>
      )}
    </main>
  );
}
