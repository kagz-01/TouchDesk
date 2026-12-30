import { useEffect, useRef, useState } from "react";
import { Archive, ArrowDown, ArrowUp, Eye, History, Plus, Save, Send, Trash2, Undo2 } from "lucide-react";
import {
  listCustomFormTemplateVersions,
  listManagedCustomFormTemplates,
  saveCustomFormTemplate,
  setCustomFormTemplateActive,
  setCustomFormTemplatePublished,
} from "@/lib/touchline/api";
import {
  CUSTOM_FORM_FIELD_TYPES,
  draftFromCustomFormVersion,
  normalizeCustomFormTemplate,
} from "@/lib/touchline/custom-form-engine";
import type {
  CustomFormField,
  CustomFormFieldType,
  CustomFormSection,
  CustomFormTemplate,
  CustomFormTemplateInput,
  CustomFormTemplateVersion,
} from "@/lib/touchline/custom-form-engine";
import type { CustomRole } from "@/lib/touchline/types";
import type { WorkspaceConfig } from "@/lib/touchline/workspace-config";
import { Button, Empty, Field, Panel, Pill, Select, Spinner, TextArea, TextInput, run } from "./ui";
import { WorkspacePreview } from "./workspace-preview";

function newField(sectionId: string): CustomFormField {
  return {
    id: `field-${crypto.randomUUID().replaceAll("-", "").slice(0, 32)}`,
    sectionId,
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
    published: false,
    sections: [{ id: "section-general", label: "General" }],
    fields: [newField("section-general")],
  };
}

function cloneTemplate(template: CustomFormTemplate): CustomFormTemplateInput {
  return {
    ...template,
    sections: template.sections.map((section) => ({ ...section })),
    fields: template.fields.map((field) => ({ ...field, options: [...field.options] })),
  };
}

