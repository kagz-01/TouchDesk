export const WORKSPACE_ICONS = [
  "Activity",
  "Briefcase",
  "Building",
  "ClipboardList",
  "FileText",
  "Gauge",
  "Package",
  "Receipt",
  "Shield",
] as const;

export type WorkspaceIcon = (typeof WORKSPACE_ICONS)[number];
export type WorkspaceAccessGroup = "sales" | "operations" | "forms" | "finance" | "company";

export const DASHBOARD_CARDS = [
  { id: "collected-mtd", label: "Collected this month", description: "Payments recorded during the current month." },
  { id: "unpaid-invoices", label: "Unpaid invoices", description: "Outstanding and overdue invoice balances." },
  { id: "sales-pipeline", label: "Sales pipeline", description: "Quotation activity and win rate." },
  { id: "production-due", label: "Production due", description: "Jobs due this week." },
  { id: "requests-shortcut", label: "Requests shortcut", description: "Open the customer request queue." },
  { id: "custom-forms-shortcut", label: "Forms shortcut", description: "Open published company forms." },
] as const;

export type DashboardCardId = (typeof DASHBOARD_CARDS)[number]["id"];

export const DASHBOARD_METRICS = [
  { id: "collected-mtd", label: "Collected this month", access: "financials" },
  { id: "unpaid-invoices", label: "Unpaid invoices", access: "financials" },
  { id: "sales-pipeline", label: "Quotations this month", access: "financials" },
  { id: "production-due", label: "Jobs due this week", access: "operations" },
] as const;

export type DashboardMetricId = (typeof DASHBOARD_METRICS)[number]["id"];

export const WORKSPACE_MODULES = [
  { id: "clients", label: "Clients", href: "/clients", icon: "Users", accessGroup: "sales" },
  { id: "requests", label: "Requests", href: "/requests", icon: "ClipboardList", accessGroup: "sales" },
  { id: "quotes", label: "Quotations", href: "/quotes", icon: "FileText", accessGroup: "sales" },
  { id: "rate-cards", label: "Rate Cards", href: "/rate-cards", icon: "Tag", accessGroup: "sales" },
  { id: "jobs", label: "Jobs", href: "/jobs", icon: "Briefcase", accessGroup: "operations" },
  { id: "job-cards", label: "Job Cards", href: "/job-cards", icon: "Wrench", accessGroup: "operations" },
  { id: "deliveries", label: "Deliveries", href: "/deliveries", icon: "Truck", accessGroup: "operations" },
  { id: "catalog", label: "Catalog", href: "/catalog", icon: "Package", accessGroup: "operations" },
  { id: "suppliers", label: "Suppliers", href: "/suppliers", icon: "PackageCheck", accessGroup: "operations" },
  {
    id: "form-register",
    label: "Form Register",
    href: "/forms",
    icon: "ClipboardList",
    accessGroup: "forms",
    excludeSearch: ["create"],
  },
  {
    id: "form-purchase-requisition",
    label: "New Purchase Requisition",
    href: "/forms?create=purchase_requisition",
    icon: "ClipboardList",
    accessGroup: "forms",
    requiresManageForms: true,
  },
  {
    id: "form-purchase-order",
    label: "New Purchase Order",
    href: "/forms?create=purchase_order",
    icon: "FileText",
    accessGroup: "forms",
    requiresManageForms: true,
  },
  {
    id: "form-goods-received",
    label: "New Goods Received",
    href: "/forms?create=goods_received",
    icon: "PackageCheck",
    accessGroup: "forms",
    requiresManageForms: true,
  },
  {
    id: "form-material-requisition",
    label: "New Material Requisition",
    href: "/forms?create=material_requisition",
    icon: "Package",
    accessGroup: "forms",
    requiresManageForms: true,
  },
  {
    id: "form-variation-order",
    label: "New Variation Order",
    href: "/forms?create=variation_order",
    icon: "RotateCw",
    accessGroup: "forms",
    requiresManageForms: true,
  },
  {
    id: "form-work-service-request",
    label: "New Work / Service Request",
    href: "/forms?create=work_service_request",
    icon: "Wrench",
    accessGroup: "forms",
    requiresManageForms: true,
  },
  { id: "custom-forms", label: "Forms", href: "/custom-forms", icon: "FileText", accessGroup: "forms" },
  { id: "invoices", label: "Invoices", href: "/invoices", icon: "Receipt", accessGroup: "finance" },
  { id: "payments", label: "Payments", href: "/payments", icon: "Wallet", accessGroup: "finance" },
  { id: "reports", label: "Reports", href: "/reports", icon: "Gauge", accessGroup: "finance" },
  { id: "stamps", label: "Stamps & Authority", href: "/stamps", icon: "Stamp", accessGroup: "company" },
  { id: "compliance", label: "Compliance", href: "/compliance", icon: "Shield", accessGroup: "company" },
  { id: "guide", label: "Operations Guide", href: "/guide", icon: "ClipboardList", accessGroup: "company" },
  { id: "settings", label: "Settings", href: "/settings", icon: "Settings", accessGroup: "company" },
] as const;

