import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, RotateCcw, Trash2 } from "lucide-react";
import { saveWorkspaceConfig } from "@/lib/touchline/api";
import {
  DASHBOARD_CARDS,
  DASHBOARD_METRICS,
  DEFAULT_WORKSPACE_SECTIONS,
  WORKSPACE_ICONS,
  WORKSPACE_MODULES,
  defaultWorkspaceConfig,
  normalizeWorkspaceConfig,
} from "@/lib/touchline/workspace-config";
import type {
  CustomDashboardCard,
  DashboardCardId,
  DashboardMetricId,
  WorkspaceConfig,
  WorkspaceModuleId,
} from "@/lib/touchline/workspace-config";
import type { CustomRole } from "@/lib/touchline/types";
import { Button, Field, Panel, Select, TextInput, run } from "./ui";
import { CustomFormAdmin } from "./custom-form-admin";
import { WorkspacePreview } from "./workspace-preview";

function copyConfig(config: WorkspaceConfig): WorkspaceConfig {
  return {
    version: 5,
    sections: config.sections.map((section) => ({
      ...section,
      moduleIds: [...section.moduleIds],
      subsections: section.subsections.map((subsection) => ({
        ...subsection,
        moduleIds: [...subsection.moduleIds],
      })),
    })),
    hiddenModuleIds: [...config.hiddenModuleIds],
    moduleLabels: { ...config.moduleLabels },
    dashboardCardIds: [...config.dashboardCardIds],
    dashboardCardOrder: [...config.dashboardCardOrder],
    customDashboardCards: config.customDashboardCards.map((card) => ({ ...card })),
  };
}

function isBuiltInDashboardCardId(id: string): id is DashboardCardId {
  return DASHBOARD_CARDS.some((card) => card.id === id);
}

