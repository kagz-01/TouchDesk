import { magicLinkClient } from "better-auth/client/plugins";
import { passkeyClient } from "@better-auth/passkey/client";
import { createAuthClient } from "better-auth/react";

/**
 * Better Auth client for this React SPA (browser-side).
 *
 * Talks to this app's OWN Better Auth at same-origin `/api/auth/*`. The session
 * rides an HttpOnly cookie — no bearer tokens, no popups, no external brokers.
 *
 * To sign out call `signOut()` below (it surfaces server failures so the
 * visitor can retry).
 */
export const authClient = createAuthClient({
  plugins: [magicLinkClient(), passkeyClient()],
});

/**
 * True when sign-in UI should be shown — i.e. whenever `VITE_AUTH_ENABLED` is
 * not `"false"`. With the key removed or `"true"`, sign-in is real (Google /
 * magic link / password); `"false"` selects the shared dev user
 * (see `use-current-user`).
 */
export const authEnabled = import.meta.env.VITE_AUTH_ENABLED !== "false";

/**
 * Sign out of THIS app's session, then redirect.
 *
 * **Rejects when deployed if the server never confirms.** The session is an
 * HttpOnly cookie only the server can clear, so redirecting anyway would report
 * a sign-out that did not happen. `<UserButton />` handles that for you; a
 * hand-rolled control must catch it and let the visitor retry.
 */
export async function signOut(redirectTo = "/"): Promise<void> {
  // Bound so a wedged request reports failure the visitor can retry instead of
  // spinning forever. A sign-out still unanswered at 10s is not going to land.
  const timeoutMs = 10_000;
  const requestSignOut = async () => {
    const { error } = await authClient.signOut();
    if (error) throw new Error(error.message ?? "Sign-out failed");
  };

  const outcome = await new Promise<"ok" | "failed" | "timeout">((resolve) => {
    const timer = setTimeout(() => resolve("timeout"), timeoutMs);
    try {
      Promise.resolve(requestSignOut()).then(
        () => {
          clearTimeout(timer);
          resolve("ok");
        },
        () => {
          clearTimeout(timer);
          resolve("failed");
        },
      );
    } catch {
      clearTimeout(timer);
      resolve("failed");
    }
  });

  if (outcome !== "ok") {
    throw new Error(
      outcome === "timeout"
        ? "Sign-out timed out — you are still signed in. Please try again."
        : "Sign-out failed — you are still signed in. Please try again.",
    );
  }
  if (typeof window !== "undefined") {
    window.location.href = redirectTo;
  }
}
