import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { TextInput } from "./ui";

/** Search box + filter pills + primary action, shared by every list page. */
export function Toolbar({
  query,
  onQuery,
  placeholder = "Search…",
  children,
}: {
  query?: string;
  onQuery?: (value: string) => void;
  placeholder?: string;
  children?: ReactNode;
}) {
  return (
    <div className="no-print mb-4 flex flex-wrap items-center gap-2">
      {onQuery ? (
        <TextInput
          value={query ?? ""}
          onChange={(e) => onQuery(e.target.value)}
          placeholder={placeholder}
          className="max-w-64"
          aria-label={placeholder}
        />
      ) : null}
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

/** One filter pill inside Toolbar children. */
export function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-semibold uppercase tracking-wide ${
        active ? "border-gold bg-gold/15 text-gold-deep" : "border-line bg-card text-muted hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

/** Responsive list row: card on mobile, grid columns on desktop. */
export function RowLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to as "/"}
      className="grid gap-1 rounded-xl border border-line bg-card p-3 text-sm shadow-sm hover:border-gold sm:grid-cols-[1fr_auto] sm:items-center"
    >
      {children}
    </Link>
  );
}

/** Detail page header: back link, title, status pill slot, action buttons. */
export function DetailHeader({
  backTo,
  backLabel,
  title,
  subtitle,
  pill,
  actions,
}: {
  backTo: string;
  backLabel: string;
  title: string;
  subtitle?: ReactNode;
  pill?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="no-print mb-5 grid gap-3">
      <Link to={backTo as "/"} className="inline-flex w-fit items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> {backLabel}
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-balance">{title}</h1>
            {pill}
          </div>
          {subtitle ? <p className="text-sm text-muted">{subtitle}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>
    </div>
  );
}

/** Simple label/value grid used across detail pages. */
export function Facts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label} className="flex justify-between gap-3 border-b border-line/60 py-1.5">
          <dt className="text-muted">{item.label}</dt>
          <dd className="text-right font-medium">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
