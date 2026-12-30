import { useState } from "react";
import {
  Activity,
  Briefcase,
  Building,
  ChevronRight,
  ClipboardList,
  FileText,
  Gauge,
  Menu,
  Package,
  Receipt,
  Shield,
  X,
  type LucideIcon,
} from "lucide-react";
import type { EffectivePermissions } from "@/lib/touchline/dynamic-roles";
import { customRolePreviewIdentity } from "@/lib/touchline/dynamic-roles";
import {
  DASHBOARD_CARDS,
  DASHBOARD_METRICS,
  WORKSPACE_MODULES,
  workspaceNavigation,
} from "@/lib/touchline/workspace-config";
import type { WorkspaceConfig, WorkspaceIcon } from "@/lib/touchline/workspace-config";
import type { CustomFormTemplateInput } from "@/lib/touchline/custom-form-engine";
import { filterDashboardCards, filterDashboardMetrics } from "@/lib/touchline/dashboard-metrics";
import { presetPermissions } from "@/lib/touchline/permissions";
import {
  hideUnavailableCustomFormNavigation,
  visibleNavigationGroups,
} from "@/lib/touchline/navigation";
import type { CustomRole, Role } from "@/lib/touchline/types";
import { Button, Field, Pill, Select } from "./ui";

type PreviewView = "dashboard" | "form";
type PreviewNavItem = {
  id: string;
  label: string;
  href: string;
  accessGroup?: string;
  requiresManageForms?: boolean;
};
type PreviewNavGroup = {
  id: string;
  label: string;
  icon: WorkspaceIcon;
  items: PreviewNavItem[];
  subsections: {
    id: string;
    label: string;
    items: PreviewNavItem[];
  }[];
};

const PREVIEW_SECTION_ICONS: Record<WorkspaceIcon, LucideIcon> = {
  Activity,
  Briefcase,
  Building,
  ClipboardList,
  FileText,
  Gauge,
  Package,
  Receipt,
  Shield,
};

function metricSampleValue(metricId: string): string {
  switch (metricId) {
    case "collected-mtd":
    case "unpaid-invoices":
      return "—";
    case "sales-pipeline":
      return "— quotes";
    case "production-due":
      return "— jobs";
    default:
      throw new Error(`Dashboard metric "${metricId}" is not registered.`);
  }
}

function getPreviewRole(value: string): Role {
  switch (value) {
    case "boss": return "boss";
    case "admin": return "admin";
    case "sales": return "sales";
    case "operations": return "operations";
    case "finance": return "finance";
    case "viewer": return "viewer";
    default: throw new Error("Choose a supported role for the workspace preview.");
  }
}

function getPreviewIdentity(value: string, customRoles: readonly CustomRole[]): {
  label: string;
  role: string;
  permissions: EffectivePermissions;
} {
  if (value.startsWith("preset:")) {
    const role = getPreviewRole(value.slice("preset:".length));
    return { label: role[0]!.toUpperCase() + role.slice(1), role, permissions: presetPermissions(role) };
  }
  const customRole = customRoles.find((item) =>
    item.active && !item.isSystem && value === `custom:${item.id}`,
  );
  if (!customRole) throw new Error("Choose an active company role for the workspace preview.");
  return customRolePreviewIdentity(customRole);
}

