import { useState, useEffect } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";
import {
  AlertTriangle,
  WifiOff,
  FileQuestion,
  RotateCw,
  Home,
  ArrowLeft,
  Phone,
  MessageCircle,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Truck,
  Receipt,
  Users,
} from "lucide-react";
import { getPendingQueue } from "@/lib/offline-outbox";

/**
 * Clean helper to extract human-readable error messages
 */
export function formatErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return "An unexpected error occurred. Try reloading the page.";
}

/**
 * Detects whether an error is caused by lost connectivity / network downtime
 */
export function isNetworkError(error: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const msg = formatErrorMessage(error).toLowerCase();
  return (
    msg.includes("failed to fetch") ||
    msg.includes("network") ||
    msg.includes("offline") ||
    msg.includes("econnrefused") ||
    msg.includes("load failed") ||
    msg.includes("timeout") ||
    msg.includes("err_connection")
  );
}

/**
 * 404 — Not Found Page Component
 * Used for unmatched URLs and throw notFound() across TanStack Router.
 */
export function NotFoundPage() {
  const router = useRouter();

  return (
    <main className="flex min-h-[85vh] flex-col items-center justify-center px-4 py-12 text-center sm:px-6">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-xl sm:p-8">
        {/* Brand Mark Emblem */}
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl border border-gold/40 bg-gold/10 text-gold shadow-inner">
          <FileQuestion className="size-8" strokeWidth={1.8} />
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1 text-xs font-semibold uppercase tracking-wider text-muted">
          <span>Error 404</span>
          <span>•</span>
          <span>Not Found</span>
        </div>

        <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Document or Page Not Found
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-muted">
          The quotation, invoice, delivery note, or desk view you requested does not exist, has been archived, or the link may have expired.
        </p>

        {/* Quick Route Cards */}
        <div className="mt-6 grid grid-cols-2 gap-2 text-left text-xs">
          <Link
            to="/quotes"
            className="flex items-center gap-2 rounded-xl border border-line bg-paper p-2.5 transition hover:border-gold hover:bg-gold/5"
          >
            <FileText className="size-4 shrink-0 text-gold" />
            <div>
              <div className="font-semibold text-ink">Quotations</div>
              <div className="text-[10px] text-muted">Browse saved quotes</div>
            </div>
          </Link>

          <Link
            to="/deliveries"
            className="flex items-center gap-2 rounded-xl border border-line bg-paper p-2.5 transition hover:border-gold hover:bg-gold/5"
          >
            <Truck className="size-4 shrink-0 text-gold" />
            <div>
              <div className="font-semibold text-ink">Deliveries</div>
              <div className="text-[10px] text-muted">Track delivery notes</div>
            </div>
          </Link>

          <Link
            to="/invoices"
            className="flex items-center gap-2 rounded-xl border border-line bg-paper p-2.5 transition hover:border-gold hover:bg-gold/5"
          >
            <Receipt className="size-4 shrink-0 text-gold" />
            <div>
              <div className="font-semibold text-ink">Invoices</div>
              <div className="text-[10px] text-muted">Billing & statements</div>
            </div>
          </Link>

          <Link
            to="/clients"
            className="flex items-center gap-2 rounded-xl border border-line bg-paper p-2.5 transition hover:border-gold hover:bg-gold/5"
          >
            <Users className="size-4 shrink-0 text-gold" />
            <div>
              <div className="font-semibold text-ink">Clients</div>
              <div className="text-[10px] text-muted">Client accounts</div>
            </div>
          </Link>
        </div>

        {/* Action Controls */}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => router.history.back()}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-line bg-paper px-4 py-2.5 text-xs font-semibold text-ink shadow-sm transition hover:bg-line/40"
          >
            <ArrowLeft className="size-3.5" />
            <span>Go Back</span>
          </button>

          <Link
            to="/"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gold px-4 py-2.5 text-xs font-semibold text-on-gold shadow-md transition hover:opacity-95"
          >
            <Home className="size-3.5" />
            <span>Desk Home</span>
          </Link>
        </div>
      </div>
    </main>
  );
}

/**
 * 500 / Runtime Error Boundary Component
 * Catches unhandled exceptions, server loader failures, or network interruptions.
 */
