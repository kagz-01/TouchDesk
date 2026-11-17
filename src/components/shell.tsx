import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  Briefcase,
  ChevronDown,
  ChevronLeft,
  ChevronsDown,
  ChevronsUp,
  ClipboardList,
  FileText,
  Gauge,
  Home,
  Layers,
  Menu,
  Moon,
  Package,
  PackageCheck,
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
  X,
  RotateCw,
} from "lucide-react";
import { RedirectToSignIn, UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { signOut } from "@/lib/auth/client";
import { getWorkspace, noteLogin, dashboard } from "@/lib/touchline/api";
import { usePasskeyPrompt, PasskeySetupBanner } from "@/components/passkey-prompt";
import { NetworkBanner } from "@/components/ui";
import type { Workspace } from "@/lib/touchline/types";

/** Classified navigation structure with collapsible dropdown groups */
type NavItem = {
  href: string;
  label: string;
  icon: typeof Gauge;
  badge?: string;
};

type NavGroup = {
  id: string;
  label: string;
  icon: typeof Gauge;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    id: "sales",
    label: "Sales & Pipeline",
    icon: FileText,
    items: [
      { href: "/quotes", label: "Quotations", icon: FileText },
      { href: "/clients", label: "Clients", icon: Users },
      { href: "/requests", label: "Requests", icon: ClipboardList },
    ],
  },
  {
    id: "cards",
    label: "Cards",
    icon: Layers,
    items: [
      { href: "/rate-cards", label: "Rate Cards", icon: Tag, badge: "Tariff" },
      { href: "/job-cards", label: "Job Cards", icon: Wrench, badge: "Workshop" },
    ],
  },
  {
    id: "operations",
    label: "Operations & Workshop",
    icon: Briefcase,
    items: [
      { href: "/jobs", label: "Jobs", icon: Briefcase },
      { href: "/deliveries", label: "Deliveries", icon: Truck },
      { href: "/catalog", label: "Catalog", icon: Package },
      { href: "/suppliers", label: "Suppliers", icon: PackageCheck },
    ],
  },
  {
    id: "finance",
    label: "Finance & Accounts",
    icon: Receipt,
    items: [
      { href: "/invoices", label: "Invoices", icon: Receipt },
      { href: "/payments", label: "Payments", icon: Wallet },
      { href: "/reports", label: "Reports", icon: Gauge },
    ],
  },
  {
    id: "company",
    label: "Company & Admin",
    icon: Shield,
    items: [
      { href: "/compliance", label: "Compliance", icon: Shield },
      { href: "/stamps", label: "Stamps & Authority", icon: Stamp },
      { href: "/settings", label: "Settings", icon: Settings },
      { href: "/guide", label: "Operations Guide", icon: ClipboardList },
    ],
  },
];