export function WorkspacePreview({
  config,
  companyName,
  customRoles,
  template,
  hasPublishedCustomForms = false,
  onClose,
}: {
  config: WorkspaceConfig;
  companyName: string;
  customRoles: CustomRole[];
  template?: CustomFormTemplateInput;
  hasPublishedCustomForms?: boolean;
  onClose: () => void;
}) {
  const [view, setView] = useState<PreviewView>(template ? "form" : "dashboard");
  const [previewRoleValue, setPreviewRoleValue] = useState("preset:boss");
  const [openPreviewGroups, setOpenPreviewGroups] = useState<Set<string>>(() => new Set());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const showForms = hasPublishedCustomForms || Boolean(template);
  const previewIdentity = getPreviewIdentity(previewRoleValue, customRoles);
  const rolePermissions = previewIdentity.permissions;
  const configuredSections: PreviewNavGroup[] = workspaceNavigation(config).map((section) => ({
    id: section.id,
    label: section.label,
    icon: section.icon,
    items: section.items.map((item) => ({
      id: item.id,
      label: item.label,
      href: item.href,
      accessGroup: item.accessGroup,
      requiresManageForms: "requiresManageForms" in item ? item.requiresManageForms : false,
    })),
    subsections: section.subsections.map((subsection) => ({
      id: subsection.id,
      label: subsection.label,
      items: subsection.items.map((item) => ({
        id: item.id,
        label: item.label,
        href: item.href,
        accessGroup: item.accessGroup,
        requiresManageForms: "requiresManageForms" in item ? item.requiresManageForms : false,
      })),
    })),
  }));
  const sections = visibleNavigationGroups<PreviewNavItem, PreviewNavGroup>(
    hideUnavailableCustomFormNavigation<PreviewNavItem, PreviewNavGroup>(configuredSections, showForms),
    previewIdentity.role,
    rolePermissions,
  );
  const availableModuleIds = new Set(sections.flatMap((section) => section.items.map((item) => item.id)));
  const availableBuiltInCards = new Set(filterDashboardCards(config.dashboardCardIds, {
    financials: rolePermissions.viewFinancials,
    operations: rolePermissions.viewOperations,
    requests: rolePermissions.viewRequests,
    customForms: rolePermissions.viewForms && showForms,
  }));
  const availableMetricIds = new Set(filterDashboardMetrics(
    DASHBOARD_METRICS.map((metric) => metric.id),
    {
      financials: rolePermissions.viewFinancials,
      operations: rolePermissions.viewOperations,
    },
  ));
  const cards: { id: string; label: string; description: string; previewValue: string }[] = [];
  for (const id of config.dashboardCardOrder) {
    const builtIn = DASHBOARD_CARDS.find((card) => card.id === id);
    if (builtIn) {
      if (availableBuiltInCards.has(builtIn.id)) {
        const previewValue = builtIn.id === "requests-shortcut"
          ? "Review request queue"
          : builtIn.id === "custom-forms-shortcut"
            ? "Open published forms"
            : metricSampleValue(builtIn.id);
        cards.push({ ...builtIn, previewValue });
      }
      continue;
    }
    const customCard = config.customDashboardCards.find((card) => card.id === id);
    if (!customCard || !customCard.enabled) continue;
    if (customCard.kind === "metric") {
      const metric = DASHBOARD_METRICS.find((item) => item.id === customCard.metricId);
      if (!metric) throw new Error(`Dashboard metric "${customCard.metricId}" is not registered.`);
      if (!availableMetricIds.has(customCard.metricId)) continue;
      cards.push({
        id: customCard.id,
        label: customCard.label,
        description: customCard.description,
        previewValue: metricSampleValue(metric.id),
      });
      continue;
    }
    if (
      !availableModuleIds.has(customCard.moduleId)
      || (customCard.moduleId === "custom-forms" && !showForms)
    ) continue;
    const module = WORKSPACE_MODULES.find((item) => item.id === customCard.moduleId);
    if (!module) throw new Error(`Workspace module "${customCard.moduleId}" is not registered.`);
    cards.push({
      id: customCard.id,
      label: customCard.label,
      description: customCard.description,
      previewValue: config.moduleLabels[module.id] ?? module.label,
    });
  }
  const renderSectionGroups = () => sections.map((section) => {
    const SectionIcon = PREVIEW_SECTION_ICONS[section.icon];
    const isOpen = openPreviewGroups.has(section.id);
    const subsectionItemIds = new Set(
      section.subsections.flatMap((subsection) => subsection.items.map((item) => item.id)),
    );
    const directItems = section.items.filter((item) => !subsectionItemIds.has(item.id));
    const visibleSubsections = section.subsections.map((subsection) => ({
      ...subsection,
      items: subsection.items.filter((item) =>
        section.items.some((visibleItem) => visibleItem.id === item.id),
      ),
    })).filter((subsection) => subsection.items.length > 0);
    return (
      <div key={section.id} className="rounded-xl">
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setOpenPreviewGroups((current) => {
            const next = new Set(current);
            if (next.has(section.id)) next.delete(section.id);
            else next.add(section.id);
            return next;
          })}
          className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-ink hover:bg-paper/80"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <SectionIcon className="size-4 shrink-0 text-muted" aria-hidden />
            <span className="truncate">{section.label}</span>
          </span>
          <ChevronRight className={`size-4 shrink-0 text-muted transition-transform ${isOpen ? "rotate-90" : ""}`} aria-hidden />
        </button>
        {isOpen && (
          <div className="ml-4 grid gap-1 border-l border-line/60 pl-3 pt-1">
            {directItems.map((item) => (
              <div
                key={item.id}
                className={`truncate rounded-lg px-2.5 py-2 text-xs ${template && item.href === "/custom-forms" ? "bg-gold/15 font-semibold text-ink" : "text-muted"}`}
              >
                {item.label}
              </div>
            ))}
            {visibleSubsections.map((subsection) => (
              <div key={subsection.id} className="pt-1">
                <p className="truncate px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                  {subsection.label}
                </p>
                <div className="grid gap-0.5">
                  {subsection.items.map((item) => (
                    <div
                      key={item.id}
                      className={`truncate rounded-lg px-2.5 py-2 text-xs ${template && item.href === "/custom-forms" ? "bg-gold/15 font-semibold text-ink" : "text-muted"}`}
                    >
                      {item.label}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  });

  return (
    <section aria-label="Workspace preview" className="grid gap-3 rounded-2xl border border-action/30 bg-action/5 p-3 sm:p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-bold">Workspace preview</h2>
            <Pill>Preview only</Pill>
          </div>
          <p className="mt-1 text-xs text-muted">Changes shown here are not saved or published.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Field label="Preview as">
            <Select value={previewRoleValue} onChange={(event) => setPreviewRoleValue(event.target.value)}>
              <option value="preset:boss">Boss</option>
              <option value="preset:admin">Admin</option>
              <option value="preset:sales">Sales</option>
              <option value="preset:operations">Operations</option>
              <option value="preset:finance">Finance</option>
              <option value="preset:viewer">Viewer</option>
              {customRoles.filter((role) => role.active && !role.isSystem).map((role) => (
                <option key={role.id} value={`custom:${role.id}`}>{role.name}</option>
              ))}
            </Select>
          </Field>
          {template && (
            <>
              <Button type="button" variant={view === "dashboard" ? "gold" : "ghost"} onClick={() => setView("dashboard")}>
                Dashboard
              </Button>
              <Button type="button" variant={view === "form" ? "gold" : "ghost"} onClick={() => setView("form")}>
                Form
              </Button>
            </>
          )}
          <Button type="button" variant="ghost" onClick={onClose}>Close preview</Button>
        </div>
      </header>

      <div className="overflow-hidden rounded-2xl border border-line bg-background shadow-sm">
        <div className="flex min-h-[420px]">
          <aside className="hidden w-[280px] shrink-0 border-r border-line bg-card p-4 lg:block">
            <div className="mb-5 border-b border-line/40 px-1 pb-4">
              <img src="/brand/touchline-dark.png" alt="Touchline" className="theme-light-only h-9 w-auto" />
              <img src="/brand/touchline-light.png" alt="Touchline" className="theme-dark-only h-9 w-auto" />
              <p className="mt-1 truncate text-xs font-semibold text-muted">{companyName || "Your company"}</p>
              <p className="mt-1 text-[11px] text-muted">{previewIdentity.label} view</p>
            </div>
            <nav aria-label="Preview navigation" className="grid gap-1">
              <div className="rounded-xl bg-action px-3 py-2.5 text-sm font-bold text-on-action">Dashboard</div>
              {renderSectionGroups()}
            </nav>
          </aside>

          <div className="min-w-0 flex-1">
            <div className="flex h-14 items-center justify-between border-b border-line px-4 sm:px-6">
              <button
                type="button"
                aria-expanded={mobileMenuOpen}
                aria-label={mobileMenuOpen ? "Close preview menu" : "Open preview menu"}
                onClick={() => setMobileMenuOpen((open) => !open)}
                className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm font-semibold text-ink hover:bg-paper/80 lg:hidden"
              >
                {mobileMenuOpen
                  ? <X className="size-4 text-muted" aria-hidden />
                  : <Menu className="size-4 text-muted" aria-hidden />}
                <span>{mobileMenuOpen ? "Close" : "Menu"}</span>
              </button>
              <p className="text-sm font-semibold text-ink">{view === "form" && template ? "Forms" : "Dashboard"}</p>
              <span className="rounded-full border border-line px-2.5 py-1 text-[11px] text-muted">{previewIdentity.label} preview</span>
            </div>
            {mobileMenuOpen && (
              <nav aria-label="Mobile preview navigation" className="grid gap-1 border-b border-line bg-card p-3 lg:hidden">
                <div className="rounded-xl bg-action px-3 py-2.5 text-sm font-bold text-on-action">Dashboard</div>
                {renderSectionGroups()}
              </nav>
            )}
            <main className="grid gap-4 p-4 sm:p-6">
              {view === "form" && template ? (
                <>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">{template.category || "General"}</p>
                    <h3 className="mt-1 font-display text-xl font-bold text-ink">{template.name || "Untitled form"}</h3>
                    {template.description && <p className="mt-1 text-sm text-muted">{template.description}</p>}
                  </div>
                  <div className="grid gap-4 rounded-2xl border border-line bg-card p-4 sm:p-5">
                    {template.sections.map((section) => {
                      const fields = template.fields.filter((field) => field.sectionId === section.id);
                      if (fields.length === 0) return null;
                      return (
                        <section key={section.id} className="grid gap-3">
                          <h4 className="border-b border-line pb-2 font-display text-sm font-bold text-ink">{section.label}</h4>
                          <div className="grid gap-3 sm:grid-cols-2">
                            {fields.map((field) => (
                              <label key={field.id} className={`grid gap-1.5 text-xs font-semibold text-ink ${field.type === "textarea" || field.type === "select" ? "sm:col-span-2" : ""}`}>
                                <span>{field.label || "Untitled field"}{field.required && <span className="text-danger"> *</span>}</span>
                                {field.type === "select" ? (
                                  <select disabled className="min-h-11 rounded-xl border border-line bg-background px-3 text-sm text-muted">
                                    <option>Choose an option</option>
                                    {field.options.map((option) => <option key={option}>{option}</option>)}
                                  </select>
                                ) : field.type === "checkbox" ? (
                                  <span className="flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-sm font-normal text-muted">
                                    <input type="checkbox" disabled /> Yes
                                  </span>
                                ) : field.type === "textarea" ? (
                                  <textarea disabled rows={3} className="rounded-xl border border-line bg-background px-3 py-2 text-sm" />
                                ) : (
                                  <input disabled type={field.type === "number" || field.type === "date" ? field.type : "text"} className="min-h-11 rounded-xl border border-line bg-background px-3 text-sm" />
                                )}
                                {field.helpText && <span className="font-normal text-muted">{field.helpText}</span>}
                              </label>
                            ))}
                          </div>
                        </section>
                      );
                    })}
                    <div className="flex justify-end border-t border-line pt-3 sm:col-span-2">
                      <span className="rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-white/60">Submit form</span>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-xl font-bold text-ink">Operations Hub</h3>
                      <p className="mt-1 text-sm text-muted">Your workspace at a glance.</p>
                    </div>
                    <Button type="button" variant="gold" disabled>New Quotation</Button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-card p-3">
                    <div className="flex flex-wrap gap-1 rounded-xl border border-line bg-background p-1 text-[11px]">
                      <span className="rounded-lg bg-action px-2.5 py-1.5 font-semibold text-on-action">All divisions</span>
                      <span className="px-2.5 py-1.5 text-muted">Branding</span>
                      <span className="px-2.5 py-1.5 text-muted">Signage</span>
                    </div>
                    <span className="min-w-36 rounded-lg border border-line px-3 py-2 text-xs text-muted">Search quotations, jobs and invoices</span>
                  </div>
                  {cards.length > 0 ? (
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {cards.map((card, index) => (
                        <article key={card.id} className="flex min-h-28 flex-col justify-between rounded-2xl border border-line bg-card p-4">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{card.label}</p>
                          <p className="mt-3 font-display text-2xl font-bold text-ink">
                            {card.previewValue || (index === 0 ? "—" : "Preview")}
                          </p>
                          <p className="mt-1 text-xs text-muted">{card.description}</p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">No dashboard cards are enabled.</p>
                  )}
                  <div className="grid gap-3 lg:grid-cols-2">
                    {["New requests", "Recent quotations"].map((title) => (
                      <section key={title} className="rounded-2xl border border-line bg-card">
                        <div className="border-b border-line/70 px-4 py-3">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-ink">{title}</h4>
                        </div>
                        <p className="p-4 text-xs text-muted">Sample activity area</p>
                      </section>
                    ))}
                  </div>
                  {template && (
                    <div className="rounded-2xl border border-line bg-card p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">Forms</p>
                      <p className="mt-2 font-semibold text-ink">{template.name || "Untitled form"}</p>
                      <p className="mt-1 text-xs text-muted">Published forms are listed together in this workspace entry.</p>
                    </div>
                  )}
                </>
              )}
              <p className="text-[11px] text-muted">Values and activity are sample placeholders; no live company records are shown.</p>
            </main>
          </div>
        </div>
      </div>
    </section>
  );
}