export type WorkspaceModuleId = (typeof WORKSPACE_MODULES)[number]["id"];

type CustomDashboardCardBase = {
  id: string;
  label: string;
  description: string;
  enabled: boolean;
};

export type CustomDashboardCard =
  | (CustomDashboardCardBase & { kind: "shortcut"; moduleId: WorkspaceModuleId })
  | (CustomDashboardCardBase & { kind: "metric"; metricId: DashboardMetricId });

export type WorkspaceSubsection = {
  id: string;
  label: string;
  moduleIds: WorkspaceModuleId[];
};

export type WorkspaceSection = {
  id: string;
  label: string;
  icon: WorkspaceIcon;
  hidden: boolean;
  moduleIds: WorkspaceModuleId[];
  subsections: WorkspaceSubsection[];
};

export type WorkspaceConfig = {
  version: 5;
  sections: WorkspaceSection[];
  hiddenModuleIds: WorkspaceModuleId[];
  moduleLabels: Partial<Record<WorkspaceModuleId, string>>;
  dashboardCardIds: DashboardCardId[];
  dashboardCardOrder: string[];
  customDashboardCards: CustomDashboardCard[];
};

export const DEFAULT_WORKSPACE_SECTIONS: WorkspaceSection[] = [
  { id: "sales", label: "Sales & Commercial", icon: "FileText", hidden: false, moduleIds: ["clients", "requests", "quotes", "rate-cards"], subsections: [] },
  { id: "operations", label: "Operations & Workshop", icon: "Briefcase", hidden: false, moduleIds: ["jobs", "job-cards", "deliveries", "catalog", "suppliers"], subsections: [] },
  {
    id: "forms",
    label: "Forms & Requisitions",
    icon: "ClipboardList",
    hidden: false,
    subsections: [],
    moduleIds: [
      "form-register",
      "custom-forms",
      "form-purchase-requisition",
      "form-purchase-order",
      "form-goods-received",
      "form-material-requisition",
      "form-variation-order",
      "form-work-service-request",
    ],
  },
  { id: "finance", label: "Finance & Accounts", icon: "Receipt", hidden: false, moduleIds: ["invoices", "payments", "reports"], subsections: [] },
  { id: "company", label: "Company & Admin", icon: "Shield", hidden: false, moduleIds: ["stamps", "compliance", "guide", "settings"], subsections: [] },
];

