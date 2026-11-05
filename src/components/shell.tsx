import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Briefcase, Home, Menu, Moon, PlusCircle, Receipt, Sun, Users } from "lucide-react";
import { RedirectToSignIn, UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { signOut } from "@/lib/auth/client";
import { getWorkspace, noteLogin } from "@/lib/touchline/api";
import { usePasskeyPrompt, PasskeySetupBanner } from "@/components/passkey-prompt";
import type { Workspace } from "@/lib/touchline/types";

const LINKS = [
  ["/", "Dashboard"],
  ["/requests", "Requests"],
  ["/clients", "Clients"],
  ["/quotes", "Quotations"],
  ["/jobs", "Jobs"],
  ["/deliveries", "Deliveries"],
  ["/invoices", "Invoices"],
  ["/payments", "Payments"],
  ["/catalog", "Catalog"],
  ["/suppliers", "Suppliers"],
  ["/reports", "Reports"],
  ["/compliance", "Compliance"],
  ["/stamps", "Stamps"],
  ["/settings", "Settings"],
  ["/guide", "Guide"],
] as const;

export function Splash() {
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="text-center">
        <img src="/brand/touchline-dark.png" alt="Touchline" className="theme-light-only mx-auto h-16 w-auto" />
        <img src="/brand/touchline-light.png" alt="Touchline" className="theme-dark-only mx-auto h-16 w-auto" />
        <p className="mt-4 font-display text-sm tracking-[0.3em] text-muted">YOUR IMAGE . YOUR SUCCESS</p>
      </div>
    </main>
  );
}

// Global workspace cache across route changes so navigating never flickers the splash screen
let globalWorkspace: Workspace | null = null;
let globalHasLoaded = false;
let globalWorkspaceUserId: string | null = null;

export function resetWorkspaceCache() {
  globalWorkspace = null;
  globalHasLoaded = false;
  globalWorkspaceUserId = null;
}

export function Shell({ children }: { children: ReactNode }) {
  const { user, isPending } = useCurrentUserState();

  // If user signed out, reset cached workspace
  if (!user && globalWorkspace) {
    resetWorkspaceCache();
  }

  const [ws, setWs] = useState<Workspace | null>(() => globalWorkspace);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { showPasskeyPrompt, dismissPasskeyPrompt } = usePasskeyPrompt();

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
        if (!gone) {
          setWs(next);
        }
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
    return () => {
      gone = true;
    };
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
    <div className="min-h-screen pb-24 lg:pb-0">
      <div className="lg:grid lg:grid-cols-[240px_1fr]">
        <aside className={`${open ? "block" : "hidden"} no-print border-line bg-card lg:block lg:min-h-screen lg:border-r`}>
          <div className="px-4 py-5">
            <img src="/brand/touchline-dark.png" alt="Touchline" className="theme-light-only h-10 w-auto" />
            <img src="/brand/touchline-light.png" alt="Touchline" className="theme-dark-only h-10 w-auto" />
            <p className="mt-2 text-xs text-muted">{ws?.role === "boss" ? "Boss" : ws?.role === "admin" ? "Admin" : "Viewer"}</p>
          </div>
          <nav className="grid gap-1 px-3 pb-6">
            {LINKS.map(([href, label]) => {
              const active = href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
              return (
              <Link
                key={href}
                to={href}
                onClick={() => setOpen(false)}
                className={`rounded-xl px-3 py-2 text-sm font-medium ${active ? "bg-action text-on-action" : "text-ink hover:bg-paper"}`}
              >
                {label}
              </Link>
              );
            })}
          </nav>
        </aside>
        <div>
          <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-paper/95 px-4 py-3 backdrop-blur">
            <button type="button" className="grid h-11 w-11 place-items-center rounded-xl border border-line lg:hidden" onClick={() => setOpen((v) => !v)} aria-label="Menu">
              <Menu className="size-5" />
            </button>
            <p className="font-display text-sm font-semibold tracking-wide">Touchline Branding Limited</p>
            <div className="flex items-center gap-2">
              <button type="button" className="grid h-11 w-11 place-items-center rounded-xl border border-line" onClick={toggleTheme} aria-label="Toggle colour mode">
                <Sun className="theme-dark-only size-4" />
                <Moon className="theme-light-only size-4" />
              </button>
              <UserButton />
            </div>
          </header>
          {showPasskeyPrompt ? (
            <div className="pt-4">
              <PasskeySetupBanner onDismiss={dismissPasskeyPrompt} />
            </div>
          ) : null}
          <div className="px-4 py-5 sm:px-6">{children}</div>
        </div>
      </div>
      <nav className="no-print fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-card/95 backdrop-blur lg:hidden">
        <Link
          to="/"
          className={`flex flex-col items-center justify-center gap-1 min-h-14 py-1 text-[11px] font-medium transition ${
            path === "/" ? "text-action font-semibold" : "text-muted hover:text-ink"
          }`}
        >
          <Home className="size-5" />
          <span>Home</span>
        </Link>
        <Link
          to="/quotes/new"
          className={`flex flex-col items-center justify-center gap-1 min-h-14 py-1 text-[11px] font-medium transition ${
            path.startsWith("/quotes") ? "text-action font-semibold" : "text-muted hover:text-ink"
          }`}
        >
          <PlusCircle className="size-5 text-action" />
          <span>+ Quote</span>
        </Link>
        <Link
          to="/jobs"
          className={`flex flex-col items-center justify-center gap-1 min-h-14 py-1 text-[11px] font-medium transition ${
            path.startsWith("/jobs") ? "text-action font-semibold" : "text-muted hover:text-ink"
          }`}
        >
          <Briefcase className="size-5" />
          <span>Jobs</span>
        </Link>
        <Link
          to="/invoices"
          className={`flex flex-col items-center justify-center gap-1 min-h-14 py-1 text-[11px] font-medium transition ${
            path.startsWith("/invoices") ? "text-action font-semibold" : "text-muted hover:text-ink"
          }`}
        >
          <Receipt className="size-5" />
          <span>Invoice</span>
        </Link>
        <Link
          to="/clients"
          className={`flex flex-col items-center justify-center gap-1 min-h-14 py-1 text-[11px] font-medium transition ${
            path.startsWith("/clients") ? "text-action font-semibold" : "text-muted hover:text-ink"
          }`}
        >
          <Users className="size-5" />
          <span>Clients</span>
        </Link>
      </nav>
    </div>
  );
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <h1 className="font-display text-3xl font-extrabold tracking-tight text-balance">{title}</h1>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
