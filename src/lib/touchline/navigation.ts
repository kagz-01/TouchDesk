import type { Permission } from "./permissions.ts";

type NavigableItem = { href: string };
type NavigableGroup<TItem extends NavigableItem> = { id: string; items: TItem[] };
type Permissions = Partial<Record<Permission, boolean>>;

const OPERATIONS_ROLE_PATHS = new Set(["/jobs", "/job-cards", "/deliveries", "/catalog"]);
const VIEWER_PATHS = new Set([
  "/jobs",
  "/job-cards",
  "/deliveries",
  "/catalog",
  "/compliance",
  "/guide",
  "/forms",
]);

export function visibleNavigationGroups<TItem extends NavigableItem, TGroup extends NavigableGroup<TItem>>(
  groups: TGroup[],
  role: string | undefined,
  permissions: Permissions,
): TGroup[] {
  const isCustomRole = role !== undefined
    && !["boss", "admin", "sales", "operations", "finance", "viewer"].includes(role);

  return groups.flatMap((group) => {
    let items = group.items;
    if (role === "sales") {
      items = group.id === "sales" ? items : group.id === "forms" && permissions.viewForms ? items : [];
    } else if (role === "operations") {
      items = group.id === "forms" && permissions.viewForms
        ? items
        : group.id === "operations"
        ? items.filter((item) => OPERATIONS_ROLE_PATHS.has(item.href))
        : [];
    } else if (role === "finance") {
      items = group.id === "forms" && permissions.viewForms
        ? items
        : group.id === "finance"
        ? items
        : group.id === "company" && permissions.viewAudit
          ? items.filter((item) => item.href === "/settings")
          : [];
    } else if (role === "viewer") {
      items = items.filter((item) => VIEWER_PATHS.has(item.href));
    } else if (isCustomRole) {
      if (group.id === "forms" && !permissions.viewForms) items = [];
      if (group.id === "sales") {
        items = items.filter((item) =>
          item.href === "/requests"
            ? permissions.viewRequests === true
            : permissions.viewCommercialPricing === true,
        );
      }
      if (group.id === "operations" && !permissions.viewOperations) items = [];
      if (group.id === "finance" && !permissions.viewFinancials) items = [];
      if (group.id === "company") {
        items = items.filter((item) => {
          if (item.href === "/compliance" || item.href === "/guide") return permissions.viewOperations === true;
          if (item.href === "/settings") {
            return permissions.manageCompany === true
              || permissions.manageTeam === true
              || permissions.viewAudit === true;
          }
          return permissions.manageCompany === true;
        });
      }
    } else if (!permissions.viewFinancials) {
      items = items.filter((item) =>
        !["/quotes", "/rate-cards", "/invoices", "/payments", "/reports"].includes(item.href),
      );
    }

    return items.length > 0 ? [{ ...group, items }] : [];
  });
}
