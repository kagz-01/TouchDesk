import { useState } from "react";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { GROK_PROVIDERS, authClient, signIn } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { Splash } from "@/components/shell";
import { Button, Field, TextInput } from "@/components/ui";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  const { user, isPending } = useCurrentUserState();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (isPending) return <Splash />;
  if (user) return <Navigate to="/" />;

  const submit = async () => {
    setBusy(true);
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
      setBusy(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-line bg-card p-6 shadow-sm sm:p-8">
        <img src="/brand/touchline-dark.png" alt="Touchline" className="theme-light-only mx-auto h-14 w-auto" />
        <img src="/brand/touchline-light.png" alt="Touchline" className="theme-dark-only mx-auto h-14 w-auto" />
        <p className="mt-3 text-center text-xs tracking-[0.28em] text-muted">YOUR IMAGE . YOUR SUCCESS</p>
        <h1 className="mt-6 text-center font-display text-2xl font-extrabold">{mode === "in" ? "Sign in" : "Create the boss account"}</h1>
        <p className="mt-2 text-center text-sm text-pretty text-muted">The first person in becomes the boss. Quotations and invoices stay in this office.</p>
        <form className="mt-6 grid gap-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          {mode === "up" ? <Field label="Name"><TextInput value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></Field> : null}
          <Field label="Email"><TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required /></Field>
          <Field label="Password"><TextInput type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "up" ? "new-password" : "current-password"} minLength={8} required /></Field>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          <Button type="submit" disabled={busy}>{busy ? "Please wait" : mode === "in" ? "Sign in" : "Create account"}</Button>
        </form>
        <button type="button" className="mt-3 w-full text-center text-sm text-muted" onClick={() => setMode(mode === "in" ? "up" : "in")}>
          {mode === "in" ? "First time? Create the account" : "Already have an account? Sign in"}
        </button>
        <div className="mt-6 grid gap-2">
          {GROK_PROVIDERS.map((provider) => (
            <Button key={provider.providerId} variant="ghost" type="button" onClick={() => void signIn(provider.providerId, { callbackURL: "/" })}>
              Continue with {provider.label}
            </Button>
          ))}
        </div>
      </div>
    </main>
  );
}
