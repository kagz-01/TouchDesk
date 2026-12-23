import { useEffect, useRef, useState } from "react";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  Info,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { Splash } from "@/components/shell";
import { Button, Field, TextInput } from "@/components/ui";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): {
    error?: string;
    errorDescription?: string;
  } => ({
    error: typeof search.error === "string" ? search.error : undefined,
    errorDescription:
      typeof search.error_description === "string" ? search.error_description : undefined,
  }),
  component: Login,
});

function isInviteOnlyAuthError(...values: unknown[]): boolean {
  const message = values
    .map((value) => {
      if (value instanceof Error) return value.message;
      if (typeof value === "string") return value;
      if (value && typeof value === "object") {
        const parts = [];
        if ("code" in value && typeof value.code === "string") parts.push(value.code);
        if ("message" in value && typeof value.message === "string") parts.push(value.message);
        return parts.join(" ");
      }
      return "";
    })
    .join(" ")
    .toLowerCase()
    .replace(/[_-]+/g, " ");

  return (
    message.includes("invitation required")
    || message.includes("invite only")
    || message.includes("not invited")
  );
}

function authFailureMessage(error: unknown, fallback: string): string {
  const rawMessage =
    error instanceof Error
      ? error.message
      : error && typeof error === "object" && "message" in error && typeof error.message === "string"
        ? error.message
        : typeof error === "string"
          ? error
          : "";
  const normalized = rawMessage.toLowerCase().replace(/[_-]+/g, " ");
  if (normalized.includes("account not linked")) {
    return "This invited email already has a TouchDesk account from another sign-in method. Google sign-in is being linked securely; please try again. If this continues, use your existing email sign-in or ask the Boss to check the account.";
  }
  if (normalized.includes("account already linked to different user")) {
    return "This Google account is already connected to another TouchDesk user. Ask the Boss to review the invited email before trying again.";
  }
  if (rawMessage) return rawMessage;
  return fallback;
}