export function AppErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const [showDetails, setShowDetails] = useState(false);
  const [copied, setCopied] = useState(false);
  const [queueCount, setQueueCount] = useState(0);

  const isNetwork = isNetworkError(error);
  const message = formatErrorMessage(error);
  const stack = error instanceof Error ? error.stack : null;

  useEffect(() => {
    try {
      const q = getPendingQueue();
      setQueueCount(q.length);
    } catch {
      setQueueCount(0);
    }
  }, []);

  const handleCopy = () => {
    const text = `TouchDesk Error:\n${message}\n\nStack:\n${stack || "None"}\n\nURL: ${
      typeof window !== "undefined" ? window.location.href : ""
    }`;
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRetry = () => {
    if (reset) {
      reset();
    } else {
      router.invalidate();
    }
  };

  return (
    <main className="flex min-h-[85vh] flex-col items-center justify-center px-4 py-12 text-center sm:px-6">
      <div className="mx-auto w-full max-w-lg rounded-2xl border border-line bg-card p-6 shadow-xl sm:p-8">
        {/* Error Icon */}
        <div
          className={`mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl border shadow-inner ${
            isNetwork
              ? "border-amber-500/40 bg-amber-500/10 text-amber-500"
              : "border-danger/40 bg-danger/10 text-danger"
          }`}
        >
          {isNetwork ? (
            <WifiOff className="size-8" strokeWidth={1.8} />
          ) : (
            <AlertTriangle className="size-8" strokeWidth={1.8} />
          )}
        </div>

        {/* Badge */}
        <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1 text-xs font-semibold uppercase tracking-wider text-muted">
          <span>{isNetwork ? "Offline / Network Downtime" : "Service Disruption"}</span>
        </div>

        {/* Title */}
        <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          {isNetwork ? "Connection Unavailable" : "Something went wrong"}
        </h1>

        {/* Description */}
        <p className="mt-3 text-sm leading-relaxed text-muted">
          {isNetwork
            ? "TouchDesk cannot reach the server right now. Check your Wi-Fi or cellular network. Any drafts, signatures, or local edits remain safely preserved."
            : message}
        </p>

        {isNetwork && queueCount > 0 && (
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
            <strong>{queueCount} pending action{queueCount > 1 ? "s" : ""}</strong> queued locally in your browser. They will sync automatically as soon as your connection resumes.
          </div>
        )}

        {/* Action Controls */}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gold px-4 py-2.5 text-xs font-semibold text-on-gold shadow-md transition hover:opacity-95"
          >
            <RotateCw className="size-3.5" />
            <span>Try Again</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (typeof window !== "undefined") window.location.reload();
            }}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-line bg-paper px-4 py-2.5 text-xs font-semibold text-ink shadow-sm transition hover:bg-line/40"
          >
            <RotateCw className="size-3.5" />
            <span>Reload Page</span>
          </button>

          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-paper px-4 py-2.5 text-xs font-semibold text-ink shadow-sm transition hover:bg-line/40"
          >
            <Home className="size-3.5" />
            <span>Home</span>
          </Link>
        </div>

        {/* Technical Details Accordion */}
        <div className="mt-6 border-t border-line pt-4 text-left">
          <button
            type="button"
            onClick={() => setShowDetails(!showDetails)}
            className="inline-flex w-full items-center justify-between text-xs text-muted hover:text-ink"
          >
            <span>Technical details</span>
            {showDetails ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>

          {showDetails && (
            <div className="mt-3 rounded-xl border border-line bg-paper p-3 text-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold text-muted">Error Trace</span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted hover:bg-line/50 hover:text-ink"
                >
                  {copied ? <Check className="size-3 text-ok" /> : <Copy className="size-3" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>
              <pre className="max-h-40 overflow-auto font-mono text-[11px] text-muted whitespace-pre-wrap break-all">
                {stack || message}
              </pre>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

/**
 * Public Document Error Card
 * Shown to clients opening shared quotes, invoices, or delivery notes via link
 * when the token is missing, invalid, expired, or server has an issue.
 */
export function PublicDocError({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-paper px-4 py-12 text-center">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-xl sm:p-8">
        {/* Touchline Gold Mark */}
        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl border border-gold/40 bg-gold/10 text-gold shadow-inner">
          <FileQuestion className="size-7" strokeWidth={1.8} />
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1 text-xs font-semibold uppercase tracking-wider text-muted">
          <span>Touchline Document Service</span>
        </div>

        <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-ink">
          Document Unavailable
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-muted">
          {message ||
            "This document link has expired, was revoked, or the web address is incomplete. Please contact Touchline Branding Ltd to request a fresh copy."}
        </p>

        {/* Action Controls */}
        <div className="mt-6 flex flex-col gap-2">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gold px-4 py-2.5 text-xs font-semibold text-on-gold shadow-md transition hover:opacity-95"
            >
              <RotateCw className="size-3.5" />
              <span>Retry Opening Document</span>
            </button>
          )}

          <a
            href="https://wa.me/254722668696?text=Hello%20Touchline%2C%20I%20am%20having%20an%20issue%20accessing%20my%20document%20link."
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-[#25D366]/10 px-4 py-2.5 text-xs font-semibold text-[#128C7E] transition hover:bg-[#25D366]/20"
          >
            <MessageCircle className="size-3.5" />
            <span>Chat on WhatsApp (+254 722 668 696)</span>
          </a>

          <a
            href="tel:+254722668696"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-paper px-4 py-2.5 text-xs font-semibold text-ink transition hover:bg-line/40"
          >
            <Phone className="size-3.5" />
            <span>Call Touchline (+254 722 668 696)</span>
          </a>
        </div>

        <div className="mt-6 border-t border-line pt-4 text-[11px] text-muted">
          Touchline Branding Limited • Nairobi, Kenya
        </div>
      </div>
    </main>
  );
}

