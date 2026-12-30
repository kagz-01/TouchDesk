import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Activity,
  Bell,
  Briefcase,
  Building,
  ChevronRight,
  ClipboardList,
  FileText,
  Gauge,
  Home,
  Moon,
  Package,
  PackageCheck,
  PanelLeft,
  PanelLeftClose,
  Receipt,
  Settings,
  Shield,
  Stamp,
  Sun,
  Tag,
  Truck,
  Users,
  Wallet,
  Wrench,
  RotateCw,
} from "lucide-react";
import { RedirectToSignIn, UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { signOut } from "@/lib/auth/client";
import { getWorkspace, noteLogin, dashboard, selectCompanyMembership } from "@/lib/touchline/api";
import { usePasskeyPrompt, PasskeySetupBanner } from "@/components/passkey-prompt";
import { NetworkBanner, Spinner } from "@/components/ui";
import {
  type Workspace,
} from "@/lib/touchline/types";
import {
  defaultWorkspaceConfig,
  workspaceNavigation,
} from "@/lib/touchline/workspace-config";
import {
  hideUnavailableCustomFormNavigation,
  navigationItemMatchesLocation,
  visibleNavigationGroups,
} from "@/lib/touchline/navigation";
import { toast } from "sonner";
import { notifyNewAlarms } from "@/lib/touchline/browser-notifications";

/** Classified navigation structure with collapsible dropdown groups */
type NavItem = {
  href: string;
  label: string;
  icon: typeof Gauge;
  accessGroup: string;
  badge?: string;
  excludeSearch?: string[];
  requiresManageForms?: boolean;
};

type NavGroup = {
  id: string;
  label: string;
  icon: typeof Gauge;
  items: NavItem[];
  subsections: {
    id: string;
    label: string;
    items: NavItem[];
  }[];
};

const NAV_ICONS = {
  Activity,
  Briefcase,
  Building,
  ClipboardList,
  FileText,
  Gauge,
  Package,
  PackageCheck,
  Receipt,
  RotateCw,
  Settings,
  Shield,
  Stamp,
  Tag,
  Truck,
  Users,
  Wallet,
  Wrench,
} as const;

function navigationGroups(
  config: Workspace["workspaceConfig"] | undefined,
  hasPublishedCustomForms: boolean,
): NavGroup[] {
  const toNavItem = (item: ReturnType<typeof workspaceNavigation>[number]["items"][number]): NavItem => ({
    href: item.href,
    label: item.label,
    icon: NAV_ICONS[item.icon as keyof typeof NAV_ICONS],
    accessGroup: item.accessGroup,
    excludeSearch: "excludeSearch" in item ? [...item.excludeSearch] : undefined,
    requiresManageForms: "requiresManageForms" in item ? item.requiresManageForms : false,
  });
  return hideUnavailableCustomFormNavigation(
    workspaceNavigation(config ?? defaultWorkspaceConfig()).map((section) => ({
      id: section.id,
      label: section.label,
      icon: NAV_ICONS[section.icon],
      items: section.items.map(toNavItem),
      subsections: section.subsections.map((subsection) => ({
        id: subsection.id,
        label: subsection.label,
        items: subsection.items.map(toNavItem),
      })),
    })),
    hasPublishedCustomForms,
  );
}

export function Splash() {
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="text-center">
        <img src="/brand/touchline-dark.png" alt="Touchline" className="theme-light-only mx-auto h-16 w-auto" />
        <img src="/brand/touchline-light.png" alt="Touchline" className="theme-dark-only mx-auto h-16 w-auto" />
        <div
          role="status"
          aria-live="polite"
          className="mt-4 flex items-center justify-center gap-2 text-sm text-muted"
        >
          <Spinner className="size-4 text-action" />
          <span>Preparing your TouchDesk workspace…</span>
        </div>
      </div>
    </main>
  );
}

// Global workspace cache across route changes so navigating never flickers the splash screen
let globalWorkspace: Workspace | null = null;
let globalHasLoaded = false;
let globalWorkspaceUserId: string | null = null;

// ─── Global alarm count (set by DashboardPage, consumed by Shell header) ─────
let globalAlarmCount = 0;
const alarmListeners: Array<(n: number) => void> = [];
export function setGlobalAlarmCount(n: number) {
  globalAlarmCount = n;
  alarmListeners.forEach((cb) => cb(n));
}
function useGlobalAlarmCount() {
  const [count, setCount] = useState(globalAlarmCount);
  useEffect(() => {
    alarmListeners.push(setCount);
    return () => {
      const idx = alarmListeners.indexOf(setCount);
      if (idx >= 0) alarmListeners.splice(idx, 1);
    };
  }, []);
  return count;
}

