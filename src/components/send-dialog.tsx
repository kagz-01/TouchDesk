import { useEffect, useState } from "react";
import { createShareLink, logSend, sendDocumentEmail } from "@/lib/touchline/api";
import { Button, Field, Panel, TextInput } from "./ui";

function normalizeWhatsApp(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0")) return `254${digits.slice(1)}`;
  if (digits.startsWith("254")) return digits;
  if (digits.length === 9 && /^[71]/.test(digits)) return `254${digits}`;
  return digits;
}

export function SendDialog({
  kind,
  entity,
  docId,
  title,
  messageLine = "",
  defaultPhone = "",
  defaultEmail = "",
}: {
  kind: string;
  entity: string;
  docId: string;
  title: string;
  messageLine?: string;
  defaultPhone?: string;
  defaultEmail?: string;
}) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState(defaultPhone);
  const [email, setEmail] = useState(defaultEmail);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (defaultPhone) setPhone(defaultPhone);
  }, [defaultPhone]);

  useEffect(() => {
    if (defaultEmail) setEmail(defaultEmail);
  }, [defaultEmail]);

  const send = async (channel: "whatsapp" | "email") => {
    if (busy) return;
    if (channel === "whatsapp" && !phone.trim()) {
      setNote("Enter a WhatsApp number first.");
      return;
    }
    if (channel === "email" && !email.trim().includes("@")) {
      setNote("Enter an email address first.");
      return;
    }
    if (channel === "whatsapp" && normalizeWhatsApp(phone).length < 9) {
      setNote("That number looks too short.");
      return;
    }
    setBusy(true);
    setNote("");
    try {
      const link = await createShareLink({ data: { kind, docId } });
      const url = `${window.location.origin}${link.path}`;
      const text = [title, messageLine, url].filter(Boolean).join("\n");
      await logSend({ data: { entity, entityId: docId, channel } }).catch(() => undefined);
      if (channel === "whatsapp") {
        const num = normalizeWhatsApp(phone);
        window.open(`https://wa.me/${num}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
        setNote("Opening WhatsApp with the share link…");
      } else {
        setNote("Sending email via Resend…");
        const res = await sendDocumentEmail({
          data: {
            to: email.trim(),
            entity,
            entityId: docId,
            title,
            kind,
            message: messageLine,
          },
        }).catch((err: unknown) => ({
          ok: false as const,
          error: err instanceof Error ? err.message : "Request failed",
        }));

        if (res.ok) {
          setNote("✓ Branded email sent successfully!");
        } else {
          const subject = encodeURIComponent(title);
          const body = encodeURIComponent(text);
          window.location.href = `mailto:${email.trim()}?subject=${subject}&body=${body}`;
          setNote(`Resend notice: ${res.error || "Not configured"}. Opened email client instead.`);
        }
      }
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Could not create the share link.");
    } finally {
      setBusy(false);
    }
  };

  /** Native Web Share API — available on modern mobile browsers */
  const nativeShare = async () => {
    if (!("share" in navigator)) return;
    setBusy(true);
    setNote("");
    try {
      const link = await createShareLink({ data: { kind, docId } });
      const url = `${window.location.origin}${link.path}`;
      await navigator.share({ title, text: [title, messageLine].filter(Boolean).join("\n"), url });
      await logSend({ data: { entity, entityId: docId, channel: "whatsapp" } }).catch(() => undefined);
    } catch (e) {
      // User cancelled — not an error
      if (e instanceof Error && e.name !== "AbortError") {
        setNote(e.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const supportsNativeShare = typeof navigator !== "undefined" && "share" in navigator;

  return (
    <>
      <Button variant="ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        Send
      </Button>
      {open ? (
        <div className="mt-1 w-full basis-full">
          <Panel
            title={`Send ${title}`}
            action={
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex size-7 items-center justify-center rounded-full text-muted hover:bg-muted/15 hover:text-ink transition-colors font-bold text-sm"
                aria-label="Close"
              >
                ✕
              </button>
            }
          >
            {/* Native share — shown on mobile browsers that support it */}
            {supportsNativeShare && (
              <button
                type="button"
                onClick={() => void nativeShare()}
                disabled={busy}
                className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm font-semibold text-gold-deep shadow-sm transition hover:bg-gold/20 active:scale-[0.98] disabled:opacity-50"
              >
                <span>📤</span> Share via Phone (WhatsApp, SMS, Email…)
              </button>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="WhatsApp number">
                <TextInput
                  inputMode="tel"
                  placeholder="0712 345 678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </Field>
              <Field label="Email">
                <TextInput
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void send("whatsapp")}
                disabled={busy}
                className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 active:scale-[0.98] disabled:opacity-50"
              >
                <span>💬 WhatsApp Share</span>
              </button>
              <Button variant="ghost" onClick={() => void send("email")} disabled={busy}>
                Send by email
              </Button>
            </div>
            {note ? <p className="mt-2 text-sm text-muted">{note}</p> : null}
          </Panel>
        </div>
      ) : null}
    </>
  );
}
