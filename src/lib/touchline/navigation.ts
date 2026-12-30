import type { Permission } from "./permissions.ts";

type NavigableItem = { href: string; accessGroup?: string; requiresManageForms?: boolean };
type NavigableSubsection<TItem extends NavigableItem> = { id: string; label: string; items: TItem[] };
type NavigableGroup<TItem extends NavigableItem> = {
  id: string;
  items: TItem[];
  subsections?: NavigableSubsection<TItem>[];
};
type Permissions = Partial<Record<Permission, boolean>>;

export function navigationItemMatchesLocation(
  href: string,
  pathname: string,
  search: Record<string, unknown>,
  excludedSearchKeys: readonly string[] = [],
): boolean {
  const target = new URL(href, "https://touchdesk.local");
  const pathMatches = target.pathname === pathname
    || (target.pathname !== "/" && pathname.startsWith(`${target.pathname}/`));
  if (!pathMatches) return false;

  const expectedParams = [...target.searchParams.entries()];
  if (!expectedParams.every(([key, value]) => search[key] === value)) return false;

  return !excludedSearchKeys.some((key) => search[key] !== undefined);
}

const OPERATIONS_ROLE_PATHS = new Set(["/jobs", "/job-cards", "/deliveries", "/catalog"]);
const VIEWER_PATHS = new Set([
  "/jobs",
  "/job-cards",
  "/deliveries",
  "/catalog",
  "/compliance",
  "/guide",
  "/forms",
  "/custom-forms",
]);

export function hideUnavailableCustomFormNavigation<
  TItem extends NavigableItem,
  TGroup extends NavigableGroup<TItem>,
>(
  groups: TGroup[],
  hasPublishedCustomForms: boolean,
): (Omit<TGroup, "items"> & { items: TItem[] })[] {
  return groups
    .map((group) => {
      const items = group.items.filter((item) =>
        item.href !== "/custom-forms" || hasPublishedCustomForms,
      );
      const visibleHrefs = new Set(items.map((item) => item.href));
      const subsections = group.subsections?.map((subsection) => ({
        ...subsection,
        items: subsection.items.filter((item) => visibleHrefs.has(item.href)),
      })).filter((subsection) => subsection.items.length > 0);
      return {
        ...group,
        items,
        ...(group.subsections ? { subsections } : {}),
      };
    })
    .filter((group) => group.items.length > 0);
}

export function visibleNavigationGroups<TItem extends NavigableItem, TGroup extends NavigableGroup<TItem>>(
  groups: TGroup[],
  role: string | undefined,
  permissions: Permissions,
): TGroup[] {
  const isCustomRole = role !== undefined
    && !["boss", "admin", "sales", "operations", "finance", "viewer"].includes(role);

  return groups.flatMap((group) => {
    const accessGroup = (item: TItem) => item.accessGroup ?? group.id;
    let items: TItem[];
    if (role === "sales") {
      items = group.items.filter((item) =>
        accessGroup(item) === "sales"
          || (accessGroup(item) === "forms" && permissions.viewForms === true),
      );
    } else if (role === "operations") {
      items = group.items.filter((item) =>
        (accessGroup(item) === "forms" && permissions.viewForms === true)
          || (accessGroup(item) === "operations" && OPERATIONS_ROLE_PATHS.has(item.href)),
      );
    } else if (role === "finance") {
      items = group.items.filter((item) =>
        (accessGroup(item) === "forms" && permissions.viewForms === true)
          || accessGroup(item) === "finance"
          || (accessGroup(item) === "company" && item.href === "/settings" && permissions.viewAudit === true),
      );
    } else if (role === "viewer") {
      items = group.items.filter((item) =>
        VIEWER_PATHS.has(new URL(item.href, "https://touchdesk.local").pathname),
      );
    } else if (isCustomRole) {
      items = group.items.filter((item) => {
        const path = new URL(item.href, "https://touchdesk.local").pathname;
        const itemGroup = accessGroup(item);
        if (itemGroup === "forms") {
          return permissions.viewForms === true;
        }
        if (itemGroup === "sales") {
          return item.href === "/requests"
            ? permissions.viewRequests === true
            : permissions.viewCommercialPricing === true;
        }
        if (itemGroup === "operations") return permissions.viewOperations === true;
        if (itemGroup === "finance") return permissions.viewFinancials === true;
        if (itemGroup !== "company") return false;
        if (path === "/compliance" || path === "/guide") return permissions.viewOperations === true;
        if (path === "/settings") {
          return permissions.manageCompany === true
            || permissions.manageWorkspace === true
            || permissions.manageTeam === true
            || permissions.viewAudit === true;
        }
        return permissions.manageCompany === true;
      });
    } else if (!permissions.viewFinancials) {
      items = group.items.filter((item) =>
        !["/quotes", "/rate-cards", "/invoices", "/payments", "/reports"].includes(item.href),
      );
    } else {
      items = group.items;
    }

    items = items.filter((item) => !item.requiresManageForms || permissions.manageForms === true);
    if (items.length === 0) return [];
    const visibleHrefs = new Set(items.map((item) => item.href));
    const subsections = group.subsections?.map((subsection) => ({
      ...subsection,
      items: subsection.items.filter((item) => visibleHrefs.has(item.href)),
    })).filter((subsection) => subsection.items.length > 0);
    return [{
      ...group,
      items,
      ...(group.subsections ? { subsections } : {}),
    }];
  });
}