export function resetWorkspaceCache() {
  globalWorkspace = null;
  globalHasLoaded = false;
  globalWorkspaceUserId = null;
}

export function Shell({ children }: { children: ReactNode }) {
  const { user, isPending } = useCurrentUserState();
  const alarmCount = useGlobalAlarmCount();

  // A null user while the session is pending is not a confirmed sign-out.
  if (!user && !isPending && globalWorkspace) {
    resetWorkspaceCache();
  }

  const [ws, setWs] = useState<Workspace | null>(() => globalWorkspace);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("tl-sidebar-collapsed") === "1";
  });
  const path = useRouterState({ select: (s) => s.location.pathname });
  const search = useRouterState({ select: (s) => s.location.search });
  const role = ws?.role;
  const navGroups = useMemo(
    () => navigationGroups(ws?.workspaceConfig, ws?.hasPublishedCustomForms === true),
    [ws?.workspaceConfig, ws?.hasPublishedCustomForms],
  );
  const visibleNavGroups = visibleNavigationGroups(navGroups, role, ws?.effectivePermissions ?? {});
  const { showPasskeyPrompt, dismissPasskeyPrompt } = usePasskeyPrompt();
  const drawerRef = useRef<HTMLDivElement>(null);

  const handleCollapseSidebar = () => {
    setOpen(false);
    setDesktopCollapsed(true);
    localStorage.setItem("tl-sidebar-collapsed", "1");
  };

  const handleExpandSidebar = () => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
      setDesktopCollapsed(false);
      localStorage.setItem("tl-sidebar-collapsed", "0");
    } else {
      setOpen(true);
    }
  };

  // Classified navigation accordion state — auto-expand group matching active path
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const group of navGroups) {
      if (group.items.some((item) =>
        navigationItemMatchesLocation(item.href, path, search, item.excludeSearch),
      )) {
        init[group.id] = true;
      }
    }
    return init;
  });

  // Keep active route's group expanded when navigating
  useEffect(() => {
    for (const group of navGroups) {
      if (group.items.some((item) =>
        navigationItemMatchesLocation(item.href, path, search, item.excludeSearch),
      )) {
        setOpenGroups((prev) => (prev[group.id] ? prev : { ...prev, [group.id]: true }));
      }
    }
  }, [path, search, navGroups]);

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const renderNavItem = (item: NavItem) => {
    const active = navigationItemMatchesLocation(item.href, path, search, item.excludeSearch);
    const ItemIcon = item.icon;
    return (
      <Link
        key={item.href}
        to={item.href}
        onClick={() => setOpen(false)}
        aria-current={active ? "page" : undefined}
        className={[
          "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors select-none",
          active
            ? "bg-action text-on-action font-bold shadow-2xs"
            : "text-muted hover:text-ink hover:bg-paper/70 font-medium",
        ].join(" ")}
      >
        <ItemIcon
          className={`size-3.5 shrink-0 ${active ? "text-on-action" : "text-muted/80"}`}
          aria-hidden="true"
        />
        <span className="truncate">{item.label}</span>
      </Link>
    );
  };

  // Close drawer on route change
  useEffect(() => {
    setOpen(false);
  }, [path]);

  // Trap focus inside drawer when open (accessibility)
  useEffect(() => {
    if (!open) return;
    const el = drawerRef.current;
    if (!el) return;
    const focusable = el.querySelectorAll<HTMLElement>(
      'a, button, [tabindex]:not([tabindex="-1"])'
    );
    focusable[0]?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open]);

  useEffect(() => {
    if (!user?.id) return;

    // Invalidate if different user logged in
    if (globalWorkspaceUserId && globalWorkspaceUserId !== user.id) {
      globalWorkspace = null;
      globalHasLoaded = false;
      setWs(null);
    }

    let gone = false;
    if (!sessionStorage.getItem("tl-login-noted")) {
      sessionStorage.setItem("tl-login-noted", "1");
      noteLogin().catch(() => undefined);
    }

    let alarmTimer: number | undefined;
    const refreshAlarms = (email: string, companyId: string) => {
      dashboard()
        .then((d) => {
          if (gone) return;
          try {
            const dismissed = new Set(
              JSON.parse(sessionStorage.getItem("tl-dismissed-alarms") || "[]") as string[],
            );
            const active = d.alarms.filter((alarm) => alarm.severity !== "info" && !dismissed.has(alarm.id)).length;
            setGlobalAlarmCount(active);
          } catch {
            // Existing alarm-count storage is best-effort.
          }
          void notifyNewAlarms({ email, companyId }, d.alarms).catch((notificationError: unknown) => {
            console.error(
              "Could not deliver a TouchDesk notification:",
              notificationError instanceof Error ? notificationError.message : notificationError,
            );
          });
        })
        .catch((refreshError: unknown) => {
          console.error(
            "Could not refresh TouchDesk alerts:",
            refreshError instanceof Error ? refreshError.message : refreshError,
          );
        });
    };

    getWorkspace()
      .then((next) => {
        if (gone) return;
        globalWorkspace = next;
        globalHasLoaded = true;
        globalWorkspaceUserId = user.id;
        setWs(next);
        refreshAlarms(next.email, next.activeCompanyId);
        alarmTimer = window.setInterval(
          () => refreshAlarms(next.email, next.activeCompanyId),
          5 * 60 * 1000,
        );
      })
      .catch((err: unknown) => {
        if (!gone && !globalWorkspace) {
          setError(err instanceof Error ? err.message : "Could not open Touchline");
        }
      });

    return () => {
      gone = true;
      if (alarmTimer !== undefined) window.clearInterval(alarmTimer);
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    let gone = false;
    const refreshWorkspace = () => {
      getWorkspace()
        .then((next) => {
          if (gone) return;
          globalWorkspace = next;
          globalWorkspaceUserId = user.id;
          globalHasLoaded = true;
          setWs(next);
          setError("");
        })
        .catch((refreshError: unknown) => {
          if (!gone) setError(refreshError instanceof Error ? refreshError.message : "Could not refresh workspace settings.");
        });
    };
    window.addEventListener("touchdesk:workspace-config-updated", refreshWorkspace);
    return () => {
      gone = true;
      window.removeEventListener("touchdesk:workspace-config-updated", refreshWorkspace);
    };
  }, [user?.id]);

  useEffect(() => {
    if (!ws) return;
    let timer = 0;
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        resetWorkspaceCache();
        signOut().catch((err: unknown) => {
          toast.error(
            err instanceof Error
              ? err.message
              : "Automatic sign-out failed. Please sign out manually.",
          );
        });
      }, ws.company.sessionIdleMinutes * 60 * 1000);
    };
    reset();
    const events = ["pointerdown", "keydown"] as const;
    events.forEach((event) => window.addEventListener(event, reset));
    return () => {
      window.clearTimeout(timer);
      events.forEach((event) => window.removeEventListener(event, reset));
    };
  }, [ws]);

  // Only show splash on the very first app boot, NEVER on subsequent page navigations
  const isInitialBoot = !globalHasLoaded;
  if (isInitialBoot && (isPending || (user && !ws && !error))) return <Splash />;
  if (!user && !isPending) return <RedirectToSignIn />;
  if (error && !ws) {
    return (
      <main className="grid min-h-screen place-items-center px-6">
        <div className="max-w-md text-center">
          <h1 className="font-display text-2xl font-bold">Touchline</h1>
          <p className="mt-3 text-muted">{error}</p>
          <div className="mt-4 flex justify-center"><UserButton /></div>
        </div>
      </main>
    );
  }

  const toggleTheme = () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("tl-theme", next);
  };

  return (
    <>
      {/* Global network offline banner */}
      <NetworkBanner />

      <div className="print-shell-root min-h-screen pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
        <div className={desktopCollapsed ? "print-shell-grid min-w-0" : "print-shell-grid lg:grid lg:grid-cols-[280px_1fr] lg:items-start"}>

          {/* ── Mobile drawer backdrop ── */}
          {open && (
            <div
              className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm lg:hidden"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
          )}

          {/* ── Sidebar ── */}
          <aside
            ref={drawerRef}
            role="navigation"
            aria-label="Main navigation"
            className={[
              "no-print fixed inset-y-0 left-0 z-40 w-72 sm:w-80 bg-card border-r border-line transition-transform duration-300 flex flex-col",
              desktopCollapsed
                ? "lg:hidden"
                : "lg:inset-auto lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-auto lg:translate-x-0",
              open ? "translate-x-0 shadow-2xl" : "-translate-x-full",
            ].join(" ")}
          >
            {/* Sidebar header */}
            <div className="flex items-center justify-between px-5 py-4 shrink-0 border-b border-line/40">
              <div>
                <img src="/brand/touchline-dark.png" alt="Touchline" className="theme-light-only h-9 w-auto" />
                <img src="/brand/touchline-light.png" alt="Touchline" className="theme-dark-only h-9 w-auto" />
                <p className="mt-1 text-xs font-semibold text-muted">
                  {ws?.role === "boss" ? "Boss" : ws?.role === "admin" ? "Admin" : "Viewer"}
                </p>
              </div>
              <button
                type="button"
                className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-paper/60 text-muted hover:text-ink hover:border-action/40 transition-colors shadow-2xs"
                onClick={handleCollapseSidebar}
                aria-label="Collapse menu"
                title="Collapse menu"
              >
                <PanelLeftClose className="size-5" />
              </button>
            </div>

            {/* Nav links with classified dropdown groups */}
            <nav className="flex-1 overflow-y-auto px-3.5 pb-6 space-y-2">
              {/* Dashboard top-level link */}
              <Link
                to="/"
                onClick={() => setOpen(false)}
                aria-current={path === "/" ? "page" : undefined}
                className={[
                  "flex items-center gap-3.5 rounded-xl px-4 py-3 text-[15px] font-bold transition-colors",
                  path === "/"
                    ? "bg-action text-on-action shadow-xs"
                    : "text-ink hover:bg-paper/80",
                ].join(" ")}
              >
                <Gauge className="size-5 shrink-0" aria-hidden="true" />
                <span>Dashboard</span>
              </Link>

              {/* Classified Navigation Groups with Dropdown Accordions */}
              <div className="space-y-1 pt-1 border-t border-line/40">
                {visibleNavGroups.map((group) => {
                  const isGroupOpen = !!openGroups[group.id];
                  const hasActiveChild = group.items.some((item) =>
                    navigationItemMatchesLocation(item.href, path, search, item.excludeSearch),
                  );
                  const subsectionHrefs = new Set(
                    group.subsections.flatMap((subsection) =>
                      subsection.items.map((item) => item.href),
                    ),
                  );
                  const directItems = group.items.filter((item) => !subsectionHrefs.has(item.href));
                  const visibleSubsections = group.subsections.map((subsection) => ({
                    ...subsection,
                    items: subsection.items.filter((item) =>
                      group.items.some((visibleItem) => visibleItem.href === item.href),
                    ),
                  })).filter((subsection) => subsection.items.length > 0);
                  const GroupIcon = group.icon;

                  return (
                    <div key={group.id} className="rounded-xl transition-all">
                      <button
                        type="button"
                        onClick={() => toggleGroup(group.id)}
                        className={[
                          "w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-[14px] transition-colors select-none",
                          hasActiveChild && !isGroupOpen
                            ? "bg-action/10 text-action border border-action/30 font-bold"
                            : "text-muted hover:text-ink hover:bg-paper/80 font-semibold",
                        ].join(" ")}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1 text-left">
                          <GroupIcon
                            className={`size-4.5 shrink-0 transition-colors ${hasActiveChild ? "text-action" : "text-muted"}`}
                            aria-hidden="true"
                          />
                          <span className={`truncate text-left ${hasActiveChild ? "text-action font-bold" : "text-ink font-semibold"}`}>
                            {group.label}
                          </span>
                        </div>
                        <ChevronRight
                          className={`size-4 shrink-0 transition-transform duration-200 ${
                            isGroupOpen ? "rotate-90 text-action" : "text-muted/60"
                          }`}
                          aria-hidden="true"
                        />
                      </button>

                      {isGroupOpen && (
                        <div className="relative ml-4 pl-3.5 border-l border-line/60 space-y-0.5 pt-1 pb-1 animate-in fade-in-50 slide-in-from-top-1 duration-150">
                          {directItems.map(renderNavItem)}
                          {visibleSubsections.map((subsection) => (
                            <div key={subsection.id} className="pt-2">
                              <p className="truncate px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                                {subsection.label}
                              </p>
                              <div className="grid gap-0.5">{subsection.items.map(renderNavItem)}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </nav>
          </aside>

          {/* ── Main content ── */}
          <div className="print-shell-main min-w-0">
            <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-paper/95 px-4 py-3 backdrop-blur">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  className={[
                    "grid h-10 w-10 place-items-center rounded-xl border border-line bg-paper/60 text-muted hover:text-ink hover:border-action/40 transition-colors",
                    desktopCollapsed ? "flex" : "lg:hidden",
                  ].join(" ")}
                  onClick={handleExpandSidebar}
                  aria-label="Open navigation menu"
                  title="Open navigation menu"
                  aria-expanded={open || !desktopCollapsed}
                  aria-controls="main-nav"
                >
                  <PanelLeft className="size-5" />
                </button>
                {ws && ws.memberships.length > 1 ? (
                  <select
                    aria-label="Active company"
                    value={ws.activeCompanyId}
                    onChange={(event) => {
                      const companyId = event.target.value;
                      void selectCompanyMembership({ data: companyId })
                        .then((next) => {
                          globalWorkspace = next;
                          setWs(next);
                          window.location.assign("/");
                        })
                        .catch((err: unknown) => {
                          toast.error(err instanceof Error ? err.message : "Could not switch company");
                        });
                    }}
                    className="max-w-48 rounded-lg border border-line bg-paper px-2 py-1 text-sm font-semibold text-ink"
                  >
                    {ws.memberships.map((membership) => (
                      <option key={membership.companyId} value={membership.companyId}>
                        {membership.companyName}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="font-display text-sm font-semibold tracking-wide">{ws?.company.tradingName ?? "Touchline"}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {/* Alarm bell — links to dashboard alarm center */}
                <Link
                  to="/"
                  aria-label={alarmCount > 0 ? `${alarmCount} active alarm${alarmCount > 1 ? "s" : ""}` : "No active alarms"}
                  title={alarmCount > 0 ? `${alarmCount} alarm${alarmCount > 1 ? "s" : ""} require attention` : "All clear"}
                  className="relative grid h-11 w-11 place-items-center rounded-xl border border-line transition hover:border-action/40"
                >
                  <Bell
                    className={`size-4 transition-colors ${alarmCount > 0 ? "text-rose-600 animate-pulse" : "text-muted"}`}
                    aria-hidden="true"
                  />
                  {alarmCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-black text-white">
                      {alarmCount > 99 ? "99+" : alarmCount}
                    </span>
                  )}
                </Link>
                <button
                  type="button"
                  className="grid h-11 w-11 place-items-center rounded-xl border border-line"
                  onClick={toggleTheme}
                  aria-label="Toggle colour mode"
                >
                  <Sun className="theme-dark-only size-4" aria-hidden="true" />
                  <Moon className="theme-light-only size-4" aria-hidden="true" />
                </button>
                <UserButton />
              </div>
            </header>

            {showPasskeyPrompt ? (
              <div className="pt-4 px-4 sm:px-6">
                <PasskeySetupBanner onDismiss={dismissPasskeyPrompt} />
              </div>
            ) : null}

            {/* Page content — animate in on mount */}
            <div className="px-4 py-5 sm:px-6 animate-in fade-in duration-200">
              {children}
            </div>
          </div>
        </div>

        {/* ── Bottom tab bar (mobile only) ── */}
        <nav
          id="mobile-tabs"
          aria-label="Quick navigation"
          className="no-print fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-card/95 backdrop-blur lg:hidden"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          {(
            [
              ["/",           "Home",     Home],
              ["/clients",    "Clients",  Users],
              ["/quotes",     "Quotes",   FileText],
              ["/jobs",       "Jobs",     Briefcase],
              ["/invoices",   "Invoices", Receipt],
            ] as const
          ).map(([href, label, Icon]) => {
            const active =
              href === "/"
                ? path === "/"
                : path.startsWith(href);
            return (
              <Link
                key={href}
                to={href}
                aria-current={active ? "page" : undefined}
                className={[
                  "flex flex-col items-center justify-center gap-0.5 min-h-16 py-1 text-[11px] font-medium transition-colors relative",
                  active ? "text-action font-bold" : "text-muted hover:text-ink",
                ].join(" ")}
              >
                {/* Active indicator dot */}
                {active && (
                  <span className="absolute top-1.5 h-1 w-5 rounded-full bg-action" aria-hidden="true" />
                )}
                <Icon
                  className={`size-5 mt-1 transition-colors ${active ? "text-action" : "text-muted"}`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}

export function PageTitle({
  title,
  children,
  onRefresh,
}: {
  title: string;
  children?: ReactNode;
  onRefresh?: () => void | Promise<void>;
}) {
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    if (!onRefresh || refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setTimeout(() => setRefreshing(false), 400);
    }
  };

  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
      <div className="flex items-center gap-2">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-balance sm:text-3xl">{title}</h1>
        {onRefresh && (
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="flex size-9 items-center justify-center rounded-xl border border-line text-muted hover:text-ink hover:border-action/40 transition active:scale-95"
            aria-label={`Refresh ${title}`}
            title="Refresh list"
          >
            <RotateCw className={`size-4 ${refreshing ? "animate-spin text-action" : ""}`} />
          </button>
        )}
      </div>
      {children && (
        <div className="flex flex-wrap gap-2">{children}</div>
      )}
    </div>
  );
}
