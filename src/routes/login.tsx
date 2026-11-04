import { useState } from "react";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { authClient, signIn } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { Splash } from "@/components/shell";
import { Button, Field, TextInput } from "@/components/ui";

export const Route = createFileRoute("/login")({ component: Login });

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24">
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

function Login() {
  const { user, isPending } = useCurrentUserState();
  const [authMethod, setAuthMethod] = useState<"magic" | "password">("magic");
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loadingAction, setLoadingAction] = useState<"none" | "google" | "magic" | "password">("none");
  const [magicSent, setMagicSent] = useState(false);

  if (isPending) return <Splash />;
  if (user) return <Navigate to="/" />;

  const isBusy = loadingAction !== "none";

  // Magic Link handler (Passwordless email login)
  const submitMagicLink = async () => {
    setLoadingAction("magic");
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
      setLoadingAction("none");
    }
  };

  // Password sign-in / sign-up handler
  const submitPassword = async () => {
    setLoadingAction("password");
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
    } finally {
      setLoadingAction("none");
    }
  };

  const handleGoogle = async () => {
    setLoadingAction("google");
    setError("");
    try {
      await authClient.signIn.social({ provider: "google", callbackURL: "/" });
    } catch {
      try {
        await signIn("grok-google", { callbackURL: "/" });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Google sign-in failed");
        setLoadingAction("none");
      }
    }
  };

  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-line bg-card p-6 shadow-sm sm:p-8">
        <img src="/brand/touchline-dark.png" alt="Touchline" className="theme-light-only mx-auto h-14 w-auto" />
        <img src="/brand/touchline-light.png" alt="Touchline" className="theme-dark-only mx-auto h-14 w-auto" />
        <p className="mt-3 text-center text-xs tracking-[0.28em] text-muted">YOUR IMAGE . YOUR SUCCESS</p>
        <h1 className="mt-6 text-center font-display text-2xl font-extrabold">
          Welcome to TouchDesk
        </h1>
        <p className="mt-2 text-center text-sm text-pretty text-muted">
          Quotations, invoices, jobs, and deliveries for Touchline Branding &amp; Signage.
        </p>

        {/* 1. Google 1-Click Sign-In */}
        <div className="mt-6">
          <button
            type="button"
            onClick={() => void handleGoogle()}
            disabled={isBusy}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-line bg-background px-4 py-2.5 font-medium text-sm transition hover:bg-muted/10 active:scale-[0.99] disabled:opacity-50"
          >
            <GoogleIcon />
            <span>{loadingAction === "google" ? "Connecting to Google…" : "Continue with Google"}</span>
          </button>
        </div>

        {/* Divider */}
        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-line" />
          <span className="text-xs text-muted uppercase tracking-wider">or with email</span>
          <div className="h-px flex-1 bg-line" />
        </div>

        {/* 2. Email Section: Magic Link Mode vs Password Mode */}
        {authMethod === "magic" ? (
          <div>
            {magicSent ? (
              <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-center">
                <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                  ✓
                </div>
                <h3 className="font-semibold text-sm">Login link sent!</h3>
                <p className="mt-1 text-xs text-muted">
                  We sent a secure sign-in link to <strong>{email}</strong>. Check your inbox and click the link to log in.
                </p>
                <button
                  type="button"
                  onClick={() => setMagicSent(false)}
                  className="mt-3 text-xs text-muted hover:underline"
                >
                  Did not receive it? Try again
                </button>
              </div>
            ) : (
              <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void submitMagicLink(); }}>
                <Field label="Your Email Address">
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
                  {loadingAction === "magic" ? "Sending login link…" : "Send Login Link to Email"}
                </Button>
              </form>
            )}

            <button
              type="button"
              className="mt-4 w-full text-center text-xs text-muted hover:underline"
              onClick={() => {
                setError("");
                setAuthMethod("password");
              }}
            >
              Prefer to sign in with password?
            </button>
          </div>
        ) : (
          <div>
            <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void submitPassword(); }}>
              {mode === "up" ? (
                <Field label="Your Name">
                  <TextInput value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="John Doe" />
                </Field>
              ) : null}
              <Field label="Email Address">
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
                {loadingAction === "password" ? (mode === "in" ? "Signing in…" : "Creating account…") : mode === "in" ? "Sign in" : "Create account"}
              </Button>
            </form>

            <div className="mt-4 flex flex-col items-center gap-2">
              <button
                type="button"
                className="text-xs text-muted hover:underline"
                onClick={() => {
                  setError("");
                  setMode(mode === "in" ? "up" : "in");
                }}
              >
                {mode === "in" ? "Need a new account? Sign up" : "Already have an account? Sign in"}
              </button>
              <button
                type="button"
                className="text-xs text-muted hover:underline"
                onClick={() => {
                  setError("");
                  setAuthMethod("magic");
                }}
              >
                ← Back to send login link to email
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
