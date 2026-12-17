import { useEffect, useState } from "react";
import { toast } from "sonner";
import { customerPortalRegistrationUrl } from "@/lib/customer-portal-url";
import {
  createShareLink,
  getClient,
  listShareLinks,
  logSend,
  revokeShareLink,
  sendDocumentEmail,
} from "@/lib/touchline/api";
import { Button, Field, Panel, TextInput, triggerHaptic } from "./ui";

type ManagedShareLink = {
  token: string;
  path: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string;
  accessCount: number;
  lastAccessedAt: string;
  active: boolean;
};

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
  clientId,
}: {
  kind: string;
  entity: string;
  docId: string;
  title: string;
  messageLine?: string;
  defaultPhone?: string;
  defaultEmail?: string;
  clientId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState(defaultPhone);
  const [email, setEmail] = useState(defaultEmail);
  const [contacts, setContacts] = useState<{ id: string; name: string; phone?: string; email?: string }[]>([]);
  const [clientName, setClientName] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState("");

  useEffect(() => {
    if (defaultPhone) setPhone(defaultPhone);
  }, [defaultPhone]);

  useEffect(() => {
    if (defaultEmail) setEmail(defaultEmail);
  }, [defaultEmail]);

  useEffect(() => {
    setShareUrl("");
    setNote("");
  }, [docId, kind]);

  useEffect(() => {
    if (!clientId) return;
    getClient({ data: clientId })
      .then((res) => {
        if (!res?.client) return;
        setClientName(res.client.name || "");
        const cl = res.client;
        const list = (cl.contacts || []).map((c) => ({
          id: c.id,
          name: c.name,
          phone: c.phone || c.whatsapp || "",
          email: c.email || "",
        }));
        setContacts(list);
        if (!defaultPhone) {
          const primary = cl.contacts?.find((c) => (
            kind === "invoice" || kind === "receipt" || kind === "statement"
              ? c.primaryInvoices
              : c.primaryQuotes
          )) || cl.contacts?.[0];
          const autoPhone = primary?.phone || primary?.whatsapp || cl.primaryPhone || "";
          if (autoPhone) setPhone(autoPhone);
        }
        if (!defaultEmail) {
          const primary = cl.contacts?.find((c) => (
            kind === "invoice" || kind === "receipt" || kind === "statement"
              ? c.primaryInvoices
              : c.primaryQuotes
          )) || cl.contacts?.[0];
          const autoEmail = primary?.email || cl.primaryEmail || "";
          if (autoEmail) setEmail(autoEmail);
        }
      })
      .catch(() => {
        setNote("Saved client contacts could not be loaded. You can enter the recipient details manually.");
      });
  }, [clientId, defaultEmail, defaultPhone, kind]);

  const copyLink = async () => {
    if (busy) return;
    setBusy(true);
    setNote("");
    try {
      let url = shareUrl;
      if (!url) {
        const link = await createShareLink({ data: { kind, docId } });
        url = `${window.location.origin}${link.path}`;
        setShareUrl(url);
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      triggerHaptic("success");
      toast.success("Public link copied to clipboard!");
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Could not copy link.");
      toast.error("Could not copy link");
    } finally {
      setBusy(false);
    }
  };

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
    if (channel === "whatsapp" && email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setNote("Correct the customer email or clear it before sharing on WhatsApp.");
      return;
    }
    if (channel === "whatsapp" && normalizeWhatsApp(phone).length < 9) {
      setNote("That number looks too short.");
      return;
    }
    setBusy(true);
    setNote("");
    try {
      let url = shareUrl;
      if (!url) {
        const link = await createShareLink({ data: { kind, docId } });
        url = `${window.location.origin}${link.path}`;
        setShareUrl(url);
      }

      const recipientEmail = email.trim() || undefined;
      const accountUrl = customerPortalRegistrationUrl(recipientEmail);
      const text = [
        title,
        messageLine,
        url,
        ...(accountUrl ? [
          recipientEmail
            ? "Keep your Touchline documents and updates in one place. Create an account using the email address you gave us:"
            : "Create a Touchline account using the email address linked to your client record. If no email is on file, ask the team to add one:",
          accountUrl,
        ] : []),
      ].filter(Boolean).join("\n\n");

      if (channel === "whatsapp") {
        await logSend({
          data: { entity, entityId: docId, channel, recipientEmail },
        });
        const num = normalizeWhatsApp(phone);
        window.open(`https://wa.me/${num}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
        setNote(accountUrl
          ? `Opening WhatsApp. This ${title.toLowerCase()} is linked to the account email you entered.`
          : "Opening WhatsApp with the public document link. The client can still create an account to track shared updates.");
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
          const portalLinked = "portalLinked" in res ? res.portalLinked : undefined;
          const portalLinkWarning = "portalLinkWarning" in res ? res.portalLinkWarning : undefined;
          setNote(portalLinked === false
            ? `Email sent. ${portalLinkWarning || "We could not confirm the customer-account link."}`
            : portalLinked
              ? "Email sent. This document is also available in the customer account for this email."
              : "Branded email sent successfully.");
        } else {
          let portalWarning = "";
          try {
            await logSend({
              data: { entity, entityId: docId, channel, recipientEmail: email.trim() },
            });
          } catch {
            portalWarning = " We could not confirm that the document will appear in the customer account.";
          }
          const subject = encodeURIComponent(title);
          const body = encodeURIComponent(text);
          window.location.href = `mailto:${email.trim()}?subject=${subject}&body=${body}`;
          setNote(`Resend notice: ${res.error || "Not configured"}. Opened email client instead.${portalWarning}`);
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
      setShareUrl(url);
      const recipientEmail = email.trim() || undefined;
      const accountUrl = customerPortalRegistrationUrl(recipientEmail);
      await navigator.share({
        title,
        text: [
          title,
          messageLine,
          ...(accountUrl ? [
            recipientEmail
              ? "Keep your Touchline documents and updates in one place. Create an account using the email address you gave us:"
              : "Create a Touchline account using the email address linked to your client record. If no email is on file, ask the team to add one:",
            accountUrl,
          ] : []),
        ].filter(Boolean).join("\n\n"),
        url,
      });
      await logSend({
        data: {
          entity,
          entityId: docId,
          channel: "share_sheet",
          recipientEmail,
        },
      });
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
            {/* 1-Tap Copy Public Client Link */}
            <div className="mb-3 flex items-center justify-between gap-2.5 rounded-xl border border-line bg-background/60 p-2.5 shadow-2xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-base shrink-0">🔗</span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ink truncate">
                    {copied ? "✓ Copied to clipboard!" : "Public Client Link"}
                  </p>
                  <p className="text-[11px] text-muted truncate">
                    Direct link for customer to view, accept, or sign
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void copyLink()}
                disabled={busy}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold shadow-2xs transition-all active:scale-95 ${
                  copied
                    ? "bg-emerald-600 text-white"
                    : "bg-action text-on-action hover:bg-action/90"
                }`}
              >
                <span>{copied ? "✓ Copied" : "Copy Link"}</span>
              </button>
            </div>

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

            {/* Imported Client Contacts */}
            {contacts.length > 0 && (
              <div className="mb-3 rounded-xl border border-line/60 bg-paper/50 p-2.5">
                <p className="text-[11px] font-bold text-muted mb-1.5 flex items-center gap-1">
                  <span>🏢</span>
                  <span>Select Contact from {clientName || "Client"}:</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {contacts.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        if (c.phone) setPhone(c.phone);
                        if (c.email) setEmail(c.email);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-medium text-ink hover:border-action hover:text-action hover:bg-action/5 transition-all cursor-pointer shadow-2xs"
                    >
                      <span className="font-semibold">{c.name}</span>
                      {c.phone && <span className="font-mono text-[10px] text-muted">· {c.phone}</span>}
                    </button>
                  ))}
                </div>
              </div>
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

/**
 * Standalone 1-tap Copy Public Link button with instant haptic feedback & toast.
 * Replaces redundant share / send workflows across document pages.
 */
export function CopyLinkButton({
  kind,
  docId,
  className = "",
  label = "Copy Link",
  title,
}: {
  kind: string;
  docId: string;
  className?: string;
  label?: string;
  title?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [links, setLinks] = useState<ManagedShareLink[]>([]);
  const [linksBusy, setLinksBusy] = useState(false);

  const handleCopy = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const link = await createShareLink({ data: { kind, docId } });
      const url = `${window.location.origin}${link.path}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (manageOpen) await refreshLinks();
      triggerHaptic("success");
      toast.success("Public link copied to clipboard!");
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not copy link");
    } finally {
      setBusy(false);
    }
  };

  const refreshLinks = async () => {
    setLinksBusy(true);
    try {
      setLinks(await listShareLinks({ data: { kind, docId } }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load public links");
    } finally {
      setLinksBusy(false);
    }
  };

  const toggleManage = async () => {
    const opening = !manageOpen;
    setManageOpen(opening);
    if (opening) await refreshLinks();
  };

  const handleRevoke = async (shareToken: string) => {
    if (!window.confirm("Revoke this public link? Anyone using it will lose access.")) return;
    setLinksBusy(true);
    try {
      await revokeShareLink({ data: shareToken });
      await refreshLinks();
      toast.success("Public link revoked.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not revoke public link");
    } finally {
      setLinksBusy(false);
    }
  };

  const displayDate = (value: string) =>
    value ? new Date(value).toLocaleDateString() : "No expiry";

  return (
    <div className="inline-flex flex-col items-start">
      <div className="inline-flex items-center gap-1">
        <Button
          variant="ghost"
          onClick={() => void handleCopy()}
          disabled={busy}
          className={className}
          title={title || "Copy public link to clipboard"}
        >
          <span>🔗</span>
          <span>{copied ? "✓ Copied!" : label}</span>
        </Button>
        <Button variant="ghost" onClick={() => void toggleManage()} disabled={linksBusy}>
          {manageOpen ? "Close links" : "Manage links"}
        </Button>
      </div>
      {manageOpen ? (
        <div className="mt-2 w-full min-w-64 rounded-lg border border-border bg-background p-3 text-sm shadow-sm">
          <div className="mb-2 flex items-center justify-between gap-2">
            <strong>Public links</strong>
            <Button variant="ghost" onClick={() => void refreshLinks()} disabled={linksBusy}>
              Refresh
            </Button>
          </div>
          {linksBusy ? <p className="text-muted-foreground">Loading links…</p> : null}
          {!linksBusy && links.length === 0 ? (
            <p className="text-muted-foreground">No public links have been created.</p>
          ) : null}
          <ul className="space-y-2">
            {links.map((link) => (
              <li key={link.token} className="border-t border-border pt-2">
                <p>
                  {link.active ? "Active" : link.revokedAt ? "Revoked" : "Expired"}
                  {" · "}created {displayDate(link.createdAt)}
                </p>
                <p className="text-muted-foreground">
                  Expires {displayDate(link.expiresAt)} · {link.accessCount} access{link.accessCount === 1 ? "" : "es"}
                  {link.lastAccessedAt ? ` · last opened ${displayDate(link.lastAccessedAt)}` : ""}
                </p>
                <div className="mt-1 flex gap-2">
                  {link.active ? (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        const url = `${window.location.origin}${link.path}`;
                        void navigator.clipboard.writeText(url).then(
                          () => toast.success("Public link copied to clipboard."),
                          () => toast.error("Could not copy public link"),
                        );
                      }}
                    >
                      Copy
                    </Button>
                  ) : null}
                  {link.active ? (
                    <Button variant="ghost" onClick={() => void handleRevoke(link.token)} disabled={linksBusy}>
                      Revoke
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