function GoogleIcon() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24">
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
  const { error: authRedirectError, errorDescription: authRedirectDescription } = Route.useSearch();

  // Mode: "in" for Sign In, "up" for Create Account
  const [mode, setMode] = useState<"in" | "up">("in");
  const [resetMode, setResetMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  // Form Fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Smart suggestions on credential miss
  const [suggestion, setSuggestion] = useState<{
    type: "not_found" | "already_exists";
    email: string;
  } | null>(null);

  // Biometrics explanation state
  const [showBiometricsGuide, setShowBiometricsGuide] = useState(false);
  const [hasWebAuthnSupport, setHasWebAuthnSupport] = useState(false);

  // UI state
  const [loading, setLoading] = useState<"none" | "google" | "passkey" | "email" | "magic">("none");
  const [showMagicOption, setShowMagicOption] = useState(false);
  const [magicSent, setMagicSent] = useState(false);
  const [inviteNotice, setInviteNotice] = useState(() =>
    isInviteOnlyAuthError(authRedirectError, authRedirectDescription),
  );

  const nameInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  const [error, setError] = useState(() => (
    authRedirectError && !isInviteOnlyAuthError(authRedirectError, authRedirectDescription)
      ? authFailureMessage(
          authRedirectError,
          "Google sign-in couldn't be completed. Please try again with the email your company invited.",
        )
      : ""
  ));

  useEffect(() => {
    if (typeof window !== "undefined" && Boolean(window.PublicKeyCredential)) {
      setHasWebAuthnSupport(true);
    }
  }, []);

  if (isPending) return <Splash />;
  if (user) return <Navigate to="/" />;

  const isBusy = loading !== "none";

  // Switch modes cleanly
  const switchMode = (nextMode: "in" | "up") => {
    setMode(nextMode);
    setResetMode(false);
    setResetSent(false);
    setError("");
    setSuggestion(null);
    setMagicSent(false);
    setShowBiometricsGuide(false);
  };

  // ── Authentication Handlers ────────────────────────────────────────────────

  const handleGoogle = async () => {
    setLoading("google");
    setError("");
    setInviteNotice(false);
    setSuggestion(null);
    try {
      await authClient.signIn.social({
        provider: "google",
        callbackURL: "/",
        errorCallbackURL: new URL("/login", window.location.origin).toString(),
      });
    } catch (err) {
      if (isInviteOnlyAuthError(err)) {
        setInviteNotice(true);
      } else {
        setError(authFailureMessage(err, "Google sign-in couldn't be completed. Please try again."));
      }
      setLoading("none");
    }
  };

  const handlePasskey = async () => {
    setLoading("passkey");
    setError("");
    setSuggestion(null);
    setShowBiometricsGuide(false);
    try {
      const result = await authClient.signIn.passkey();
      if (result?.error) {
        if (isInviteOnlyAuthError(result.error)) {
          setInviteNotice(true);
          setLoading("none");
          return;
        }
        // When no credential is found on this device or prompt cancelled
        setShowBiometricsGuide(true);
        setError("No fingerprint or Face ID credential found on this device yet.");
        setLoading("none");
        return;
      }
      window.location.href = "/";
    } catch (err) {
      if (isInviteOnlyAuthError(err)) {
        setInviteNotice(true);
        setError("");
      } else {
        setShowBiometricsGuide(true);
        setError("Biometrics not configured on this device yet.");
      }
      setLoading("none");
    }
  };

  const handleSubmitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) return;

    setLoading("email");
    setError("");
    setInviteNotice(false);
    setSuggestion(null);

    try {
      if (mode === "up") {
        // Create account
        const result = await authClient.signUp.email({
          email: cleanEmail,
          password,
          name: name.trim() || cleanEmail.split("@")[0] || "Touchline Team",
        });

        if (result.error) {
          if (isInviteOnlyAuthError(result.error)) {
            setInviteNotice(true);
            setLoading("none");
            return;
          }
          const raw = (result.error.message || "").toLowerCase();
          if (
            raw.includes("already exists") ||
            raw.includes("duplicate") ||
            raw.includes("in use") ||
            raw.includes("taken")
          ) {
            setSuggestion({ type: "already_exists", email: cleanEmail });
            setError(`An account already exists for ${cleanEmail}.`);
          } else {
            setError(result.error.message || "Could not create account");
          }
          setLoading("none");
          return;
        }
      } else {
        // Sign in
        const result = await authClient.signIn.email({
          email: cleanEmail,
          password,
        });

        if (result.error) {
          if (isInviteOnlyAuthError(result.error)) {
            setInviteNotice(true);
            setLoading("none");
            return;
          }
          const raw = (result.error.message || "").toLowerCase();
          if (
            raw.includes("not found") ||
            raw.includes("no user") ||
            raw.includes("invalid") ||
            raw.includes("credentials")
          ) {
            setSuggestion({ type: "not_found", email: cleanEmail });
            setError("Incorrect credentials or account not found.");
          } else {
            setError(result.error.message || "Could not sign in");
          }
          setLoading("none");
          return;
        }
      }

      // Hard redirect to clear any TanStack state and reload auth session
      window.location.href = "/";
    } catch (err) {
      if (isInviteOnlyAuthError(err)) {
        setInviteNotice(true);
      } else {
        setError(authFailureMessage(err, "Authentication error"));
      }
      setLoading("none");
    }
  };

  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("Enter your work email address first.");
      return;
    }

    setLoading("email");
    setError("");
    try {
      const result = await authClient.requestPasswordReset({
        email: cleanEmail,
        redirectTo: new URL("/reset-password", window.location.origin).toString(),
      });
      if (result.error) throw new Error(result.error.message || "Could not request a password reset.");
      setResetSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not request a password reset.");
    } finally {
      setLoading("none");
    }
  };

  const handleMagicLink = async () => {
    if (!email.trim()) {
      setError("Please enter your email address first.");
      return;
    }
    setLoading("magic");
    setError("");
    setInviteNotice(false);
    setMagicSent(false);

    try {
      const result = await authClient.signIn.magicLink({
        email: email.trim(),
        callbackURL: "/",
        errorCallbackURL: new URL("/login", window.location.origin).toString(),
      });
      if (result.error) {
        if (isInviteOnlyAuthError(result.error)) {
          setInviteNotice(true);
          return;
        }
        throw new Error(result.error.message || "Failed to send magic link");
      }
      setMagicSent(true);
    } catch (err) {
      if (isInviteOnlyAuthError(err)) {
        setInviteNotice(true);
      } else {
        setError(authFailureMessage(err, "Could not send login link"));
      }
    } finally {
      setLoading("none");
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <main className="grid min-h-screen place-items-center px-4 py-8 bg-background">
      <div className="w-full max-w-sm rounded-3xl border border-line bg-card p-6 shadow-sm sm:max-w-md sm:p-8">

        {/* Brand Header */}
        <div className="text-center">
          <img
            src="/brand/touchline-dark.png"
            alt="Touchline"
            className="theme-light-only mx-auto h-12 w-auto sm:h-14"
          />
          <img
            src="/brand/touchline-light.png"
            alt="Touchline"
            className="theme-dark-only mx-auto h-12 w-auto sm:h-14"
          />
          <h1 className="mt-3 font-display text-2xl font-black text-ink">
            {resetMode
              ? "Reset your password"
              : mode === "in" ? "Sign in to TouchDesk" : "Create TouchDesk Account"}
          </h1>
          <p className="mt-1 text-xs text-muted">
            {resetMode
              ? "We will email a secure reset link if the account can be recovered."
              : mode === "in"
              ? "Access quotations, jobs, invoices, and production"
              : "Ask the Touchline boss to add this email in Settings before creating your account"}
          </p>
        </div>

        {inviteNotice && (
          <section
            role="alert"
            aria-labelledby="invite-only-title"
            className="mt-5 rounded-2xl border border-gold/40 bg-gold/5 p-4 text-left"
          >
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-gold/40 bg-gold/10 text-gold">
                <ShieldCheck className="size-5" />
              </span>
              <div>
                <span className="inline-flex rounded-full border border-gold/30 bg-gold/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gold-deep">
                  Private by design
                </span>
                <h2 id="invite-only-title" className="mt-2 text-sm font-extrabold text-ink">
                  TouchDesk is invite-only
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  This workspace is for people invited by their company. The email you used isn&apos;t
                  on this team&apos;s invitation list yet.
                </p>
              </div>
            </div>
            <div className="mt-3 rounded-xl border border-gold/20 bg-card/80 p-3">
              <p className="text-xs font-bold text-ink">Here&apos;s how to get in</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Ask your company&apos;s Boss to add the work email you want to use under Team &amp;
                Access. Then sign in with that same email. If you use Google, choose the matching
                account. Google may have reused an account already signed in to this browser.
              </p>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              Already invited? Check that you&apos;re signing in with the invited work email, or ask
              your Boss to confirm which address they added.
            </p>
          </section>
        )}

        {/* ── Mode Toggle Switch (Sign In / Register) ── */}
        {resetMode ? (
          <button
            type="button"
            onClick={() => {
              setResetMode(false);
              setResetSent(false);
              setError("");
            }}
            className="mt-5 w-full rounded-xl border border-line py-2 text-xs font-bold text-muted hover:text-ink"
          >
            Back to sign in
          </button>
        ) : (
        <div className="mt-5 grid grid-cols-2 rounded-2xl border border-line bg-background/50 p-1">
          <button
            type="button"
            onClick={() => switchMode("in")}
            className={[
              "rounded-xl py-2 text-xs font-bold transition-all",
              mode === "in"
                ? "bg-card text-ink shadow-2xs border border-line/60"
                : "text-muted hover:text-ink",
            ].join(" ")}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode("up")}
            className={[
              "rounded-xl py-2 text-xs font-bold transition-all",
              mode === "up"
                ? "bg-card text-ink shadow-2xs border border-line/60"
                : "text-muted hover:text-ink",
            ].join(" ")}
          >
            Create Account
          </button>
        </div>
        )}

        {/* ── Fast 1-Tap Auth Row (Google & Biometrics) ── */}
        {!resetMode && <div className="mt-4 grid gap-2.5">
          <button
            type="button"
            onClick={() => void handleGoogle()}
            disabled={isBusy}
            className="flex w-full items-center justify-center gap-3 rounded-2xl border border-line bg-background/80 px-4 py-3 text-sm font-semibold transition hover:bg-muted/10 active:scale-[0.99] disabled:opacity-50 shadow-2xs"
          >
            <GoogleIcon />
            <span>{loading === "google" ? "Connecting…" : "Continue with Google"}</span>
          </button>

          {mode === "in" && hasWebAuthnSupport && (
            <button
              type="button"
              onClick={() => void handlePasskey()}
              disabled={isBusy}
              className="flex w-full items-center justify-center gap-3 rounded-2xl border border-line bg-background/80 px-4 py-3 text-sm font-semibold text-ink transition hover:bg-muted/10 active:scale-[0.99] disabled:opacity-50 shadow-2xs"
            >
              <Fingerprint className="size-5 text-action shrink-0" />
              <span>
                {loading === "passkey" ? "Prompting device…" : "Sign in with Fingerprint / Face ID"}
              </span>
            </button>
          )}
        </div>}

        {/* ── Biometrics Help Guide (shown if user clicks passkey before registering on this device) ── */}
        {!resetMode && showBiometricsGuide && (
          <div className="mt-3 rounded-2xl border border-action/30 bg-action/5 p-4 text-xs leading-relaxed animate-in fade-in">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="size-5 text-action shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-ink">How to activate Fingerprint / Face ID</p>
                <p className="mt-1 text-muted">
                  Biometric credentials are bound to your specific phone or computer.
                </p>
                <ol className="mt-2 list-decimal pl-4 space-y-1 text-muted">
                  <li>Sign in once below using Google or your email &amp; password.</li>
                  <li>TouchDesk will immediately prompt you: <em>&ldquo;Sign in faster next time&rdquo;</em>.</li>
                  <li>Tap <strong>Set up now</strong> to link this device.</li>
                </ol>
                <p className="mt-2 text-[11px] font-semibold text-action">
                  From then on, you can sign in with one tap every time!
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Divider */}
        {!resetMode && <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-line" />
          <span className="text-[10px] uppercase tracking-wider text-muted font-bold">
            Or with email
          </span>
          <div className="h-px flex-1 bg-line" />
        </div>}

        {/* ── Smart Contextual Suggestion (1-Click Switch) ── */}
        {!resetMode && suggestion?.type === "not_found" && (
          <div className="mb-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-950 dark:text-amber-200">
            <div className="flex items-start gap-2">
              <AlertCircle className="size-4 shrink-0 text-amber-600 mt-0.5" />
              <div className="flex-1">
                <p className="font-bold">No account found with this email</p>
                <p className="mt-1 text-muted">
                  Did you mean to create a new TouchDesk profile for <strong>{suggestion.email}</strong>?
                </p>
                <button
                  type="button"
                  onClick={() => {
                    switchMode("up");
                    setTimeout(() => nameInputRef.current?.focus(), 100);
                  }}
                  className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-action px-3 py-1.5 font-bold text-on-action shadow-2xs hover:brightness-110 active:scale-[0.98]"
                >
                  <span>Create account for {suggestion.email}</span>
                  <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {!resetMode && suggestion?.type === "already_exists" && (
          <div className="mb-4 rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4 text-xs text-blue-950 dark:text-blue-200">
            <div className="flex items-start gap-2">
              <Info className="size-4 shrink-0 text-blue-600 mt-0.5" />
              <div className="flex-1">
                <p className="font-bold">Account already exists</p>
                <p className="mt-1 text-muted">
                  You already have a TouchDesk profile for <strong>{suggestion.email}</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    switchMode("in");
                    setTimeout(() => passwordInputRef.current?.focus(), 100);
                  }}
                  className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-action px-3 py-1.5 font-bold text-on-action shadow-2xs hover:brightness-110 active:scale-[0.98]"
                >
                  <span>Sign in as {suggestion.email}</span>
                  <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Standard Error Banner (if not already handled by smart suggestion) ── */}
        {error && !suggestion && (
          <div className="mb-4 rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs font-semibold text-danger leading-relaxed">
            {error}
          </div>
        )}

        {/* ── Magic Link Success Message ── */}
        {magicSent && (
          <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
            <CheckCircle2 className="mx-auto size-6 text-emerald-600 dark:text-emerald-400" />
            <p className="mt-2 font-bold text-sm text-emerald-700 dark:text-emerald-400">
              Magic Login Link Sent!
            </p>
            <p className="mt-1 text-xs text-muted">
              We emailed a direct sign-in link to <strong>{email}</strong>. Check your inbox and tap the link to enter immediately.
            </p>
          </div>
        )}

        {resetSent && (
          <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
            <CheckCircle2 className="mx-auto size-6 text-emerald-600 dark:text-emerald-400" />
            <p className="mt-2 text-sm font-bold text-emerald-700 dark:text-emerald-400">
              Check your email
            </p>
            <p className="mt-1 text-xs text-muted">
              If an account exists for <strong>{email}</strong>, we sent a password reset link.
            </p>
          </div>
        )}

        {/* ── Email / Password Form ── */}
        <form onSubmit={resetMode ? handleRequestPasswordReset : handleSubmitEmail} className="grid gap-3">
          {!resetMode && mode === "up" && (
            <Field label="Full Name">
              <TextInput
                ref={nameInputRef}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Jane Mwangi"
                autoComplete="name"
                required
              />
            </Field>
          )}

          <Field label="Work Email Address">
            <TextInput
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. jane@touchlineltd.co.ke"
              autoComplete="email"
              required
            />
          </Field>

          {!resetMode && <Field label="Password">
            <div className="relative">
              <TextInput
                ref={passwordInputRef}
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete={mode === "up" ? "new-password" : "current-password"}
                minLength={8}
                required
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                tabIndex={-1}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink transition"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {mode === "up" && (
              <p className="mt-1 text-[11px] text-muted">Minimum 8 characters</p>
            )}
          </Field>}

          <Button type="submit" disabled={isBusy} className="mt-1 py-3 text-sm font-bold">
            {loading === "email"
              ? resetMode ? "Sending reset link…" : mode === "in" ? "Signing in…" : "Creating your profile…"
              : resetMode ? "Send password reset link" : mode === "in" ? "Sign In" : "Create Account"}
          </Button>

          {!resetMode && mode === "up" && (
            <div className="mt-1 flex items-center justify-center gap-1.5 text-[11px] text-muted">
              <Sparkles className="size-3.5 text-action shrink-0" />
              <span>You will be prompted to enable 1-tap Fingerprint / Face ID next</span>
            </div>
          )}
        </form>

        {/* ── Helpful Secondary Alternatives ── */}
        {!resetMode && <div className="mt-5 pt-4 border-t border-line/60 flex flex-col items-center gap-2 text-center text-xs">
          {mode === "in" ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setResetMode(true);
                  setResetSent(false);
                  setError("");
                  setSuggestion(null);
                }}
                className="text-muted hover:text-ink font-medium"
              >
                Reset password by email
              </button>
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setShowMagicOption((v) => !v);
                }}
                className="text-muted hover:text-ink font-medium"
              >
                {showMagicOption ? "Hide passwordless option" : "Use an email login link instead"}
              </button>

              {showMagicOption && (
                <div className="w-full mt-2 rounded-xl border border-line bg-background/50 p-3">
                  <p className="text-xs text-muted mb-2">
                    Enter your email above and we&apos;ll send a direct 1-tap sign-in link to your inbox.
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    className="w-full text-xs"
                    disabled={isBusy || !email.trim()}
                    onClick={() => void handleMagicLink()}
                  >
                    {loading === "magic" ? "Sending link…" : "✉️ Email me a Login Link"}
                  </Button>
                </div>
              )}

              <p className="text-muted mt-2">
                Don&apos;t have an account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("up")}
                  className="font-bold text-action hover:underline"
                >
                  Create one now
                </button>
              </p>
            </>
          ) : (
            <p className="text-muted">
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => switchMode("in")}
                className="font-bold text-action hover:underline"
              >
                Sign in
              </button>
            </p>
          )}
        </div>}

      </div>
    </main>
  );
}