const moduleById = new Map<string, (typeof WORKSPACE_MODULES)[number]>(
  WORKSPACE_MODULES.map((module) => [module.id, module]),
);
const knownModuleIds = new Set<string>(WORKSPACE_MODULES.map((module) => module.id));
const knownDashboardCardIds = new Set<string>(DASHBOARD_CARDS.map((card) => card.id));
const knownDashboardMetricIds = new Set<string>(DASHBOARD_METRICS.map((metric) => metric.id));
const defaultDashboardCardIds = DASHBOARD_CARDS.map((card) => card.id);
const customDashboardCardIdPattern = /^custom-card-[a-z0-9]{32}$/;
const iconSet = new Set<string>(WORKSPACE_ICONS);
const sectionIdPattern = /^[a-z0-9][a-z0-9_-]{0,40}$/;
const subsectionIdPattern = /^sub-[a-z0-9_-]{1,37}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function normalizeLabel(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== "string") throw new Error(`${field} must be text.`);
  const label = value.trim();
  const containsControlCharacter = [...label].some((character) => {
    const code = character.codePointAt(0) ?? 0;
    return code <= 0x1f || code === 0x7f;
  });
  if (!label || label.length > maxLength || containsControlCharacter) {
    throw new Error(`${field} must be between 1 and ${maxLength} characters.`);
  }
  return label;
}

function normalizeDescription(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== "string") throw new Error(`${field} must be text.`);
  const description = value.trim();
  const containsControlCharacter = [...description].some((character) => {
    const code = character.codePointAt(0) ?? 0;
    return code <= 0x1f || code === 0x7f;
  });
  if (description.length > maxLength || containsControlCharacter) {
    throw new Error(`${field} must be no more than ${maxLength} characters.`);
  }
  return description;
}

function moduleId(value: unknown): WorkspaceModuleId {
  if (typeof value !== "string" || !knownModuleIds.has(value)) {
    throw new Error("Workspace navigation contains an unsupported module.");
  }
  return value as WorkspaceModuleId;
}

export function defaultWorkspaceConfig(): WorkspaceConfig {
  return {
    version: 5,
    sections: DEFAULT_WORKSPACE_SECTIONS.map((section) => ({
      ...section,
      moduleIds: [...section.moduleIds],
      subsections: section.subsections.map((subsection) => ({ ...subsection, moduleIds: [...subsection.moduleIds] })),
    })),
    hiddenModuleIds: [],
    moduleLabels: {},
    dashboardCardIds: [...defaultDashboardCardIds],
    dashboardCardOrder: [...defaultDashboardCardIds],
    customDashboardCards: [],
  };
}

