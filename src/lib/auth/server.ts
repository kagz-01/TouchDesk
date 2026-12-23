/**
 * Self-hosted Better Auth for THIS app (server-only).
 *
 * The app runs its own Better Auth at `/api/auth/*`, so the session cookie stays
 * on this app's own origin. Sign-in methods:
 *   - Direct Google OAuth (`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`)
 *   - Magic link email (`RESEND_API_KEY` / `RESEND_FROM_EMAIL`)
 *   - Local email/password (toggled via `./email-password`)
 *
 * Modes:
 *   - Deployed: `VITE_AUTH_ENABLED=true` + `BETTER_AUTH_URL` + `DATABASE_URL`
 *     → real auth persisted in Postgres.
 *   - Local dev: PGLite embeds the same schema; `.env` supplies the flags.
 *   - Off (`VITE_AUTH_ENABLED=false`): no providers; `requireUserId` resolves a
 *     dev user with no database, and throws fail-closed once `DATABASE_URL` is
 *     set (see `verify.server.ts`).
 *
 * NEVER import this from client code — it pulls in `pg` and server-only Better
 * Auth internals. The client uses `@/lib/auth/client`; components read the user
 * via `@/lib/auth/use-current-user`; server functions get a verified id via
 * `@/lib/auth/middleware`.
 */
import { APIError, betterAuth } from "better-auth";
import { magicLink } from "better-auth/plugins";
import { passkey } from "@better-auth/passkey";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { getCookie } from "@tanstack/react-start/server";
import { randomBytes } from "node:crypto";
import { Pool } from "pg";
import { ensureDbReady, getPglite, getSql } from "../db";
import { emailAndPasswordEnabled } from "./email-password";
import { isInvitedEmail } from "./invitations.server";
import { pgliteDialect } from "./pglite-dialect";
import { googleSignInOptions } from "./google-signin";

// Kick (and share) PGLite bootstrap as soon as the auth server module loads.
void ensureDbReady();

/**
 * Signing secret must outlive module reloads: PGLite (and its session rows) is
 * stored on `globalThis`, so an HMR re-eval of this file must NOT mint a new
 * signing secret or every existing session becomes invalid mid-dev. Process
 * restart clears both the secret and PGLite together.
 */
const globalAuthRef = globalThis as typeof globalThis & {
  __touchdeskAuthSecret__?: string;
};
function devAuthSecret(): string {
  globalAuthRef.__touchdeskAuthSecret__ ??= randomBytes(32).toString("hex");
  return globalAuthRef.__touchdeskAuthSecret__;
}

/** Read an env var, treating empty/whitespace as unset. */
const env = (key: string): string | undefined => {
  const value = process.env[key]?.trim();
  return value ? value : undefined;
};

// Explicit off-switch. Set `VITE_AUTH_ENABLED=false` to force auth off everywhere
// (dev user). Anything else (including unset) means auth is on.
const authDisabled = env("VITE_AUTH_ENABLED") === "false";

/** True when federated sign-in is active (real auth is enforced). */
export const authConfigured = !authDisabled;

// This app's own Better Auth origin. Deployed apps set BETTER_AUTH_URL.
const explicitBaseURL = env("BETTER_AUTH_URL");
// Local `npm run dev` (port 8080 contract). Browsers may send Origin as any of
// these for the same server — trusting only `localhost` rejects `127.0.0.1` and
// breaks email/password with "Invalid origin".
const LOCAL_DEV_ORIGINS: string[] = [
  "http://localhost:8080",
  "http://127.0.0.1:8080",
  "http://[::1]:8080",
];
const baseURL = explicitBaseURL ?? "http://localhost:8080";

// Origins Better Auth accepts on credentialed POSTs (sign-up/sign-in, etc.).
// Missing entries here surface as FORBIDDEN "Invalid origin".
const trustedOrigins: string[] = explicitBaseURL
  ? [explicitBaseURL, ...LOCAL_DEV_ORIGINS]
  : [...LOCAL_DEV_ORIGINS];

const databaseUrl = env("DATABASE_URL");

// Real Postgres when `DATABASE_URL` is set (deployed apps), else the app's
// embedded PGLite via a Kysely dialect — so Better Auth persists to the
// SAME DB as app data, including email/password users. Both use the Better Auth
// schema from `migrations/auth/0001_auth.sql`, copied into `migrations/` when
// the app turns sign-in on.
const database = databaseUrl
  ? new Pool({
      connectionString: databaseUrl.replace(/[?&]sslmode=[^&]+/g, ""),
      ssl: { rejectUnauthorized: false },
    })
  : { dialect: pgliteDialect(() => getPglite()), type: "postgres" as const };

function invitationRequired(): never {
  throw APIError.from("FORBIDDEN", {
    code: "INVITATION_REQUIRED",
    message: "TouchDesk is invite-only. Ask your company Boss to add your work email under Team & Access, then sign in again.",
  });
}

async function assertInvitedEmail(email: string): Promise<void> {
  const sql = await getSql();
  if (!await isInvitedEmail(sql, email, env("TOUCHLINE_OWNER_EMAIL"))) {
    invitationRequired();
  }
}

