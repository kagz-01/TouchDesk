import { useState, type ReactNode } from "react";
import { Navigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { authEnabled, signOut } from "./client";
import { useCurrentUser, useCurrentUserState } from "./use-current-user";
import { toast } from "sonner";

/**
 * Auth state components — plain wrappers around `useCurrentUserState()`.
 *
 * With auth on, visitors are signed out until they authenticate. The shared
 * dev user appears only when auth is disabled (`VITE_AUTH_ENABLED=false`).
 * While the session is still resolving, gates that care about signed-out state
 * render nothing so there's no signed-out flash on hard reload.
 */

/** Where `RedirectToSignIn` sends signed-out visitors. Create this route. */
export const SIGN_IN_PATH = "/login";

/** Render children only when a user is present (real session, or the disabled-auth dev user). */
export function SignedIn({ children }: { children: ReactNode }) {
  const { user } = useCurrentUserState();
  return user ? <>{children}</> : null;
}

/**
 * Render children only once we KNOW the visitor is signed out (`isPending` has
 * cleared and there is no user). Hidden while the session is still loading.
 */
export function SignedOut({ children }: { children: ReactNode }) {
  const { user, isPending } = useCurrentUserState();
  if (isPending || user) return null;
  return <>{children}</>;
}

/**
 * Client-side redirect to the sign-in route (TanStack `<Navigate>` — NOT a full
 * `window.location` reload). A hard navigation re-bootstraps the SPA and re-runs
 * session loading, which feels like a second "Loading…" on /login.
 *
 * Guard routes by waiting out `isPending` first (see `use-current-user`), then
 * render this.
 */
export function RedirectToSignIn({ to = SIGN_IN_PATH }: { to?: string }) {
  return <Navigate to={to} />;
}

/**
 * Minimal signed-in identity chip + sign-out. Restyle freely. Sign-out is only
 * shown when auth is enabled (the disabled-auth dev user has nothing to sign
 * out of).
 */
export function UserButton() {
  const user = useCurrentUser();
  // Sign-out can take a moment (and can fail when deployed), so the control
  // shows it is working and cannot be fired twice.
  const [signingOut, setSigningOut] = useState(false);
  if (!user) return null;
  const label = user.displayName ?? user.primaryEmail ?? "Account";
  const firstName = user.displayName ? user.displayName.split(" ")[0] : label;

  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      {user.profileImageUrl ? (
        <img
          src={user.profileImageUrl}
          alt={label}
          title={label}
          className="h-8 w-8 rounded-full object-cover border border-line ring-1 ring-action/20 shrink-0"
        />
      ) : (
        <span
          title={label}
          className="grid h-8 w-8 place-items-center rounded-full bg-action/10 text-xs font-bold text-action shrink-0"
        >
          {label.charAt(0).toUpperCase()}
        </span>
      )}
      {/* Name hidden on mobile to avoid header clutter; short first name on desktop */}
      <span
        className="hidden sm:inline text-xs font-semibold text-ink truncate max-w-[110px] lg:max-w-[140px]"
        title={label}
      >
        {firstName}
      </span>
      {authEnabled && (
        <button
          type="button"
          disabled={signingOut}
          onClick={() => {
            setSigningOut(true);
            // Success navigates away; on failure re-enable so it can be retried.
            void signOut().catch((err: unknown) => {
              toast.error(
                err instanceof Error
                  ? err.message
                  : "Sign-out failed. Please try again.",
              );
              setSigningOut(false);
            });
          }}
          title={signingOut ? "Signing out…" : `Sign out (${label})`}
          aria-label="Sign out"
          className="grid h-8 w-8 place-items-center rounded-xl border border-line text-muted hover:text-danger hover:border-danger/40 transition-colors disabled:opacity-50 shrink-0 active:scale-95"
        >
          <LogOut className={`size-3.5 ${signingOut ? "animate-spin" : ""}`} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