export function Splash() {
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="text-center">
        <img src="/brand/touchline-dark.png" alt="Touchline" className="theme-light-only mx-auto h-16 w-auto" />
        <img src="/brand/touchline-light.png" alt="Touchline" className="theme-dark-only mx-auto h-16 w-auto" />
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

  // If user signed out, reset cached workspace
  if (!user && globalWorkspace) {
    resetWorkspaceCache();
  }

  const [ws, setWs] = useState<Workspace | null>(() => globalWorkspace);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { showPasskeyPrompt, dismissPasskeyPrompt } = usePasskeyPrompt();
  const drawerRef = useRef<HTMLDivElement>(null);

  // Classified navigation accordion state — auto-expand group matching active path
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {
      sales: false,
      cards: false,
      operations: false,
      finance: false,
      company: false,
    };
    for (const group of NAV_GROUPS) {
      if (group.items.some((item) => path === item.href || (item.href !== "/" && path.startsWith(`${item.href}/`)))) {
        init[group.id] = true;
      }
    }
    return init;
  });

  // Keep active route's group expanded when navigating
  useEffect(() => {
    for (const group of NAV_GROUPS) {
      if (group.items.some((item) => path === item.href || (item.href !== "/" && path.startsWith(`${item.href}/`)))) {
        setOpenGroups((prev) => (prev[group.id] ? prev : { ...prev, [group.id]: true }));
      }
    }
  }, [path]);

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const collapseAll = () => setOpenGroups({});
  const revealAll = () => {
    const all: Record<string, boolean> = {};
    NAV_GROUPS.forEach((g) => {
      all[g.id] = true;
    });
    setOpenGroups(all);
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
    getWorkspace()
      .then((next) => {
        globalWorkspace = next;
        globalHasLoaded = true;
        globalWorkspaceUserId = user.id;
        if (!gone) setWs(next);
      })
      .catch((err: unknown) => {
        if (!gone && !globalWorkspace) {
          setError(err instanceof Error ? err.message : "Could not open Touchline");
        }
      });
    if (!sessionStorage.getItem("tl-login-noted")) {
      sessionStorage.setItem("tl-login-noted", "1");
      noteLogin().catch(() => undefined);
    }

    // Refresh global alarm count on boot for non-dashboard landing pages
    dashboard()
      .then((d) => {
        try {
          const dismissed = new Set(JSON.parse(sessionStorage.getItem("tl-dismissed-alarms") || "[]"));
          const active = (d.alarms || []).filter((a: any) => a.severity !== "info" && !dismissed.has(a.id)).length;
          setGlobalAlarmCount(active);
        } catch {
          // ignore
        }
      })
      .catch(() => undefined);

    return () => { gone = true; };
  }, [user?.id]);

  useEffect(() => {
    if (!ws) return;
    let timer = 0;
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        resetWorkspaceCache();
        signOut().catch(() => undefined);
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

      <div className="min-h-screen pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
        <div className="lg:grid lg:grid-cols-[240px_1fr]">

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
              "no-print fixed inset-y-0 left-0 z-40 w-64 bg-card border-r border-line transition-transform duration-300 flex flex-col",
              "lg:static lg:z-auto lg:w-auto lg:min-h-screen lg:translate-x-0",
              open ? "translate-x-0 shadow-2xl" : "-translate-x-full",
            ].join(" ")}
          >
            {/* Sidebar header */}
            <div className="flex items-center justify-between px-4 py-5 shrink-0">
              <div>
                <img src="/brand/touchline-dark.png" alt="Touchline" className="theme-light-only h-10 w-auto" />
                <img src="/brand/touchline-light.png" alt="Touchline" className="theme-dark-only h-10 w-auto" />
                <p className="mt-1 text-xs text-muted">
                  {ws?.role === "boss" ? "Boss" : ws?.role === "admin" ? "Admin" : "Viewer"}
                </p>
              </div>
              <button
                type="button"
                className="lg:hidden grid h-9 w-9 place-items-center rounded-xl border border-line text-muted hover:text-ink transition"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Nav links with classified dropdown groups */}
            <nav className="flex-1 overflow-y-auto px-3 pb-6 space-y-1.5">
              {/* Dashboard top-level link */}
              <Link
                to="/"
                onClick={() => setOpen(false)}
                aria-current={path === "/" ? "page" : undefined}
                className={[
                  "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors",
                  path === "/"
                    ? "bg-action text-on-action shadow-2xs"
                    : "text-ink hover:bg-paper",
                ].join(" ")}
              >
                <Gauge className="size-4 shrink-0" aria-hidden="true" />
                <span>Dashboard</span>
              </Link>

              {/* Menu Controls: Collapse all & Reveal all */}
              <div className="flex items-center justify-between px-2.5 py-1 text-2xs text-muted border-t border-line/40">
                <span className="font-semibold uppercase tracking-wider text-[10px] text-muted/70">Sections</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={collapseAll}
                    title="Collapse all sections"
                    className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-2xs font-semibold text-muted hover:text-ink hover:bg-paper transition-colors"
                  >
                    <ChevronsUp className="size-3" />
                    <span>Collapse</span>
                  </button>
                  <span className="text-line">·</span>
                  <button
                    type="button"
                    onClick={revealAll}
                    title="Reveal all sections"
                    className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-2xs font-semibold text-muted hover:text-ink hover:bg-paper transition-colors"
                  >
                    <ChevronsDown className="size-3" />
                    <span>Reveal</span>
                  </button>
                </div>
              </div>

              {/* Classified Navigation Groups with Dropdown Accordions */}
              <div className="space-y-1 pt-0.5 border-t border-line/40">
                {NAV_GROUPS.map((group) => {
                  const isGroupOpen = !!openGroups[group.id];
                  const hasActiveChild = group.items.some(
                    (item) => path === item.href || (item.href !== "/" && path.startsWith(`${item.href}/`))
                  );
                  const GroupIcon = group.icon;

                  return (
                    <div key={group.id} className="rounded-xl transition-all">
                      <button
                        type="button"
                        onClick={() => toggleGroup(group.id)}
                        className={[
                          "w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold transition-colors select-none",
                          hasActiveChild && !isGroupOpen
                            ? "bg-action/10 text-action border border-action/30"
                            : "text-muted hover:text-ink hover:bg-paper/80",
                        ].join(" ")}
                      >
                        <div className="flex items-center gap-2.5">
                          <GroupIcon
                            className={`size-4 shrink-0 transition-colors ${hasActiveChild ? "text-action" : "text-muted"}`}
                            aria-hidden="true"
                          />
                          <span className={hasActiveChild ? "text-action font-bold" : "text-ink font-semibold"}>
                            {group.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-full bg-paper border border-line px-1.5 py-0.2 text-[10px] font-mono text-muted">
                            {group.items.length}
                          </span>
                          <ChevronDown
                            className={`size-3.5 transition-transform duration-200 ${
                              isGroupOpen ? "rotate-0 text-action" : "-rotate-90 text-muted"
                            }`}
                            aria-hidden="true"
                          />
                        </div>
                      </button>

                      {isGroupOpen && (
                        <div className="ml-3 pl-2.5 border-l-2 border-line/70 space-y-0.5 pt-1 pb-1">
                          {group.items.map((item) => {
                            const active =
                              path === item.href || (item.href !== "/" && path.startsWith(`${item.href}/`));
                            const ItemIcon = item.icon;
                            return (
                              <Link
                                key={item.href}
                                to={item.href}
                                onClick={() => setOpen(false)}
                                aria-current={active ? "page" : undefined}
                                className={[
                                  "flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors",
                                  active
                                    ? "bg-action text-on-action font-bold shadow-2xs"
                                    : "text-ink hover:bg-paper font-medium",
                                ].join(" ")}
                              >
                                <div className="flex items-center gap-2.5">
                                  <ItemIcon
                                    className={`size-3.5 shrink-0 ${active ? "text-on-action" : "text-muted"}`}
                                    aria-hidden="true"
                                  />
                                  <span>{item.label}</span>
                                </div>
                                {item.badge && (
                                  <span
                                    className={`rounded px-1.5 py-0.2 text-[9px] uppercase tracking-wider font-mono font-bold ${
                                      active
                                        ? "bg-on-action/20 text-on-action"
                                        : "bg-paper border border-line text-muted"
                                    }`}
                                  >
                                    {item.badge}
                                  </span>
                                )}
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </nav>

            {/* Drawer footer with Hide Menu button */}
            <div className="p-3 border-t border-line shrink-0 lg:hidden">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-line bg-paper/60 text-xs font-semibold text-muted hover:text-ink hover:border-action/40 transition-colors"
              >
                <ChevronLeft className="size-4" />
                <span>Hide Menu</span>
              </button>
            </div>
          </aside>

          {/* ── Main content ── */}
          <div>
            <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-paper/95 px-4 py-3 backdrop-blur">
              <button
                type="button"
                className="grid h-11 w-11 place-items-center rounded-xl border border-line lg:hidden"
                onClick={() => setOpen((v) => !v)}
                aria-label="Open menu"
                aria-expanded={open}
                aria-controls="main-nav"
              >
                <Menu className="size-5" />
              </button>
              <p className="font-display text-sm font-semibold tracking-wide">{ws?.company.tradingName ?? "Touchline"}</p>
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
              ["/quotes",     "Quotes",   FileText],
              ["/rate-cards", "Cards",    Layers],
              ["/jobs",       "Jobs",     Briefcase],
              ["/invoices",   "Invoices", Receipt],
            ] as const
          ).map(([href, label, Icon]) => {
            const active =
              href === "/"
                ? path === "/"
                : href === "/rate-cards"
                ? path.startsWith("/rate-cards") || path.startsWith("/job-cards")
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
