import { useState } from "react";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { authClient } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { Splash } from "@/components/shell";
import { Button, Field, TextInput } from "@/components/ui";

export const Route = createFileRoute("/login")({ component: Login });

function GoogleIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

function FingerprintIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4" />
      <path d="M14 13.12c0 2.38 0 6.38-1 8.88" />
      <path d="M17.29 21.02c.12-.6.43-2.3.5-3.02" />
      <path d="M2 12a10 10 0 0 1 18-6" />
      <path d="M2 16h.01" />
      <path d="M21.8 16c.2-2 .131-5.354 0-6" />
      <path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2" />
      <path d="M8.65 22c.21-.66.45-1.32.57-2" />
      <path d="M9 6.8a6 6 0 0 1 9 5.2v2" />
    </svg>
  );
}

type AuthTab = "quick" | "password" | "magic";

function Login() {
  const { user, isPending } = useCurrentUserState();
  const [tab, setTab] = useState<AuthTab>("quick");
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState<"none" | "google" | "passkey" | "password" | "magic">("none");
  const [magicSent, setMagicSent] = useState(false);

  if (isPending) return <Splash />;
  if (user) return <Navigate to="/" />;

  const isBusy = loading !== "none";

  // ── Handlers ───────────────────────────────────────────────────────────────

  const handleGoogle = async () => {
    setLoading("google");
    setError("");
    try {
      await authClient.signIn.social({ provider: "google", callbackURL: "/" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed");
      setLoading("none");
    }
  };

  const handlePasskey = async () => {
    setLoading("passkey");
    setError("");
    try {
      const result = await authClient.signIn.passkey();
      if (result?.error) throw new Error(result.error.message || "Passkey sign-in failed");
      window.location.href = "/";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Passkey sign-in failed");
      setLoading("none");
    }
  };

  const submitPassword = async () => {
    setLoading("password");
    setError("");
    try {
      if (mode === "up") {
        const result = await authClient.signUp.email({ email, password, name: name || email });
        if (result.error) throw new Error(result.error.message || "Could not create the account");
      } else {
        const result = await authClient.signIn.email({ email, password });
        if (result.error) throw new Error(result.error.message || "Could not sign in");
      }
      window.location.href = "/";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in");
      setLoading("none");
    }
  };

  const submitMagicLink = async () => {
    setLoading("magic");
    setError("");
    setMagicSent(false);
    try {
      const result = await authClient.signIn.magicLink({
        email: email.trim(),
        callbackURL: "/",
      });
      if (result.error) {
        throw new Error(result.error.message || "Failed to send login link");
      }
      setMagicSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send login link");
    } finally {
      setLoading("none");
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <main className="grid min-h-screen place-items-center px-4 py-8">
      <div className="w-full max-w-sm rounded-3xl border border-line bg-card p-5 shadow-sm sm:max-w-md sm:p-8">

        {/* Brand */}
        <img src="/brand/touchline-dark.png" alt="Touchline" className="theme-light-only mx-auto h-12 w-auto sm:h-14" />
        <img src="/brand/touchline-light.png" alt="Touchline" className="theme-dark-only mx-auto h-12 w-auto sm:h-14" />
        <p className="mt-2 text-center text-[10px] tracking-[0.28em] text-muted sm:text-xs">YOUR IMAGE . YOUR SUCCESS</p>
        <h1 className="mt-4 text-center font-display text-xl font-extrabold sm:text-2xl">
          Welcome to TouchDesk
        </h1>
        <p className="mt-1 text-center text-xs text-pretty text-muted sm:text-sm">
          Quotations, invoices, jobs &amp; deliveries
        </p>

        {/* ── Quick sign-in (default view) ──────────────────────────────── */}
        {tab === "quick" && (
          <div className="mt-6 grid gap-3">
            {/* Google */}
            <button
              type="button"
              onClick={() => void handleGoogle()}
              disabled={isBusy}
              className="flex w-full items-center justify-center gap-3 rounded-xl border border-line bg-background px-4 py-3 text-sm font-medium transition hover:bg-muted/10 active:scale-[0.98] disabled:opacity-50"
            >
              <GoogleIcon />
              <span>{loading === "google" ? "Connecting…" : "Continue with Google"}</span>
            </button>

            {/* Passkey / Fingerprint */}
            <button
              type="button"
              onClick={() => void handlePasskey()}
              disabled={isBusy}
              className="flex w-full items-center justify-center gap-3 rounded-xl border border-line bg-background px-4 py-3 text-sm font-medium transition hover:bg-muted/10 active:scale-[0.98] disabled:opacity-50"
            >
              <FingerprintIcon />
              <span>{loading === "passkey" ? "Verifying…" : "Sign in with Fingerprint"}</span>
            </button>

            {error ? <p className="text-center text-xs text-danger">{error}</p> : null}

            {/* Divider */}
            <div className="flex items-center gap-3 pt-1">
              <div className="h-px flex-1 bg-line" />
              <span className="text-[10px] text-muted uppercase tracking-wider">or</span>
              <div className="h-px flex-1 bg-line" />
            </div>

            {/* Secondary methods */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => { setError(""); setTab("password"); }}
                className="rounded-xl border border-line px-3 py-2.5 text-xs font-medium text-muted transition hover:bg-muted/10 active:scale-[0.98]"
              >
                Email &amp; Password
              </button>
              <button
                type="button"
                onClick={() => { setError(""); setTab("magic"); }}
                className="rounded-xl border border-line px-3 py-2.5 text-xs font-medium text-muted transition hover:bg-muted/10 active:scale-[0.98]"
              >
                Email Login Link
              </button>
            </div>
          </div>
        )}

        {/* ── Email + Password ──────────────────────────────────────────── */}
        {tab === "password" && (
          <div className="mt-6">
            <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void submitPassword(); }}>
              {mode === "up" ? (
                <Field label="Your Name">
                  <TextInput value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="John Doe" />
                </Field>
              ) : null}
              <Field label="Email">
                <TextInput
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="username"
                  placeholder="name@example.com"
                  required
                />
              </Field>
              <Field label="Password">
                <TextInput
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === "up" ? "new-password" : "current-password"}
                  minLength={8}
                  placeholder="••••••••"
                  required
                />
              </Field>
              {error ? <p className="text-sm text-danger">{error}</p> : null}
              <Button type="submit" disabled={isBusy}>
                {loading === "password"
                  ? mode === "in" ? "Signing in…" : "Creating account…"
                  : mode === "in" ? "Sign in" : "Create account"}
              </Button>
            </form>

            <div className="mt-4 flex flex-col items-center gap-2">
              <button
                type="button"
                className="text-xs text-muted hover:underline"
                onClick={() => { setError(""); setMode(mode === "in" ? "up" : "in"); }}
              >
                {mode === "in" ? "Need a new account? Sign up" : "Already have an account? Sign in"}
              </button>
              <BackButton onBack={() => { setError(""); setTab("quick"); }} />
            </div>
          </div>
        )}

        {/* ── Magic Link ────────────────────────────────────────────────── */}
        {tab === "magic" && (
          <div className="mt-6">
            {magicSent ? (
              <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-center">
                <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                  ✓
                </div>
                <h3 className="font-semibold text-sm">Login link sent!</h3>
                <p className="mt-1 text-xs text-muted">
                  We sent a secure link to <strong>{email}</strong>. Check your inbox and tap the link.
                </p>
                <button
                  type="button"
                  onClick={() => setMagicSent(false)}
                  className="mt-3 text-xs text-muted hover:underline"
                >
                  Didn't get it? Try again
                </button>
              </div>
            ) : (
              <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void submitMagicLink(); }}>
                <Field label="Your Email">
                  <TextInput
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="name@touchlineltd.co.ke"
                    required
                  />
                </Field>
                {error ? <p className="text-sm text-danger">{error}</p> : null}
                <Button type="submit" disabled={isBusy}>
                  {loading === "magic" ? "Sending…" : "Send Login Link"}
                </Button>
              </form>
            )}
            <div className="mt-4 flex justify-center">
              <BackButton onBack={() => { setError(""); setMagicSent(false); setTab("quick"); }} />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" className="text-xs text-muted hover:underline" onClick={onBack}>
      ← Back to all sign-in options
    </button>
  );
}