export function normalizeWorkspaceConfig(input: unknown): WorkspaceConfig {
  let value = input;
  if (typeof value === "string") {
    if (!value.trim()) return defaultWorkspaceConfig();
    try {
      value = JSON.parse(value) as unknown;
    } catch {
      throw new Error("Saved workspace configuration is not valid JSON.");
    }
  }
  if (
    !isRecord(value)
    || (value.version !== 1 && value.version !== 2 && value.version !== 3 && value.version !== 4 && value.version !== 5)
    || !Array.isArray(value.sections)
  ) {
    throw new Error("Workspace configuration has an unsupported structure.");
  }
  if (value.sections.length < 1 || value.sections.length > 20) {
    throw new Error("Workspace must have between 1 and 20 navigation sections.");
  }
  if (!Array.isArray(value.hiddenModuleIds) || !isRecord(value.moduleLabels)) {
    throw new Error("Workspace configuration is missing module settings.");
  }

  const sectionIds = new Set<string>();
  const assignedModules: WorkspaceModuleId[] = [];
  const sections = value.sections.map((rawSection): WorkspaceSection => {
    if (!isRecord(rawSection) || !Array.isArray(rawSection.moduleIds)) {
      throw new Error("A workspace section is incomplete.");
    }
    const id = normalizeLabel(rawSection.id, "Section identifier", 41);
    if (!sectionIdPattern.test(id) || sectionIds.has(id)) {
      throw new Error("Workspace section identifiers must be unique and use letters, numbers, dashes, or underscores.");
    }
    sectionIds.add(id);
    if (typeof rawSection.icon !== "string" || !iconSet.has(rawSection.icon)) {
      throw new Error("Choose an available section icon.");
    }
    if (typeof rawSection.hidden !== "boolean") {
      throw new Error("Section visibility must be selected.");
    }
    const moduleIds = rawSection.moduleIds.map(moduleId);
    const rawSubsections = value.version === 5 ? rawSection.subsections : [];
    if (!Array.isArray(rawSubsections) || rawSubsections.length > 12) {
      throw new Error("Each workspace section can have up to 12 subsections.");
    }
    const subsectionIds = new Set<string>();
    const subsections = rawSubsections.map((rawSubsection): WorkspaceSubsection => {
      if (!isRecord(rawSubsection) || !Array.isArray(rawSubsection.moduleIds)) {
        throw new Error("A workspace subsection is incomplete.");
      }
      const subsectionId = normalizeLabel(rawSubsection.id, "Subsection identifier", 41);
      if (!subsectionIdPattern.test(subsectionId) || subsectionIds.has(subsectionId)) {
        throw new Error("Workspace subsection identifiers must be unique and valid.");
      }
      subsectionIds.add(subsectionId);
      const subsectionModuleIds = rawSubsection.moduleIds.map(moduleId);
      assignedModules.push(...subsectionModuleIds);
      return {
        id: subsectionId,
        label: normalizeLabel(rawSubsection.label, "Subsection name", 48),
        moduleIds: subsectionModuleIds,
      };
    });
    assignedModules.push(...moduleIds);
    return {
      id,
      label: normalizeLabel(rawSection.label, "Section name", 48),
      icon: rawSection.icon as WorkspaceIcon,
      hidden: rawSection.hidden,
      moduleIds,
      subsections,
    };
  });
  const hiddenModuleIds = value.hiddenModuleIds.map(moduleId);
  if (value.version === 1) {
    const assigned = new Set(assignedModules);
    for (const module of WORKSPACE_MODULES) {
      if (assigned.has(module.id) || hiddenModuleIds.includes(module.id)) continue;
      const defaultSection = DEFAULT_WORKSPACE_SECTIONS.find((section) => section.moduleIds.includes(module.id));
      if (!defaultSection) throw new Error(`No default section is registered for "${module.id}".`);
      const target = sections.find((section) => section.id === defaultSection.id);
      if (target) target.moduleIds.push(module.id);
      else sections.push({ ...defaultSection, moduleIds: [module.id], subsections: [] });
      assignedModules.push(module.id);
    }
  }
  assignedModules.push(...hiddenModuleIds);
  if (new Set(assignedModules).size !== assignedModules.length || assignedModules.length !== WORKSPACE_MODULES.length) {
    throw new Error("Every available module must appear exactly once in a section or the hidden modules list.");
  }
  if (hiddenModuleIds.includes("settings")) {
    throw new Error("Settings must remain available to prevent locking workspace managers out.");
  }
  const settingsSection = sections.find((section) =>
    section.moduleIds.includes("settings"),
  );
  if (!settingsSection || settingsSection.hidden || hiddenModuleIds.includes("settings")) {
    throw new Error("Keep Settings directly available in a visible section.");
  }

  const moduleLabels: WorkspaceConfig["moduleLabels"] = {};
  for (const [rawId, rawLabel] of Object.entries(value.moduleLabels)) {
    const id = moduleId(rawId);
    moduleLabels[id] = normalizeLabel(rawLabel, "Module name", 64);
  }
  const dashboardCardIds = value.version >= 3
    ? value.dashboardCardIds
    : defaultDashboardCardIds;
  if (!Array.isArray(dashboardCardIds)) {
    throw new Error("Workspace configuration is missing dashboard card settings.");
  }
  const normalizedDashboardCardIds = dashboardCardIds.map((id) => {
    if (typeof id !== "string" || !knownDashboardCardIds.has(id)) {
      throw new Error("Workspace dashboard contains an unsupported card.");
    }
    return id as DashboardCardId;
  });
  if (new Set(normalizedDashboardCardIds).size !== normalizedDashboardCardIds.length) {
    throw new Error("Workspace dashboard cards must be unique.");
  }
  const customDashboardCards = value.version >= 4 ? value.customDashboardCards : [];
  if (!Array.isArray(customDashboardCards) || customDashboardCards.length > 12) {
    throw new Error("Workspace can have up to 12 custom dashboard cards.");
  }
  const customCardIds = new Set<string>();
  const normalizedCustomDashboardCards = customDashboardCards.map((rawCard): CustomDashboardCard => {
    if (!isRecord(rawCard)) {
      throw new Error("A custom dashboard card is incomplete.");
    }
    const id = rawCard.id;
    if (
      typeof id !== "string"
      || !customDashboardCardIdPattern.test(id)
      || customCardIds.has(id)
    ) {
      throw new Error("Custom dashboard card identifiers must be unique and valid.");
    }
    customCardIds.add(id);
    if (typeof rawCard.enabled !== "boolean") {
      throw new Error("Custom dashboard card visibility must be selected.");
    }
    const base = {
      id,
      label: normalizeLabel(rawCard.label, "Dashboard card name", 48),
      description: normalizeDescription(rawCard.description, "Dashboard card description", 120),
      enabled: rawCard.enabled,
    };
    if (rawCard.kind === "shortcut") {
      return { ...base, kind: "shortcut", moduleId: moduleId(rawCard.moduleId) };
    }
    if (
      rawCard.kind === "metric"
      && typeof rawCard.metricId === "string"
      && knownDashboardMetricIds.has(rawCard.metricId)
    ) {
      return { ...base, kind: "metric", metricId: rawCard.metricId as DashboardMetricId };
    }
    throw new Error("Choose a supported dashboard card type.");
  });
  const dashboardCardOrder = value.version >= 4
    ? value.dashboardCardOrder
    : [
        ...normalizedDashboardCardIds,
        ...defaultDashboardCardIds.filter((id) => !normalizedDashboardCardIds.includes(id)),
      ];
  if (!Array.isArray(dashboardCardOrder)) {
    throw new Error("Workspace configuration is missing dashboard card order.");
  }
  const validDashboardCardIds = new Set<string>([
    ...DASHBOARD_CARDS.map((card) => card.id),
    ...normalizedCustomDashboardCards.map((card) => card.id),
  ]);
  if (
    dashboardCardOrder.length !== validDashboardCardIds.size
    || dashboardCardOrder.some((id) => typeof id !== "string" || !validDashboardCardIds.has(id))
    || new Set(dashboardCardOrder).size !== dashboardCardOrder.length
  ) {
    throw new Error("Workspace dashboard order must contain each available card exactly once.");
  }
  const visibleDashboardCardIds = new Set(normalizedDashboardCardIds);
  const orderedDashboardCardIds = dashboardCardOrder.filter(
    (id): id is DashboardCardId => knownDashboardCardIds.has(id) && visibleDashboardCardIds.has(id),
  );
  return {
    version: 5,
    sections,
    hiddenModuleIds,
    moduleLabels,
    dashboardCardIds: orderedDashboardCardIds,
    dashboardCardOrder,
    customDashboardCards: normalizedCustomDashboardCards,
  };
}

export function workspaceNavigation(config: WorkspaceConfig) {
  return config.sections
    .filter((section) => !section.hidden)
    .map((section) => ({
      id: section.id,
      label: section.label,
      icon: section.icon,
      items: [...section.moduleIds, ...section.subsections.flatMap((subsection) => subsection.moduleIds)]
        .filter((id) => !config.hiddenModuleIds.includes(id))
        .map((id) => {
          const module = moduleById.get(id);
          if (!module) throw new Error(`Workspace module "${id}" is not registered.`);
          return {
            ...module,
            label: config.moduleLabels[id] ?? module.label,
          };
        }),
      subsections: section.subsections
        .map((subsection) => ({
          id: subsection.id,
          label: subsection.label,
          items: subsection.moduleIds
            .filter((id) => !config.hiddenModuleIds.includes(id))
            .map((id) => {
              const module = moduleById.get(id);
              if (!module) throw new Error(`Workspace module "${id}" is not registered.`);
              return {
                ...module,
                label: config.moduleLabels[id] ?? module.label,
              };
            }),
        }))
        .filter((subsection) => subsection.items.length > 0),
    }))
    .filter((section) => section.items.length > 0);
}
