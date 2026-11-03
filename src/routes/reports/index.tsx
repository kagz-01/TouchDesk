import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Shell } from "@/components/shell";
import { Button, Empty, Money, Panel, statusTone } from "@/components/ui";
import { formatKes } from "@/lib/touchline/money";
import { report } from "@/lib/touchline/api";

export const Route = createFileRoute("/reports/")({ component: ReportsPage });

type SalesMonth = {
  month: string;
  branding: number;
  signage: number;
};
type Conversion = {
  approved: number;
  rejected: number;
  expired: number;
  sent: number;
  draft: number;
};
type Vat = {
  taxableCents: number;
  outputVatCents: number;
};
type Aging = {
  current: number;
  d30: number;
  d60: number;
  d90: number;
  d90plus: number;
};
type TopClient = {
  name: string;
  billed: number;
  balance: number;
};
type Payment = {
  method: string;
  amountCents: number;
};
type ProfitRow = {
  job: string;
  revenueCents: number;
  costCents: number;
  profitCents: number;
};
type ReportData = {
  salesByMonth: SalesMonth[];
  conversion: Conversion;
  vat: Vat;
  aging: Aging;
  clients: TopClient[];
  payments: Payment[];
  profit: ProfitRow[] | null;
};

function ReportsPage() {
  const [data, setData] = useState<ReportData | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;
    report()
      .then((next) => {
        if (mounted) setData(next);
      })
      .catch(() => {
        // Report load failure is non-fatal.
      })
      .then(() => {
        if (mounted) setLoaded(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (!loaded) {
    return (
      <Shell>
        <PageTitle title="Reports" />
        <p className="text-sm text-muted">Compiling the report…</p>
      </Shell>
    );
  }
  const r = data;
  if (!r) {
    return (
      <Shell>
        <PageTitle title="Reports" />
        <p className="text-sm text-muted">The report could not be compiled.</p>
      </Shell>
    );
  }

  const allValues = r.salesByMonth.flatMap((m) => [m.branding, m.signage]);
  const max = Math.max(1, ...allValues);
  const monthLabel = (month: string) => {
    const d = new Date(`${month}-01`);
    return d.toLocaleDateString("en-KE", { month: "short", year: "2-digit" });
  };

  return (
    <Shell>
      <PageTitle title="Reports">
        <span className="no-print">
          <Button onClick={() => window.print()}>Print or save PDF</Button>
        </span>
      </PageTitle>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Approved" value={r.conversion.approved} tone={statusTone("approved")} />
        <StatCard label="Rejected" value={r.conversion.rejected} tone={statusTone("rejected")} />
        <StatCard label="Expired" value={r.conversion.expired} tone={statusTone("expired")} />
        <StatCard label="Sent" value={r.conversion.sent} tone={statusTone("sent")} />
        <StatCard label="Draft" value={r.conversion.draft} tone={statusTone("draft")} />
      </section>

      <Panel title="Sales by month">
        <p className="text-sm text-muted mb-4">
          Each bar's width is its share of the month's largest division. Branding in gold, signage
          in ink.
        </p>
        <div className="grid gap-3">
          {r.salesByMonth.map((m) => {
            const brandingPct = Math.round((m.branding / max) * 100);
            const signagePct = Math.round((m.signage / max) * 100);
            return (
              <div key={m.month} className="flex items-end gap-4 min-h-24">
                <span className="w-20 text-sm text-muted">{monthLabel(m.month)}</span>
                <div className="flex-1 grid grid-cols-2 gap-2">
                  <Bar value={m.branding} pct={brandingPct} label={formatKes(m.branding)} tone="gold" />
                  <Bar value={m.signage} pct={signagePct} label={formatKes(m.signage)} tone="ink" />
                </div>
              </div>
            );
          })}
          {r.salesByMonth.length === 0 && <Empty text="No sales to chart." />}
        </div>
      </Panel>

      <Panel title="VAT">
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div className="border-b border-line/60 py-2">
            <dt className="text-muted">Taxable</dt>
            <dd className="text-right font-medium"><Money cents={r.vat.taxableCents} /></dd>
          </div>
          <div className="border-b border-line/60 py-2">
            <dt className="text-muted">Output VAT</dt>
            <dd className="text-right font-medium"><Money cents={r.vat.outputVatCents} /></dd>
          </div>
          <div className="border-b border-line/60 py-2">
            <dt className="text-muted font-semibold">Total</dt>
            <dd className="text-right font-semibold text-ink">
              <Money cents={r.vat.taxableCents + r.vat.outputVatCents} />
            </dd>
          </div>
        </dl>
      </Panel>

      <Panel title="Aging">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left text-muted">
              <th className="text-left py-2 pr-4">Bucket</th>
              <th className="text-right py-2 pr-4">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-line/60">
              <td className="py-2 pr-4">Current</td>
              <td className="py-2 text-right text-muted pr-4"><Money cents={r.aging.current} /></td>
            </tr>
            <tr className="border-b border-line/60">
              <td className="py-2 pr-4">1 – 30 days</td>
              <td className={`py-2 text-right text-danger pr-4 font-medium`}>
                <Money cents={r.aging.d30} />
              </td>
            </tr>
            <tr className="border-b border-line/60">
              <td className="py-2 pr-4">31 – 60 days</td>
              <td className={`py-2 text-right text-danger pr-4 font-medium`}>
                <Money cents={r.aging.d60} />
              </td>
            </tr>
            <tr className="border-b border-line/60">
              <td className="py-2 pr-4">61 – 90 days</td>
              <td className={`py-2 text-right text-danger pr-4 font-medium`}>
                <Money cents={r.aging.d90} />
              </td>
            </tr>
            <tr className="border-b border-line/60">
              <td className="py-2 pr-4">Over 90 days</td>
              <td className={`py-2 text-right text-danger pr-4 font-medium`}>
                <Money cents={r.aging.d90plus} />
              </td>
            </tr>
          </tbody>
        </table>
      </Panel>

      <Panel title="Top clients">
        {r.clients.length ? (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left text-muted">
                <th className="text-left py-2 pr-4">Client</th>
                <th className="text-right py-2 pr-4">Billed</th>
                <th className="text-right py-2 pr-4">Balance</th>
              </tr>
            </thead>
            <tbody>
              {r.clients.map((c) => (
                <tr key={c.name} className="border-b border-line/60">
                  <td className="py-2 pr-4">{c.name}</td>
                  <td className="py-2 text-right pr-4"><Money cents={c.billed} /></td>
                  <td className={`py-2 text-right pr-4 ${c.balance > 0 ? "text-danger font-medium" : "text-muted"}`}>
                    <Money cents={c.balance} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text="No clients with sales." />
        )}
      </Panel>

      <Panel title="Payments by method">
        {r.payments.length ? (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left text-muted">
                <th className="text-left py-2 pr-4">Method</th>
                <th className="text-right py-2 pr-4">Received</th>
              </tr>
            </thead>
            <tbody>
              {r.payments.map((p) => (
                <tr key={p.method} className="border-b border-line/60">
                  <td className="py-2 pr-4">{p.method}</td>
                  <td className="py-2 text-right pr-4"><Money cents={p.amountCents} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text="No posted payments." />
        )}
      </Panel>

      {r.profit ? (
        <Panel title="Profit by job (boss)">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left text-muted">
                <th className="text-left py-2 pr-4">Job</th>
                <th className="text-right py-2 pr-4">Revenue</th>
                <th className="text-right py-2 pr-4">Cost</th>
                <th className="text-right py-2 pr-4">Profit</th>
              </tr>
            </thead>
            <tbody>
              {r.profit.map((p) => (
                <tr key={p.job} className="border-b border-line/60">
                  <td className="py-2 pr-4 text-pretty">{p.job}</td>
                  <td className="py-2 text-right pr-4"><Money cents={p.revenueCents} /></td>
                  <td className="py-2 text-right pr-4"><Money cents={p.costCents} /></td>
                  <td className={`py-2 text-right pr-4 font-medium ${p.profitCents < 0 ? "text-danger" : "text-ok"}`}>
                    <Money cents={p.profitCents} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : null}
    </Shell>
  );
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "muted" | "gold" | "ok" | "danger";
}) {
  return (
    <section className="rounded-xl border border-line bg-card p-4">
      <p className="text-sm text-muted">{label}</p>
      <div className="mt-1 flex items-baseline gap-2">
        <span className={`font-display text-2xl font-bold text-ink tabular-nums ${toneColor(tone)}`}>
          {value}
        </span>
      </div>
    </section>
  );
}

function toneColor(tone: "muted" | "gold" | "ok" | "danger"): string {
  return {
    muted: "text-muted",
    gold: "text-gold-deep",
    ok: "text-ok",
    danger: "text-danger",
  }[tone];
}

function Bar({
  value,
  pct,
  label,
  tone,
}: {
  value: number;
  pct: number;
  label: string;
  tone: "gold" | "ink";
}) {
  return (
    <div className="flex flex-col gap-1">
      <div
        className={`rounded-full h-6 ${tone === "gold" ? "bg-gold" : "bg-ink"}`}
        style={{ width: `${pct}%` }}
      />
      <span className="text-xs text-muted tabular-nums">{value ? label : "–"}</span>
    </div>
  );
}
