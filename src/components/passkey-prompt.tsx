import { useState } from "react";
import { authClient } from "@/lib/auth/client";

/**
 * Prompt shown after first login to encourage passkey registration.
 * Stored in localStorage so it only appears once per device.
 */
const PASSKEY_PROMPT_KEY = "tl-passkey-prompted";

export function usePasskeyPrompt() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return false;
    if (!window.PublicKeyCredential) return false;
    return !localStorage.getItem(PASSKEY_PROMPT_KEY);
  });

  const dismiss = () => {
    localStorage.setItem(PASSKEY_PROMPT_KEY, "1");
    setVisible(false);
  };

  return { showPasskeyPrompt: visible, dismissPasskeyPrompt: dismiss };
}

export function PasskeySetupBanner({ onDismiss }: { onDismiss: () => void }) {
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const register = async () => {
    setLoading(true);
    setError("");
    try {
      const deviceLabel = typeof navigator !== "undefined" && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)
        ? "TouchDesk Mobile Device"
        : "TouchDesk Workstation";
      // Force "platform" authenticator = device fingerprint / Face ID only.
      // Without this the browser may show a confusing USB security key prompt.
      const result = await authClient.passkey.addPasskey({
        name: deviceLabel,
        authenticatorAttachment: "platform",
      });
      if (result?.error) throw new Error(result.error.message || "Could not register passkey");
      setDone(true);
      setTimeout(() => onDismiss(), 2000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not set up passkey";
      // User cancelled the browser prompt — treat as a soft dismiss, not an error
      if (msg.toLowerCase().includes("cancel") || msg.toLowerCase().includes("abort") || msg.toLowerCase().includes("user")) {
        onDismiss();
        return;
      }
      setError(msg);
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="mx-4 mb-4 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-center">
        <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
          ✓ Passkey registered! Next time, sign in with just your fingerprint.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-4 mb-4 rounded-2xl border border-line bg-card p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-action/10 text-action">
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
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-semibold">Sign in with fingerprint or Face ID</h3>
          <p className="mt-0.5 text-xs text-muted">
            Register this device so next time you tap your finger or face — no password needed. Works with any biometric sensor on your phone or laptop.
          </p>
          {error ? (
            <p className="mt-1 text-xs text-danger">{error} — try again or dismiss.</p>
          ) : null}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => void register()}
              disabled={loading}
              className="rounded-lg bg-action px-3 py-1.5 text-xs font-semibold text-on-action transition hover:brightness-110 active:scale-[0.97] disabled:opacity-50"
            >
              {loading ? "Setting up…" : "Set up now"}
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-muted transition hover:bg-muted/10"
            >
              Maybe later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

