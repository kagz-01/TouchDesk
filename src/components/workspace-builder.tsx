import { useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, RotateCcw, Trash2 } from "lucide-react";
import { saveWorkspaceConfig } from "@/lib/touchline/api";
import {
  DASHBOARD_CARDS,
  DEFAULT_WORKSPACE_SECTIONS,
  WORKSPACE_ICONS,
  WORKSPACE_MODULES,
  defaultWorkspaceConfig,
  normalizeWorkspaceConfig,
} from "@/lib/touchline/workspace-config";
import type { DashboardCardId, WorkspaceConfig, WorkspaceModuleId } from "@/lib/touchline/workspace-config";
import { Button, Field, Panel, Select, TextInput, run } from "./ui";

function copyConfig(config: WorkspaceConfig): WorkspaceConfig {
  return {
    version: 3,
    sections: config.sections.map((section) => ({ ...section, moduleIds: [...section.moduleIds] })),
    hiddenModuleIds: [...config.hiddenModuleIds],
    moduleLabels: { ...config.moduleLabels },
    dashboardCardIds: [...config.dashboardCardIds],
  };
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

export function WorkspaceBuilder({ initialConfig }: { initialConfig: WorkspaceConfig }) {
  const [draft, setDraft] = useState(() => copyConfig(initialConfig));
  const [savedConfig, setSavedConfig] = useState(() => copyConfig(initialConfig));
  const [newSectionName, setNewSectionName] = useState("");
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(savedConfig);

  const updateSection = (sectionId: string, update: (label: WorkspaceConfig["sections"][number]) => WorkspaceConfig["sections"][number]) => {
    setDraft((current) => ({
      ...current,
      sections: current.sections.map((section) => section.id === sectionId ? update(section) : section),
    }));
  };

  const moveModule = (moduleId: WorkspaceModuleId, targetSectionId: string) => {
    setDraft((current) => {
      const source = current.sections.find((section) => section.moduleIds.includes(moduleId));
      const target = current.sections.find((section) => section.id === targetSectionId);
      if (!source || !target || source.id === target.id) return current;
      return {
        ...current,
        sections: current.sections.map((section) => {
          if (section.id === source.id) {
            return { ...section, moduleIds: section.moduleIds.filter((id) => id !== moduleId) };
          }
          if (section.id === target.id) {
            return { ...section, moduleIds: [...section.moduleIds, moduleId] };
          }
          return section;
        }),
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
      for (const id of removed.moduleIds) {
        const defaultSection = DEFAULT_WORKSPACE_SECTIONS.find((section) => section.moduleIds.includes(id));
        if (!defaultSection) throw new Error(`No default section is registered for "${id}".`);
        const destination = sections.find((section) => section.id === defaultSection.id);
        if (!destination) {
          sections.push({ ...defaultSection, moduleIds: [id] });
        } else if (!destination.moduleIds.includes(id)) {
          destination.moduleIds.push(id);
        }
      }
      return { ...current, sections };
    });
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
        : [...current.dashboardCardIds, cardId],
    }));
  };

  const moveDashboardCard = (cardId: DashboardCardId, offset: -1 | 1) => {
    setDraft((current) => {
      const index = current.dashboardCardIds.indexOf(cardId);
      return index < 0 ? current : {
        ...current,
        dashboardCardIds: swap(current.dashboardCardIds, index, offset),
      };
    });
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

  const dashboardCards = [
    ...draft.dashboardCardIds.flatMap((id) => DASHBOARD_CARDS.filter((card) => card.id === id)),
    ...DASHBOARD_CARDS.filter((card) => !draft.dashboardCardIds.includes(card.id)),
  ];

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
        const containsSettings = section.moduleIds.includes("settings");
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
            <div className="mt-4 grid gap-2">
              {section.moduleIds.map((moduleId, moduleIndex) => {
                const module = WORKSPACE_MODULES.find((item) => item.id === moduleId);
                if (!module) throw new Error(`Workspace module "${moduleId}" is not registered.`);
                const hidden = draft.hiddenModuleIds.includes(moduleId);
                return (
                  <div key={moduleId} className="grid gap-2 rounded-xl border border-line bg-background/40 p-3 sm:grid-cols-[minmax(0,1fr)_12rem_auto] sm:items-end">
                    <Field label="Module name">
                      <TextInput
                        value={draft.moduleLabels[moduleId] ?? module.label}
                        maxLength={64}
                        onChange={(event) => setModuleLabel(moduleId, event.target.value)}
                      />
                    </Field>
                    <Field label="Section">
                      <Select
                        value={section.id}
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
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-10 px-3"
                        aria-label={`Move ${module.label} up`}
                        disabled={moduleIndex === 0}
                        onClick={() => updateSection(section.id, (current) => ({
                          ...current,
                          moduleIds: swap(current.moduleIds, moduleIndex, -1),
                        }))}
                      ><ArrowUp className="size-4" /></Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-10 px-3"
                        aria-label={`Move ${module.label} down`}
                        disabled={moduleIndex === section.moduleIds.length - 1}
                        onClick={() => updateSection(section.id, (current) => ({
                          ...current,
                          moduleIds: swap(current.moduleIds, moduleIndex, 1),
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
              })}
              {section.moduleIds.length === 0 && (
                <p className="rounded-xl border border-dashed border-line p-3 text-sm text-muted">
                  This section is empty. Move an existing module here or delete the custom section.
                </p>
              )}
            </div>
          </Panel>
        );
      })}

      <Panel title="Dashboard cards">
        <p className="mb-4 text-sm text-muted">
          Choose and arrange the approved dashboard shortcuts and performance cards for your company.
          Cards that show financial or operational information still follow each team member's access.
        </p>
        <div className="grid gap-2">
          {dashboardCards.map((card) => {
            const index = draft.dashboardCardIds.indexOf(card.id);
            const enabled = index >= 0;
            return (
              <div key={card.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-background/40 p-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{card.label}</p>
                  <p className="text-xs text-muted">{card.description}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {enabled && (
                    <>
                      <Button type="button" variant="ghost" className="min-h-10 px-3" aria-label={`Move ${card.label} up`} disabled={index === 0} onClick={() => moveDashboardCard(card.id, -1)}><ArrowUp className="size-4" /></Button>
                      <Button type="button" variant="ghost" className="min-h-10 px-3" aria-label={`Move ${card.label} down`} disabled={index === draft.dashboardCardIds.length - 1} onClick={() => moveDashboardCard(card.id, 1)}><ArrowDown className="size-4" /></Button>
                    </>
                  )}
                  <Button type="button" variant="ghost" className="min-h-10 px-3" aria-label={`${enabled ? "Hide" : "Show"} ${card.label}`} onClick={() => toggleDashboardCard(card.id)}>
                    {enabled ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    {enabled ? "Hide" : "Show"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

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
        <Button type="button" variant="gold" disabled={saving || !dirty} onClick={() => void save()}>
          {saving ? "Saving…" : "Save workspace"}
        </Button>
      </div>
    </div>
  );
}
