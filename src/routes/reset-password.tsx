import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { Button, Field, TextInput } from "@/components/ui";

export const Route = createFileRoute("/reset-password")({
  validateSearch: (search: Record<string, unknown>): { token?: string; error?: string } => ({
    token: typeof search.token === "string" ? search.token : undefined,
    error: typeof search.error === "string" ? search.error : undefined,
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { token, error: linkError } = Route.useSearch();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [complete, setComplete] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token || linkError) {
      setError("This reset link is invalid or has expired. Request a new one.");
      return;
    }
    if (password.length < 8) {
      setError("Use at least 8 characters for your new password.");
      return;
    }
    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const result = await authClient.resetPassword({ newPassword: password, token });
      if (result.error) throw new Error(result.error.message || "Could not reset the password.");
      setComplete(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset the password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-background px-4 py-8">
      <div className="w-full max-w-md rounded-3xl border border-line bg-card p-6 shadow-sm sm:p-8">
        <div className="text-center">
          <img
            src="/brand/touchline-dark.png"
            alt="Touchline"
            className="theme-light-only mx-auto h-12 w-auto"
          />
          <img
            src="/brand/touchline-light.png"
            alt="Touchline"
            className="theme-dark-only mx-auto h-12 w-auto"
          />
          <h1 className="mt-4 font-display text-2xl font-black text-ink">Reset your password</h1>
        </div>

        {complete ? (
          <div className="mt-6 text-center">
            <CheckCircle2 className="mx-auto size-8 text-emerald-600" />
            <p className="mt-3 text-sm text-ink">Your password has been updated. Sign in with the new password.</p>
            <Link
              to="/login"
              className="mt-5 inline-flex rounded-xl bg-action px-4 py-3 text-sm font-bold text-on-action"
            >
              Return to sign in
            </Link>
          </div>
        ) : !token || linkError ? (
          <div className="mt-6 text-center">
            <p className="text-sm text-muted">This reset link is invalid or has expired. Request a new one.</p>
            <Link
              to="/login"
              className="mt-5 inline-flex rounded-xl bg-action px-4 py-3 text-sm font-bold text-on-action"
            >
              Request another link
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 grid gap-4">
            <Field label="New password">
              <TextInput
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </Field>
            <Field label="Confirm new password">
              <TextInput
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                required
              />
            </Field>
            {error && (
              <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs font-semibold text-danger">
                {error}
              </p>
            )}
            <Button type="submit" disabled={loading}>
              {loading ? "Updating password…" : "Update password"}
            </Button>
            <p className="text-center text-xs text-muted">This will sign out all active sessions.</p>
          </form>
        )}
      </div>
    </main>
  );
}