function swap<T>(values: T[], index: number, offset: -1 | 1): T[] {
  const target = index + offset;
  if (target < 0 || target >= values.length) return values;
  const next = [...values];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

function moduleDefaultLabel(id: WorkspaceModuleId): string {
  const module = WORKSPACE_MODULES.find((item) => item.id === id);
  if (!module) throw new Error(`Workspace module "${id}" is not registered.`);
  return module.label;
}

function getWorkspaceModuleId(value: string): WorkspaceModuleId {
  const module = WORKSPACE_MODULES.find((item) => item.id === value);
  if (!module) throw new Error(`Workspace module "${value}" is not registered.`);
  return module.id;
}

function getDashboardMetricId(value: string): DashboardMetricId {
  const metric = DASHBOARD_METRICS.find((item) => item.id === value);
  if (!metric) throw new Error(`Dashboard metric "${value}" is not registered.`);
  return metric.id;
}

function getDashboardCardKind(value: string): CustomDashboardCard["kind"] {
  if (value === "shortcut" || value === "metric") return value;
  throw new Error("Choose a supported dashboard card type.");
}

export function WorkspaceBuilder({
  initialConfig,
  companyName,
  customRoles,
  hasPublishedCustomForms,
}: {
  initialConfig: WorkspaceConfig;
  companyName: string;
  customRoles: CustomRole[];
  hasPublishedCustomForms: boolean;
}) {
  const [draft, setDraft] = useState(() => copyConfig(initialConfig));
  const [savedConfig, setSavedConfig] = useState(() => copyConfig(initialConfig));
  const [newSectionName, setNewSectionName] = useState("");
  const [newCardName, setNewCardName] = useState("");
  const [newCardDescription, setNewCardDescription] = useState("");
  const [newCardKind, setNewCardKind] = useState<CustomDashboardCard["kind"]>("shortcut");
  const [newCardModuleId, setNewCardModuleId] = useState<WorkspaceModuleId>("clients");
  const [newCardMetricId, setNewCardMetricId] = useState<DashboardMetricId>("collected-mtd");
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewViewed, setPreviewViewed] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(savedConfig);

  useEffect(() => {
    setPreviewViewed(false);
    setPreviewOpen(false);
  }, [draft]);

  const updateSection = (sectionId: string, update: (label: WorkspaceConfig["sections"][number]) => WorkspaceConfig["sections"][number]) => {
    setDraft((current) => ({
      ...current,
      sections: current.sections.map((section) => section.id === sectionId ? update(section) : section),
    }));
  };

  const moveModule = (
    moduleId: WorkspaceModuleId,
    targetSectionId: string,
    targetSubsectionId?: string,
  ) => {
    setDraft((current) => {
      const source = current.sections.find((section) =>
        section.moduleIds.includes(moduleId)
        || section.subsections.some((subsection) => subsection.moduleIds.includes(moduleId)),
      );
      const target = current.sections.find((section) => section.id === targetSectionId);
      const sourceSubsection = source?.subsections.find((subsection) => subsection.moduleIds.includes(moduleId));
      const targetSubsection = target?.subsections.find((subsection) => subsection.id === targetSubsectionId);
      if (!source || !target || (targetSubsectionId && !targetSubsection)) return current;
      if (source.id === target.id && sourceSubsection?.id === targetSubsectionId) return current;
      const sections = current.sections.map((section) => ({
        ...section,
        moduleIds: section.moduleIds.filter((id) => id !== moduleId),
        subsections: section.subsections.map((subsection) => ({
          ...subsection,
          moduleIds: subsection.moduleIds.filter((id) => id !== moduleId),
        })),
      }));
      const targetSection = sections.find((section) => section.id === targetSectionId);
      if (!targetSection) throw new Error(`Workspace section "${targetSectionId}" is not registered.`);
      if (targetSubsectionId) {
        const destination = targetSection.subsections.find((subsection) => subsection.id === targetSubsectionId);
        if (!destination) throw new Error(`Workspace subsection "${targetSubsectionId}" is not registered.`);
        destination.moduleIds.push(moduleId);
      } else {
        targetSection.moduleIds.push(moduleId);
      }
      return {
        ...current,
        sections,
      };
    });
  };

  const removeSection = (sectionId: string) => {
    setDraft((current) => {
      const removed = current.sections.find((section) => section.id === sectionId);
      if (!removed) return current;
      const sections = current.sections.filter((section) => section.id !== sectionId).map((section) => ({
        ...section,
        moduleIds: [...section.moduleIds],
      }));
      const removedModuleIds = [
        ...removed.moduleIds,
        ...removed.subsections.flatMap((subsection) => subsection.moduleIds),
      ];
      for (const id of removedModuleIds) {
        const defaultSection = DEFAULT_WORKSPACE_SECTIONS.find((section) => section.moduleIds.includes(id));
        if (!defaultSection) throw new Error(`No default section is registered for "${id}".`);
        const destination = sections.find((section) => section.id === defaultSection.id);
        if (!destination) {
          sections.push({ ...defaultSection, moduleIds: [id], subsections: [] });
        } else if (!destination.moduleIds.includes(id)) {
          destination.moduleIds.push(id);
        }
      }
      return { ...current, sections };
    });
  };

  const addSubsection = (sectionId: string) => {
    setDraft((current) => ({
      ...current,
      sections: current.sections.map((section) => section.id !== sectionId || section.subsections.length >= 12
        ? section
        : {
            ...section,
            subsections: [
              ...section.subsections,
              {
                id: `sub-${crypto.randomUUID().replaceAll("-", "").slice(0, 20)}`,
                label: "New subsection",
                moduleIds: [],
              },
            ],
          }),
    }));
  };

  const removeSubsection = (sectionId: string, subsectionId: string) => {
    setDraft((current) => ({
      ...current,
      sections: current.sections.map((section) => {
        if (section.id !== sectionId) return section;
        const removed = section.subsections.find((subsection) => subsection.id === subsectionId);
        if (!removed) return section;
        return {
          ...section,
          moduleIds: [...section.moduleIds, ...removed.moduleIds],
          subsections: section.subsections.filter((subsection) => subsection.id !== subsectionId),
        };
      }),
    }));
  };

  const toggleModule = (moduleId: WorkspaceModuleId) => {
    setDraft((current) => ({
      ...current,
      hiddenModuleIds: current.hiddenModuleIds.includes(moduleId)
        ? current.hiddenModuleIds.filter((id) => id !== moduleId)
        : [...current.hiddenModuleIds, moduleId],
    }));
  };

  const setModuleLabel = (moduleId: WorkspaceModuleId, value: string) => {
    setDraft((current) => {
      const moduleLabels = { ...current.moduleLabels };
      if (value === moduleDefaultLabel(moduleId)) delete moduleLabels[moduleId];
      else moduleLabels[moduleId] = value;
      return { ...current, moduleLabels };
    });
  };

  const toggleDashboardCard = (cardId: DashboardCardId) => {
    setDraft((current) => ({
      ...current,
      dashboardCardIds: current.dashboardCardIds.includes(cardId)
        ? current.dashboardCardIds.filter((id) => id !== cardId)
        : current.dashboardCardOrder
          .filter((id): id is DashboardCardId =>
            isBuiltInDashboardCardId(id)
            && (current.dashboardCardIds.includes(id) || id === cardId),
          ),
    }));
  };

  const toggleCustomDashboardCard = (cardId: string) => {
    setDraft((current) => ({
      ...current,
      customDashboardCards: current.customDashboardCards.map((card) =>
        card.id === cardId ? { ...card, enabled: !card.enabled } : card,
      ),
    }));
  };

  const moveDashboardCard = (cardId: string, offset: -1 | 1) => {
    setDraft((current) => {
      const index = current.dashboardCardOrder.indexOf(cardId);
      if (index < 0) return current;
      const dashboardCardOrder = swap(current.dashboardCardOrder, index, offset);
      const visibleCards = new Set(current.dashboardCardIds);
      return {
        ...current,
        dashboardCardOrder,
        dashboardCardIds: dashboardCardOrder.filter(
          (id): id is DashboardCardId => isBuiltInDashboardCardId(id) && visibleCards.has(id),
        ),
      };
    });
  };

  const addCustomDashboardCard = () => {
    const label = newCardName.trim();
    if (!label || draft.customDashboardCards.length >= 12) return;
    const id = `custom-card-${crypto.randomUUID().replaceAll("-", "")}`;
    const description = newCardDescription.trim();
    let card: CustomDashboardCard;
    if (newCardKind === "shortcut") {
      const module = WORKSPACE_MODULES.find((item) => item.id === newCardModuleId);
      if (!module) throw new Error(`Workspace module "${newCardModuleId}" is not registered.`);
      card = {
        id,
        label,
        description: description || `Open ${draft.moduleLabels[module.id] ?? module.label}`,
        kind: "shortcut",
        moduleId: module.id,
        enabled: true,
      };
    } else {
      const metric = DASHBOARD_METRICS.find((item) => item.id === newCardMetricId);
      if (!metric) throw new Error(`Dashboard metric "${newCardMetricId}" is not registered.`);
      card = {
        id,
        label,
        description: description || metric.label,
        kind: "metric",
        metricId: metric.id,
        enabled: true,
      };
    }
    setDraft((current) => ({
      ...current,
      customDashboardCards: [...current.customDashboardCards, card],
      dashboardCardOrder: [...current.dashboardCardOrder, card.id],
    }));
    setNewCardName("");
    setNewCardDescription("");
  };

  const updateCustomDashboardCard = (
    cardId: string,
    update: (card: CustomDashboardCard) => CustomDashboardCard,
  ) => {
    setDraft((current) => ({
      ...current,
      customDashboardCards: current.customDashboardCards.map((card) =>
        card.id === cardId ? update(card) : card,
      ),
    }));
  };

  const removeCustomDashboardCard = (cardId: string) => {
    setDraft((current) => ({
      ...current,
      customDashboardCards: current.customDashboardCards.filter((card) => card.id !== cardId),
      dashboardCardOrder: current.dashboardCardOrder.filter((id) => id !== cardId),
    }));
  };

  const addSection = () => {
    const label = newSectionName.trim();
    if (!label) return;
    setDraft((current) => ({
      ...current,
      sections: [
        ...current.sections,
        {
          id: `custom-${crypto.randomUUID().replaceAll("-", "").slice(0, 20)}`,
          label,
          icon: "FileText",
          hidden: false,
          moduleIds: [],
          subsections: [],
        },
      ],
    }));
    setNewSectionName("");
  };

  const save = async () => {
    setSaving(true);
    try {
      const saved = await run("Workspace layout saved", () =>
        saveWorkspaceConfig({ data: normalizeWorkspaceConfig(draft) }),
      );
      if (!saved) return;
      setDraft(copyConfig(saved.workspaceConfig));
      setSavedConfig(copyConfig(saved.workspaceConfig));
      window.dispatchEvent(new Event("touchdesk:workspace-config-updated"));
    } finally {
      setSaving(false);
    }
  };

  const dashboardCards = draft.dashboardCardOrder.map((id) => {
    const builtIn = DASHBOARD_CARDS.find((card) => card.id === id);
    if (builtIn) {
      return {
        ...builtIn,
        editorKind: "built-in" as const,
        enabled: draft.dashboardCardIds.includes(builtIn.id),
      };
    }
    const custom = draft.customDashboardCards.find((card) => card.id === id);
    if (!custom) throw new Error(`Dashboard card "${id}" is not registered.`);
    return {
      ...custom,
      editorKind: "custom" as const,
    };
  });

  const updateModuleSelect = (cardId: string, value: string) => {
    const moduleId = getWorkspaceModuleId(value);
    updateCustomDashboardCard(cardId, (current) =>
      current.kind === "shortcut" ? { ...current, moduleId } : current,
    );
  };

  const updateMetricSelect = (cardId: string, value: string) => {
    const metricId = getDashboardMetricId(value);
    updateCustomDashboardCard(cardId, (current) =>
      current.kind === "metric" ? { ...current, metricId } : current,
    );
  };

  const renderModuleRow = (
    moduleId: WorkspaceModuleId,
    sectionId: string,
    subsectionId: string | undefined,
    moduleIds: WorkspaceModuleId[],
    moduleIndex: number,
  ) => {
    const module = WORKSPACE_MODULES.find((item) => item.id === moduleId);
    if (!module) throw new Error(`Workspace module "${moduleId}" is not registered.`);
    const section = draft.sections.find((item) => item.id === sectionId);
    if (!section) throw new Error(`Workspace section "${sectionId}" is not registered.`);
    const hidden = draft.hiddenModuleIds.includes(moduleId);
    return (
      <div key={moduleId} className="grid gap-2 rounded-xl border border-line bg-background/40 p-3 sm:grid-cols-[minmax(0,1fr)_10rem_10rem_auto] sm:items-end">
        <Field label="Module name">
          <TextInput
            value={draft.moduleLabels[moduleId] ?? module.label}
            maxLength={64}
            onChange={(event) => setModuleLabel(moduleId, event.target.value)}
          />
        </Field>
        <Field label="Section">
          <Select
            value={sectionId}
            onChange={(event) => moveModule(moduleId, event.target.value)}
            disabled={moduleId === "settings"}
          >
            {draft.sections
              .filter((candidate) => moduleId !== "settings" || !candidate.hidden)
              .map((candidate) => (
                <option key={candidate.id} value={candidate.id}>{candidate.label}</option>
              ))}
          </Select>
        </Field>
        <Field label="Subsection">
          <Select
            value={subsectionId ?? ""}
            onChange={(event) => moveModule(moduleId, sectionId, event.target.value || undefined)}
            disabled={moduleId === "settings"}
          >
            <option value="">No subsection</option>
            {section.subsections.map((subsection) => (
              <option key={subsection.id} value={subsection.id}>{subsection.label}</option>
            ))}
          </Select>
        </Field>
        <div className="flex items-center justify-end gap-1">
          <Button
            type="button"
            variant="ghost"
            className="min-h-10 px-3"
            aria-label={`Move ${module.label} up`}
            disabled={moduleIndex === 0}
            onClick={() => setDraft((current) => ({
              ...current,
              sections: current.sections.map((candidate) => candidate.id !== sectionId ? candidate : subsectionId
                ? {
                    ...candidate,
                    subsections: candidate.subsections.map((subsection) => subsection.id === subsectionId
                      ? { ...subsection, moduleIds: swap(subsection.moduleIds, moduleIndex, -1) }
                      : subsection),
                  }
                : { ...candidate, moduleIds: swap(candidate.moduleIds, moduleIndex, -1) }),
            }))}
          ><ArrowUp className="size-4" /></Button>
          <Button
            type="button"
            variant="ghost"
            className="min-h-10 px-3"
            aria-label={`Move ${module.label} down`}
            disabled={moduleIndex === moduleIds.length - 1}
            onClick={() => setDraft((current) => ({
              ...current,
              sections: current.sections.map((candidate) => candidate.id !== sectionId ? candidate : subsectionId
                ? {
                    ...candidate,
                    subsections: candidate.subsections.map((subsection) => subsection.id === subsectionId
                      ? { ...subsection, moduleIds: swap(subsection.moduleIds, moduleIndex, 1) }
                      : subsection),
                  }
                : { ...candidate, moduleIds: swap(candidate.moduleIds, moduleIndex, 1) }),
            }))}
          ><ArrowDown className="size-4" /></Button>
          <Button
            type="button"
            variant="ghost"
            className="min-h-10 px-3"
            aria-label={`${hidden ? "Restore" : "Hide"} ${module.label}`}
            disabled={moduleId === "settings"}
            onClick={() => toggleModule(moduleId)}
          >{hidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}</Button>
        </div>
      </div>
    );
  };

  return (
    <div className="grid gap-4">
      <Panel title="Workspace sections and modules">
        <p className="mb-4 text-sm text-muted">
          Shape the menu for your company: rename and reorder sections, move modules, and hide anything you do not use.
          Hidden items keep their records and can be restored at any time.
        </p>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <Field label="New section name" hint="Create a category, then move existing modules into it.">
            <TextInput
              value={newSectionName}
              onChange={(event) => setNewSectionName(event.target.value)}
              maxLength={48}
              placeholder="e.g. Client Services"
            />
          </Field>
          <Button className="self-end" variant="ghost" disabled={!newSectionName.trim()} onClick={addSection}>
            <Plus className="size-4" />
            Add section
          </Button>
        </div>
      </Panel>

      {draft.sections.map((section, sectionIndex) => {
        const containsSettings = section.moduleIds.includes("settings")
          || section.subsections.some((subsection) => subsection.moduleIds.includes("settings"));
        return (
          <Panel
            key={section.id}
            title={section.id.startsWith("custom-") ? "Custom section" : "Workspace section"}
            action={(
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-10 px-3"
                  aria-label={`Move ${section.label} up`}
                  disabled={sectionIndex === 0}
                  onClick={() => setDraft((current) => ({
                    ...current,
                    sections: swap(current.sections, sectionIndex, -1),
                  }))}
                ><ArrowUp className="size-4" /></Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-10 px-3"
                  aria-label={`Move ${section.label} down`}
                  disabled={sectionIndex === draft.sections.length - 1}
                  onClick={() => setDraft((current) => ({
                    ...current,
                    sections: swap(current.sections, sectionIndex, 1),
                  }))}
                ><ArrowDown className="size-4" /></Button>
                {section.id.startsWith("custom-") ? (
                  <Button
                    type="button"
                    variant="danger"
                    className="min-h-10 px-3"
                    aria-label={`Delete ${section.label}`}
                    onClick={() => removeSection(section.id)}
                  ><Trash2 className="size-4" /></Button>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-10 px-3"
                    disabled={containsSettings}
                    onClick={() => updateSection(section.id, (current) => ({ ...current, hidden: !current.hidden }))}
                  >
                    {section.hidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                    {section.hidden ? "Restore" : "Hide"}
                  </Button>
                )}
              </div>
            )}
          >
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
              <Field label="Section name">
                <TextInput
                  value={section.label}
                  maxLength={48}
                  onChange={(event) => updateSection(section.id, (current) => ({ ...current, label: event.target.value }))}
                />
              </Field>
              <Field label="Icon">
                <Select
                  value={section.icon}
                  onChange={(event) => updateSection(section.id, (current) => ({
                    ...current,
                    icon: event.target.value as typeof current.icon,
                  }))}
                >
                  {WORKSPACE_ICONS.map((icon) => <option key={icon} value={icon}>{icon}</option>)}
                </Select>
              </Field>
            </div>
            {section.hidden && (
              <p className="mt-2 text-xs font-medium text-muted">This section is hidden from the workspace menu; its modules are retained.</p>
            )}
            {containsSettings && (
              <p className="mt-2 text-xs font-medium text-muted">This section stays visible so workspace managers can always reach Settings.</p>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-ink">Subsections</h3>
                <p className="text-xs text-muted">Create nested menu groups, then assign modules below.</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                disabled={section.subsections.length >= 12}
                onClick={() => addSubsection(section.id)}
              >
                <Plus className="size-4" />
                Add subsection
              </Button>
            </div>
            <div className="mt-3 grid gap-3">
              {section.subsections.map((subsection, subsectionIndex) => (
                <div key={subsection.id} className="grid gap-3 rounded-xl border border-line bg-card/60 p-3">
                  <div className="flex flex-wrap items-end gap-2">
                  <div className="min-w-48 flex-1">
                    <Field label="Subsection name">
                      <TextInput
                        value={subsection.label}
                        maxLength={48}
                        onChange={(event) => updateSection(section.id, (current) => ({
                          ...current,
                          subsections: current.subsections.map((item) => item.id === subsection.id
                            ? { ...item, label: event.target.value }
                            : item),
                        }))}
                      />
                    </Field>
                  </div>
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-h-10 px-3"
                      aria-label={`Move ${subsection.label} up`}
                      disabled={subsectionIndex === 0}
                      onClick={() => updateSection(section.id, (current) => ({
                        ...current,
                        subsections: swap(current.subsections, subsectionIndex, -1),
                      }))}
                    ><ArrowUp className="size-4" /></Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-h-10 px-3"
                      aria-label={`Move ${subsection.label} down`}
                      disabled={subsectionIndex === section.subsections.length - 1}
                      onClick={() => updateSection(section.id, (current) => ({
                        ...current,
                        subsections: swap(current.subsections, subsectionIndex, 1),
                      }))}
                    ><ArrowDown className="size-4" /></Button>
                    <Button
                      type="button"
                      variant="danger"
                      className="min-h-10 px-3"
                      aria-label={`Delete ${subsection.label}`}
                      onClick={() => removeSubsection(section.id, subsection.id)}
                    ><Trash2 className="size-4" /></Button>
                  </div>
                  {subsection.moduleIds.map((moduleId, moduleIndex) =>
                    renderModuleRow(moduleId, section.id, subsection.id, subsection.moduleIds, moduleIndex),
                  )}
                  {subsection.moduleIds.length === 0 && (
                    <p className="rounded-xl border border-dashed border-line p-3 text-sm text-muted">
                      No modules yet. Assign one using the subsection selector below.
                    </p>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-4 grid gap-2">
              <h3 className="text-sm font-semibold text-ink">Modules in this section</h3>
              {section.moduleIds.map((moduleId, moduleIndex) =>
                renderModuleRow(moduleId, section.id, undefined, section.moduleIds, moduleIndex),
              )}
              {section.moduleIds.length === 0 && section.subsections.length === 0 && (
                <p className="rounded-xl border border-dashed border-line p-3 text-sm text-muted">
                  This section is empty. Move an existing module here, add a subsection, or delete the custom section.
                </p>
              )}
              {section.moduleIds.length === 0 && section.subsections.length > 0 && (
                <p className="rounded-xl border border-dashed border-line p-3 text-sm text-muted">
                  All modules are in subsections. Use a module&rsquo;s subsection selector to move it back here.
                </p>
              )}
            </div>
          </Panel>
        );
      })}

      <Panel title="Dashboard cards">
        <p className="mb-4 text-sm text-muted">
          Choose and arrange approved performance cards, create cards from approved metrics, or add shortcuts to TouchDesk areas.
          Role permissions still control which cards each team member can open.
        </p>
        <div className="mb-4 grid gap-3 rounded-xl border border-line bg-background/40 p-3 sm:grid-cols-2">
          <Field label="Card name">
            <TextInput
              value={newCardName}
              onChange={(event) => setNewCardName(event.target.value)}
              maxLength={48}
              placeholder="e.g. Cash collected"
            />
          </Field>
          <Field label="Card type">
            <Select
              value={newCardKind}
              onChange={(event) => setNewCardKind(getDashboardCardKind(event.target.value))}
            >
              <option value="shortcut">Shortcut</option>
              <option value="metric">Performance metric</option>
            </Select>
          </Field>
          {newCardKind === "shortcut" ? (
            <Field label="Opens">
              <Select
                value={newCardModuleId}
                onChange={(event) => setNewCardModuleId(getWorkspaceModuleId(event.target.value))}
              >
                {WORKSPACE_MODULES.map((module) => (
                  <option key={module.id} value={module.id}>{draft.moduleLabels[module.id] ?? module.label}</option>
                ))}
              </Select>
            </Field>
          ) : (
            <Field label="Metric">
              <Select
                value={newCardMetricId}
                onChange={(event) => setNewCardMetricId(getDashboardMetricId(event.target.value))}
              >
                {DASHBOARD_METRICS.map((metric) => (
                  <option key={metric.id} value={metric.id}>{metric.label}</option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="Description" hint="Optional. Keep it short and clear.">
            <TextInput
              value={newCardDescription}
              onChange={(event) => setNewCardDescription(event.target.value)}
              maxLength={120}
              placeholder="Add a short explanation"
            />
          </Field>
          <div className="flex items-end justify-between gap-3">
            <p className="text-xs text-muted">{draft.customDashboardCards.length}/12 custom cards</p>
            <Button
              type="button"
              variant="ghost"
              disabled={!newCardName.trim() || draft.customDashboardCards.length >= 12}
              onClick={addCustomDashboardCard}
            >
              <Plus className="size-4" />
              Add card
            </Button>
          </div>
        </div>
        <div className="grid gap-2">
          {dashboardCards.map((card, index) => {
            const enabled = card.enabled;
            return (
              <div key={card.id} className="grid gap-3 rounded-xl border border-line bg-background/40 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                {card.editorKind === "built-in" ? (
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{card.label}</p>
                    <p className="text-xs text-muted">{card.description}</p>
                  </div>
                ) : (
                  <div className="grid min-w-0 gap-2 sm:grid-cols-3">
                    <Field label="Card name">
                      <TextInput
                        value={card.label}
                        maxLength={48}
                        onChange={(event) => updateCustomDashboardCard(card.id, (current) => ({ ...current, label: event.target.value }))}
                      />
                    </Field>
                    {card.kind === "shortcut" ? (
                      <Field label="Opens">
                        <Select
                          value={card.moduleId}
                          onChange={(event) => updateModuleSelect(card.id, event.target.value)}
                        >
                          {WORKSPACE_MODULES.map((module) => (
                            <option key={module.id} value={module.id}>{draft.moduleLabels[module.id] ?? module.label}</option>
                          ))}
                        </Select>
                      </Field>
                    ) : (
                      <Field label="Metric">
                        <Select
                          value={card.metricId}
                          onChange={(event) => updateMetricSelect(card.id, event.target.value)}
                        >
                          {DASHBOARD_METRICS.map((metric) => (
                            <option key={metric.id} value={metric.id}>{metric.label}</option>
                          ))}
                        </Select>
                      </Field>
                    )}
                    <Field label="Description">
                      <TextInput
                        value={card.description}
                        maxLength={120}
                        onChange={(event) => updateCustomDashboardCard(card.id, (current) => ({ ...current, description: event.target.value }))}
                      />
                    </Field>
                  </div>
                )}
                <div className="flex shrink-0 items-center justify-end gap-1">
                  <Button type="button" variant="ghost" className="min-h-10 px-3" aria-label={`Move ${card.label} up`} disabled={index === 0} onClick={() => moveDashboardCard(card.id, -1)}><ArrowUp className="size-4" /></Button>
                  <Button type="button" variant="ghost" className="min-h-10 px-3" aria-label={`Move ${card.label} down`} disabled={index === dashboardCards.length - 1} onClick={() => moveDashboardCard(card.id, 1)}><ArrowDown className="size-4" /></Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-10 px-3"
                    aria-label={`${enabled ? "Hide" : "Show"} ${card.label}`}
                    onClick={() => card.editorKind === "built-in"
                      ? toggleDashboardCard(card.id)
                      : toggleCustomDashboardCard(card.id)}
                  >
                    {enabled ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    {enabled ? "Hide" : "Show"}
                  </Button>
                  {card.editorKind === "custom" && (
                    <Button
                      type="button"
                      variant="danger"
                      className="min-h-10 px-3"
                      aria-label={`Delete ${card.label}`}
                      onClick={() => removeCustomDashboardCard(card.id)}
                    ><Trash2 className="size-4" /></Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      {previewOpen && (
        <WorkspacePreview
          config={draft}
          companyName={companyName}
          customRoles={customRoles}
          hasPublishedCustomForms={hasPublishedCustomForms}
          onClose={() => setPreviewOpen(false)}
        />
      )}

      <CustomFormAdmin
        config={draft}
        companyName={companyName}
        customRoles={customRoles}
        hasPublishedCustomForms={hasPublishedCustomForms}
      />

      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={saving || !dirty}
          onClick={() => setDraft(defaultWorkspaceConfig())}
        >
          <RotateCcw className="size-4" />
          Restore default layout
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setPreviewOpen(true);
            setPreviewViewed(true);
          }}
        >
          <Eye className="size-4" />
          Preview workspace
        </Button>
        <Button type="button" variant="gold" disabled={saving || !dirty || !previewViewed} onClick={() => void save()}>
          {saving ? "Saving…" : "Save workspace"}
        </Button>
      </div>
      {dirty && !previewViewed && (
        <p className="text-right text-xs text-muted">Preview your workspace changes before saving.</p>
      )}
    </div>
  );
}