export function CustomFormAdmin({
  config,
  companyName,
  customRoles,
  hasPublishedCustomForms,
}: {
  config: WorkspaceConfig;
  companyName: string;
  customRoles: CustomRole[];
  hasPublishedCustomForms: boolean;
}) {
  const [templates, setTemplates] = useState<CustomFormTemplate[]>([]);
  const [draft, setDraft] = useState<CustomFormTemplateInput | null>(null);
  const [versionHistoryTemplateId, setVersionHistoryTemplateId] = useState<string | null>(null);
  const [versionHistory, setVersionHistory] = useState<CustomFormTemplateVersion[]>([]);
  const [versionHistoryLoading, setVersionHistoryLoading] = useState(false);
  const [versionHistoryError, setVersionHistoryError] = useState("");
  const versionHistoryRequest = useRef(0);
  const [versionRestoreNotice, setVersionRestoreNotice] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewViewed, setPreviewViewed] = useState(false);
  const [previewedConfig, setPreviewedConfig] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const previewIsCurrent = previewViewed && previewedConfig === JSON.stringify(config);

  useEffect(() => {
    let active = true;
    listManagedCustomFormTemplates()
      .then((next) => {
        if (active) {
          setTemplates(next);
          setError("");
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load form templates.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateDraft = (update: (current: CustomFormTemplateInput) => CustomFormTemplateInput) => {
    setDraft((current) => current ? update(current) : current);
    setPreviewOpen(false);
    setPreviewViewed(false);
    setPreviewedConfig("");
  };

  const updateField = (fieldId: string, patch: Partial<CustomFormField>) => {
    updateDraft((current) => ({
      ...current,
      fields: current.fields.map((field) => field.id === fieldId ? { ...field, ...patch } : field),
    }));
  };

  const addSection = () => {
    updateDraft((current) => current.sections.length >= 12 ? current : ({
      ...current,
      sections: [...current.sections, {
        id: `section-${crypto.randomUUID().replaceAll("-", "").slice(0, 20)}`,
        label: "New section",
      }],
    }));
  };

  const updateSection = (sectionId: string, patch: Partial<CustomFormSection>) => {
    updateDraft((current) => ({
      ...current,
      sections: current.sections.map((section) => section.id === sectionId ? { ...section, ...patch } : section),
    }));
  };

  const removeSection = (sectionId: string) => {
    updateDraft((current) => {
      if (current.sections.length <= 1) return current;
      const sections = current.sections.filter((section) => section.id !== sectionId);
      const destinationId = sections[0]!.id;
      return {
        ...current,
        sections,
        fields: current.fields.map((field) => field.sectionId === sectionId
          ? { ...field, sectionId: destinationId }
          : field),
      };
    });
  };

  const openDraft = (template?: CustomFormTemplate) => {
    setDraft(template ? cloneTemplate(template) : newTemplate());
    setVersionRestoreNotice("");
    setPreviewOpen(false);
    setPreviewViewed(false);
    setPreviewedConfig("");
  };

  const saveDraft = async (publish: boolean) => {
    if (!draft || !previewIsCurrent) return;
    setSaving(true);
    try {
      const saved = await run(
        publish ? "Form published" : draft.published ? "Form saved as draft" : "Form draft saved",
        () => saveCustomFormTemplate({
          data: normalizeCustomFormTemplate({ ...draft, active: true, published: publish }),
        }),
      );
      if (saved) {
        setTemplates(saved);
        setDraft(null);
        setVersionRestoreNotice("");
        setPreviewOpen(false);
        setPreviewViewed(false);
        setPreviewedConfig("");
        window.dispatchEvent(new Event("touchdesk:workspace-config-updated"));
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (template: CustomFormTemplate) => {
    const next = await run(
      template.active ? "Form template archived" : "Form template restored",
      () => setCustomFormTemplateActive({ data: { id: template.id, active: !template.active } }),
    );
    if (next) {
      setTemplates(next);
      window.dispatchEvent(new Event("touchdesk:workspace-config-updated"));
    }
  };

  const toggleVersionHistory = async (template: CustomFormTemplate) => {
    if (versionHistoryTemplateId === template.id) {
      versionHistoryRequest.current += 1;
      setVersionHistoryTemplateId(null);
      setVersionHistory([]);
      setVersionHistoryError("");
      setVersionHistoryLoading(false);
      return;
    }
    const requestId = versionHistoryRequest.current + 1;
    versionHistoryRequest.current = requestId;
    setVersionHistoryTemplateId(template.id);
    setVersionHistory([]);
    setVersionHistoryError("");
    setVersionHistoryLoading(true);
    try {
      const versions = await listCustomFormTemplateVersions({ data: template.id });
      if (versionHistoryRequest.current === requestId) setVersionHistory(versions);
    } catch (loadError) {
      if (versionHistoryRequest.current === requestId) {
        setVersionHistoryError(loadError instanceof Error ? loadError.message : "Could not load form version history.");
      }
    } finally {
      if (versionHistoryRequest.current === requestId) setVersionHistoryLoading(false);
    }
  };

  const loadVersionInEditor = (template: CustomFormTemplate, version: CustomFormTemplateVersion) => {
    setDraft(draftFromCustomFormVersion(template, version));
    setVersionRestoreNotice(
      `Version ${version.version} is loaded for review. Preview it; any content change you save will be recorded as a new version.`,
    );
    setVersionHistoryTemplateId(null);
    setVersionHistory([]);
    setPreviewOpen(false);
    setPreviewViewed(false);
    setPreviewedConfig("");
  };

  if (loading) {
    return <Panel title="Forms for your team"><div className="flex items-center gap-2 text-sm text-muted"><Spinner className="size-4" />Loading form templates…</div></Panel>;
  }

  return (
    <Panel
      title="Forms for your team"
      action={!draft && (
        <Button type="button" variant="gold" onClick={() => openDraft()}>
          <Plus className="size-4" />Create form
        </Button>
      )}
    >
      <div className="grid gap-4">
        <p className="text-sm text-muted">
          Build company-specific forms here. Preview them in the workspace before saving or publishing; only published forms appear to staff.
        </p>
        {error && <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{error}</p>}

        {draft ? (
          <div className="grid gap-4">
            {versionRestoreNotice && (
              <p role="status" className="rounded-xl border border-line bg-background/60 p-3 text-sm text-muted">
                {versionRestoreNotice}
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Form name">
                <TextInput value={draft.name} maxLength={80} onChange={(event) => updateDraft((current) => ({ ...current, name: event.target.value }))} placeholder="e.g. Equipment request" />
              </Field>
              <Field label="Category">
                <TextInput value={draft.category} maxLength={48} onChange={(event) => updateDraft((current) => ({ ...current, category: event.target.value }))} placeholder="e.g. Operations" />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Description" hint="Briefly explain when staff should use this form.">
                  <TextArea value={draft.description} maxLength={240} onChange={(event) => updateDraft((current) => ({ ...current, description: event.target.value }))} />
                </Field>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold">Form sections</h3>
                <p className="text-xs text-muted">Group related questions so longer forms are easier to complete.</p>
              </div>
              <Button type="button" variant="ghost" disabled={draft.sections.length >= 12} onClick={addSection}>
                <Plus className="size-4" />Add section
              </Button>
            </div>
            <div className="grid gap-2">
              {draft.sections.map((section, index) => (
                <div key={section.id} className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-background/40 p-3">
                  <div className="min-w-48 flex-1">
                    <Field label={`Section ${index + 1}`}>
                      <TextInput
                        value={section.label}
                        maxLength={48}
                        onChange={(event) => updateSection(section.id, { label: event.target.value })}
                      />
                    </Field>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-10 px-3"
                    aria-label={`Move section ${index + 1} up`}
                    disabled={index === 0}
                    onClick={() => updateDraft((current) => {
                      const sections = [...current.sections];
                      [sections[index - 1], sections[index]] = [sections[index]!, sections[index - 1]!];
                      return { ...current, sections };
                    })}
                  ><ArrowUp className="size-4" /></Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-10 px-3"
                    aria-label={`Move section ${index + 1} down`}
                    disabled={index === draft.sections.length - 1}
                    onClick={() => updateDraft((current) => {
                      const sections = [...current.sections];
                      [sections[index + 1], sections[index]] = [sections[index]!, sections[index + 1]!];
                      return { ...current, sections };
                    })}
                  ><ArrowDown className="size-4" /></Button>
                  <Button
                    type="button"
                    variant="danger"
                    className="min-h-10 px-3"
                    aria-label={`Delete section ${index + 1}`}
                    disabled={draft.sections.length === 1}
                    onClick={() => removeSection(section.id)}
                  ><Trash2 className="size-4" /></Button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold">Form fields</h3>
                <p className="text-xs text-muted">Choose each field’s section, type, label, and whether it is required.</p>
              </div>
              <Button type="button" variant="ghost" onClick={() => updateDraft((current) => ({
                ...current,
                fields: [...current.fields, newField(current.sections[0]!.id)],
              }))}>
                <Plus className="size-4" />Add field
              </Button>
            </div>

            {draft.fields.map((field, index) => (
              <section key={field.id} className="grid gap-3 rounded-2xl border border-line bg-background/40 p-3 sm:p-4">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold">Field {index + 1}</h4>
                  <div className="flex items-center gap-1">
                    <Button type="button" variant="ghost" className="min-h-10 px-3" aria-label={`Move field ${index + 1} up`} disabled={index === 0} onClick={() => updateDraft((current) => {
                      const fields = [...current.fields];
                      [fields[index - 1], fields[index]] = [fields[index]!, fields[index - 1]!];
                      return { ...current, fields };
                    })}><ArrowUp className="size-4" /></Button>
                    <Button type="button" variant="ghost" className="min-h-10 px-3" aria-label={`Move field ${index + 1} down`} disabled={index === draft.fields.length - 1} onClick={() => updateDraft((current) => {
                      const fields = [...current.fields];
                      [fields[index + 1], fields[index]] = [fields[index]!, fields[index + 1]!];
                      return { ...current, fields };
                    })}><ArrowDown className="size-4" /></Button>
                    <Button type="button" variant="danger" className="min-h-10 px-3" aria-label={`Remove field ${index + 1}`} disabled={draft.fields.length === 1} onClick={() => updateDraft((current) => ({
                      ...current,
                      fields: current.fields.filter((item) => item.id !== field.id),
                    }))}><Trash2 className="size-4" /></Button>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Field label">
                    <TextInput value={field.label} maxLength={80} onChange={(event) => updateField(field.id, { label: event.target.value })} />
                  </Field>
                  <Field label="Section">
                    <Select value={field.sectionId} onChange={(event) => updateField(field.id, { sectionId: event.target.value })}>
                      {draft.sections.map((section) => <option key={section.id} value={section.id}>{section.label}</option>)}
                    </Select>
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

            <div className="flex flex-wrap justify-between gap-2">
              <Button type="button" variant="ghost" onClick={() => { setDraft(null); setVersionRestoreNotice(""); setPreviewOpen(false); }}>
                Cancel
              </Button>
              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => {
                  setPreviewOpen(true);
                  setPreviewViewed(true);
                  setPreviewedConfig(JSON.stringify(config));
                }}>
                  <Eye className="size-4" />Preview workspace
                </Button>
                <Button type="button" variant="ghost" disabled={saving || !previewIsCurrent} onClick={() => void saveDraft(false)}>
                  <Save className="size-4" />Save as draft
                </Button>
                <Button type="button" variant="gold" disabled={saving || !previewIsCurrent} onClick={() => void saveDraft(true)}>
                  <Send className="size-4" />{saving ? "Saving…" : "Save & publish"}
                </Button>
              </div>
            </div>
            {!previewIsCurrent && <p className="text-right text-xs text-muted">Preview the current workspace and form before saving or publishing.</p>}
            {previewOpen && draft && (
              <WorkspacePreview
                config={config}
                companyName={companyName}
                customRoles={customRoles}
                template={draft}
                hasPublishedCustomForms={hasPublishedCustomForms}
                onClose={() => setPreviewOpen(false)}
              />
            )}
          </div>
        ) : templates.length === 0 ? (
          <Empty text="No forms have been created yet. Create a form, preview it, then publish it when it is ready for staff." />
        ) : (
          <div className="grid gap-2">
            {templates.map((template) => (
              <article key={template.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-background/40 p-3.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{template.name}</h3>
                    <Pill tone={!template.active ? "muted" : template.published ? "ok" : "gold"}>
                      {!template.active ? "Archived" : template.published ? "Published" : "Draft"}
                    </Pill>
                  </div>
                  <p className="mt-1 text-xs text-muted">{template.category} · {template.fields.length} fields · {template.description || "No description"}</p>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  {template.active && <Button type="button" variant="ghost" className="min-h-10 px-3" onClick={() => openDraft(template)}><Eye className="size-4" />Edit & preview</Button>}
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-10 px-3"
                    aria-expanded={versionHistoryTemplateId === template.id}
                    onClick={() => void toggleVersionHistory(template)}
                  ><History className="size-4" />Version history</Button>
                  <Button type="button" variant="ghost" className="min-h-10 px-3" onClick={() => void toggleActive(template)}>
                    {template.active ? <Archive className="size-4" /> : <Undo2 className="size-4" />}
                    {template.active ? "Archive" : "Restore"}
                  </Button>
                  {template.active && template.published && (
                    <Button type="button" variant="ghost" className="min-h-10 px-3" onClick={async () => {
                      const next = await run("Form unpublished", () =>
                        setCustomFormTemplatePublished({ data: { id: template.id, published: false } }),
                      );
                      if (next) {
                        setTemplates(next);
                        window.dispatchEvent(new Event("touchdesk:workspace-config-updated"));
                      }
                    }}>Unpublish</Button>
                  )}
                </div>
                {versionHistoryTemplateId === template.id && (
                  <div className="grid w-full gap-3 rounded-xl border border-line bg-background/60 p-3 sm:p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="font-semibold">Saved versions</h4>
                      <p className="text-xs text-muted">Every content-changing save is retained.</p>
                    </div>
                    {versionHistoryLoading ? (
                      <div className="flex items-center gap-2 text-sm text-muted"><Spinner className="size-4" />Loading versions…</div>
                    ) : versionHistoryError ? (
                      <p role="alert" className="text-sm text-danger">{versionHistoryError}</p>
                    ) : versionHistory.length === 0 ? (
                      <p className="text-sm text-muted">No saved versions are available.</p>
                    ) : (
                      <ol className="grid gap-2">
                        {versionHistory.map((version) => (
                          <li key={version.version} className="rounded-lg border border-line bg-card p-3">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                              <p className="text-sm font-semibold">Version {version.version}</p>
                              <p className="text-xs text-muted">
                                {new Date(version.changedAt).toLocaleString()} · {version.changedByName}
                              </p>
                            </div>
                            <p className="mt-1 text-xs text-muted">
                              {version.template.name} · {version.template.sections.length} sections · {version.template.fields.length} fields
                            </p>
                            <details className="mt-2 text-sm">
                              <summary className="cursor-pointer font-medium text-action">View saved structure</summary>
                              <div className="mt-2 grid gap-2">
                                {version.template.sections.map((section) => (
                                  <section key={section.id} className="rounded-lg border border-line/70 p-2.5">
                                    <h5 className="text-xs font-bold">{section.label}</h5>
                                    <ul className="mt-1 grid gap-1">
                                      {version.template.fields
                                        .filter((field) => field.sectionId === section.id)
                                        .map((field) => (
                                          <li key={field.id} className="text-xs text-muted">
                                            {field.label} · {field.type}{field.required ? " · required" : ""}
                                          </li>
                                        ))}
                                    </ul>
                                  </section>
                                ))}
                              </div>
                            </details>
                            <Button
                              type="button"
                              variant="ghost"
                              className="mt-2 min-h-9 px-2.5"
                              disabled={!template.active}
                              onClick={() => loadVersionInEditor(template, version)}
                            ><Undo2 className="size-4" />Use this version</Button>
                            {!template.active && <p className="mt-1 text-xs text-muted">Restore this template before loading a version into the editor.</p>}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </Panel>
  );
}
