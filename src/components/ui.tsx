import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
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

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "gold" | "ghost" | "danger" }) {
  const look = {
    primary: "bg-action text-on-action",
    gold: "bg-gold text-on-gold",
    ghost: "border border-line bg-card text-ink",
    danger: "bg-danger text-on-action",
  }[variant];
  return (
    <button
      {...props}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 font-display text-sm font-semibold tracking-wide transition hover:opacity-90 disabled:opacity-50 ${look} ${className}`}
    />
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

const control = "min-h-11 w-full rounded-xl border border-line bg-card px-3 text-ink outline-none focus:border-gold";

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function TextInput(props, ref) {
    return <input ref={ref} {...props} className={`${control} ${props.className ?? ""}`} />;
  }
);

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${control} min-h-28 py-2 ${props.className ?? ""}`} />;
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
    muted: "bg-paper text-muted",
    gold: "bg-gold/15 text-gold-deep",
    ok: "bg-ok/10 text-ok",
    danger: "bg-danger/10 text-danger",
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

export function Empty({ text }: { text: string }) {
  return <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">{text}</p>;
}