/** Session token cookie name. */
export const SESSION_TOKEN_COOKIE = "__Host-touchdesk.session_token";

export const auth = betterAuth({
  baseURL,
  // Deployed apps inject BETTER_AUTH_SECRET. Local: process-stable secret on
  // globalThis so HMR doesn't invalidate PGLite-backed sessions (see above).
  secret: env("BETTER_AUTH_SECRET") ?? devAuthSecret(),
  database,

  // CSRF / origin check for credentialed auth POSTs (email sign-up/sign-in, …).
  trustedOrigins,

  // Encrypt OAuth tokens at rest; treat Google as a trusted first-party identity.
  account: {
    encryptOAuthTokens: true,
    accountLinking: {
      enabled: true,
      trustedProviders: ["google"],
      requireLocalEmailVerified: false,
    },
  },

  // Keep the 12-hour expiry absolute and check persisted sessions on each
  // request so offboarding and password resets revoke access immediately.
  session: {
    expiresIn: 12 * 60 * 60,
    disableSessionRefresh: true,
    cookieCache: { enabled: false },
  },

  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          await assertInvitedEmail(user.email);
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const sql = await getSql();
          const users = await sql<{ email: string }>`
            select email from "user" where id = ${session.userId} limit 1
          `;
          const user = users[0];
          if (!user) invitationRequired();
          await assertInvitedEmail(user.email);
        },
      },
    },
  },

  // Local email/password — toggled only via `./email-password` (not a plugin).
  ...(emailAndPasswordEnabled
    ? {
        emailAndPassword: {
          enabled: true,
          resetPasswordTokenExpiresIn: 60 * 60,
          revokeSessionsOnPasswordReset: true,
          sendResetPassword: async ({ user, url }: { user: { email: string }; url: string }) => {
            const { buildPasswordResetEmailHtml, sendEmail } = await import("../email.server");
            const result = await sendEmail({
              to: user.email,
              subject: "Reset your TouchDesk password",
              html: buildPasswordResetEmailHtml({ url, email: user.email }),
              text: `Reset your TouchDesk password using this link: ${url}\n\nThis link expires in one hour.`,
            });
            if (!result.ok) {
              console.error("[auth] password reset email failed:", result.error);
              throw new Error(result.error || "Could not send the password reset email.");
            }
          },
        },
      }
    : {}),

  // Direct Google OAuth if configured
  ...(env("GOOGLE_CLIENT_ID") && env("GOOGLE_CLIENT_SECRET")
    ? {
        socialProviders: {
          google: googleSignInOptions(env("GOOGLE_CLIENT_ID")!, env("GOOGLE_CLIENT_SECRET")!),
        },
      }
    : {}),

  // `__Host-` prefixed cookies: the browser REFUSES any same-named cookie that
  // carries a `Domain` attribute. `__Host-` requires Secure + Path=/ + no
  // Domain; Better Auth otherwise uses `__Secure-` (which permits Domain), so we
  // drop its auto prefix (`useSecureCookies: false`) and set Secure + the names
  // ourselves. (Browsers allow Secure cookies on `http://localhost`, so local
  // dev still works.)
  advanced: {
    useSecureCookies: false,
    defaultCookieAttributes: { secure: true, sameSite: "lax", path: "/" },
    cookies: {
      session_token: { name: SESSION_TOKEN_COOKIE },
      session_data: { name: "__Host-touchdesk.session_data" },
      account_data: { name: "__Host-touchdesk.account_data" },
      dont_remember: { name: "__Host-touchdesk.dont_remember" },
    },
  },

  plugins: [
    magicLink({
      sendMagicLink: async ({ email, url }) => {
        const { sendEmail, buildMagicLinkEmailHtml } = await import("../email.server");
        const html = buildMagicLinkEmailHtml({ url, email });
        const result = await sendEmail({
          to: email,
          subject: "Sign in to TouchDesk",
          html,
          text: `Sign in to TouchDesk: ${url}`,
        });
        // Surface the failure to the client instead of pretending the link was
        // sent — a swallowed error leaves the user waiting for an email that
        // was never dispatched (the classic local-dev silent dead-end).
        if (!result.ok) {
          console.error("[auth] magic link email failed:", result.error);
          throw new Error(result.error || "Could not send the magic link email.");
        }
      },
    }),

    // Passkey / WebAuthn — fingerprint, Face ID, hardware keys. Users register
    // a passkey after first login and can sign in with zero typing on mobile.
    passkey({
      rpName: "TouchDesk",
      // rpID must match the hostname the browser loaded the page from.
      // In production: desk.touchlineltd.co.ke; in local dev this is derived from baseURL.
      rpID: explicitBaseURL
        ? new URL(explicitBaseURL).hostname   // e.g. "desk.touchlineltd.co.ke"
        : "localhost",
    }),

    // Bridges Better Auth's Set-Cookie into TanStack Start responses. MUST be
    // last so it runs after every other plugin's hooks.
    tanstackStartCookies(),
  ],
});

export function readSessionToken(): string | null {
  return getCookie(SESSION_TOKEN_COOKIE) ?? null;
}
