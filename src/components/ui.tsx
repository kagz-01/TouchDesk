import { forwardRef, useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { toast } from "sonner";

export async function run<T>(ok: string, action: () => Promise<T>): Promise<T | undefined> {
  try {
    const result = await action();
    if (ok) toast.success(ok);
    return result;
  } catch (error) {
    toast.error(error instanceof Error ? error.message : "Something went wrong");
    return undefined;
  }
}

/** Minimum touch target: 48px height for fat fingers (HCI best practice). */
const MIN_TOUCH = "min-h-12";

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "gold" | "ghost" | "danger" }) {
  const look = {
    primary: "bg-action text-on-action",
    gold:    "bg-gold text-on-gold",
    ghost:   "border border-line bg-card text-ink",
    danger:  "bg-danger text-on-action",
  }[variant];
  return (
    <button
      {...props}
      className={`inline-flex ${MIN_TOUCH} items-center justify-center gap-2 rounded-xl px-5 font-display text-sm font-semibold tracking-wide transition active:scale-95 hover:opacity-90 disabled:pointer-events-none disabled:opacity-50 ${look} ${className}`}
    />
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted/70 leading-snug">{hint}</span>}
    </label>
  );
}

/** Base control styles — min-h-12 for 48dp touch targets on mobile. */
const control = `${MIN_TOUCH} w-full rounded-xl border border-line bg-card px-3 text-base text-ink outline-none focus:border-gold focus-visible:ring-2 focus-visible:ring-gold/40 sm:text-sm`;

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function TextInput(props, ref) {
    return <input ref={ref} {...props} className={`${control} ${props.className ?? ""}`} />;
  }
);

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${control} min-h-28 py-3 ${props.className ?? ""}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`${control} appearance-none bg-[radial-gradient(ellipse_at_right,_var(--tw-gradient-stops))] pr-8 cursor-pointer ${props.className ?? ""}`}
      style={{
        backgroundImage: `url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238d6916' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e")`,
        backgroundRepeat: "no-repeat",
        backgroundPosition: "right 0.75rem center",
        backgroundSize: "1rem",
        ...props.style,
      }}
    />
  );
}

export function Money({ cents }: { cents: number }) {
  const neg = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const whole = Math.floor(abs / 100).toLocaleString("en-US");
  const frac = String(abs % 100).padStart(2, "0");
  return <span className="tabular-nums">{neg ? "-" : ""}KES {whole}.{frac}</span>;
}

export function Pill({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "gold" | "ok" | "danger" }) {
  const look = {
    muted:   "bg-paper text-muted",
    gold:    "bg-gold/15 text-gold-deep",
    ok:      "bg-ok/10 text-ok",
    danger:  "bg-danger/10 text-danger",
  }[tone];
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold uppercase tracking-wide ${look}`}>{children}</span>;
}

export function statusTone(status: string): "muted" | "gold" | "ok" | "danger" {
  if (["approved", "paid", "signed", "completed"].includes(status.toLowerCase())) return "ok";
  if (["overdue", "rejected", "void", "cancelled", "hold"].includes(status.toLowerCase())) return "danger";
  if (["sent", "viewed", "partial", "issued", "production / sourcing", "ready"].includes(status.toLowerCase())) return "gold";
  return "muted";
}

export function Panel({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-card p-4 shadow-sm sm:p-5">
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title ? <h2 className="font-display text-lg font-semibold">{title}</h2> : <span />}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Empty({
  text,
  icon,
  action,
}: {
  text: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-line px-4 py-10 text-center">
      {icon && <div className="text-muted/60">{icon}</div>}
      <p className="text-sm text-muted">{text}</p>
      {action && <div>{action}</div>}
    </div>
  );
}

/** Spinner for loading states. */
export function Spinner({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  );
}

/** Skeleton block for content loading placeholders. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-line/60 ${className}`} />;
}

/**
 * BottomSheet — slides up from the bottom on mobile, renders as a centered
 * dialog on desktop.  Swipe-to-dismiss is provided via the backdrop tap.
 */
export function BottomSheet({
  isOpen,
  onClose,
  title,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  // Prevent body scroll while open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl border border-line bg-card shadow-2xl animate-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle — mobile only */}
        <div className="flex justify-center pt-3 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-line" />
        </div>
        {title && (
          <div className="border-b border-line px-5 py-4">
            <h3 className="font-display text-lg font-bold text-ink">{title}</h3>
          </div>
        )}
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

/**
 * NetworkBanner — shows an offline warning when the browser loses connectivity.
 * Renders nothing while online.
 */
export function NetworkBanner() {
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);

  useEffect(() => {
    const on  = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online",  on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online",  on);
      window.removeEventListener("offline", off);
    };
  }, []);

  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed left-0 right-0 top-0 z-[100] flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <span className="inline-block size-2 rounded-full bg-white/70 animate-pulse" />
      You are offline — changes will sync when connection returns.
    </div>
  );
}
