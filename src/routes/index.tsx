import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { PageTitle, Shell, useWorkspace } from "@/components/shell";
import { Button, Empty, Money, Pill, Panel, statusTone } from "@/components/ui";
import { dashboard, listAudit } from "@/lib/touchline/api";

export const Route = createFileRoute("/")({ component: DashboardPage });

type AuditRow = {
  action: string;
  entity: string;
  entityId: string;
  detail: string;
  at: string;
  userId: string;
};

type Reminder = {
  tone: string;
  text: string;
  href: string;
};

type DashboardData = {
  quotesThisMonth: number;
  awaiting: number;
  approved: number;
  winRateBps: number;
  jobsDue: number;
  owedCents: number;
  overdueCents: number;
  reminders: Reminder[];
};

function DashboardPage() {
  const { role } = useWorkspace();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [activity, setActivity] = useState<AuditRow[] | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const next = await dashboard();
        if (mounted) setData(next);
      } catch {
        // Dashboard load failure is non-fatal; keep showing what we have.
      }
      try {
        const rows = await listAudit();
        if (mounted) setActivity(rows);
      } catch {
        // viewer throws — read-only, skip silently
      }
      if (mounted) setLoaded(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  if (!loaded) {
    return (
      <Shell>
        <PageTitle title="Dashboard" />
        <p className="text-sm text-muted">Opening the dashboard…</p>
      </Shell>
    );
  }
  const d = data;
  if (!d) {
    return (
      <Shell>
        <PageTitle title="Dashboard" />
        <p className="text-sm text-muted">The dashboard could not be loaded.</p>
      </Shell>
    );
  }

  return (
    <Shell>
      <PageTitle title="Dashboard" />
      <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <StatCard label="Quotes this month" value={d.quotesThisMonth} />
        <StatCard label="Awaiting reply" value={<Pill tone={statusTone("sent")}>{d.awaiting}</Pill>} />
        <StatCard label="Approved" value={d.approved} />
        <StatCard label="Win rate" value={`${(d.winRateBps / 100).toFixed(0)}%`} />
        <StatCard label="Jobs due in 7 days" value={d.jobsDue} />
        <StatCard label="Owed money" value={<Money cents={d.owedCents} />} />
        <StatCard label="Overdue money" value={<Money cents={d.overdueCents} />} tone="danger" />
      </section>

      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Panel title="Reminders">
          {d.reminders.length ? (
            <ul className="grid gap-2">
              {d.reminders.map((r) => {
                const pillTone: "muted" | "gold" | "ok" | "danger" =
                  r.tone === "ink" ? "muted" : r.tone === "danger" ? "danger" : "gold";
                const statusWord =
                  r.tone === "ink" ? "Due" : r.tone === "danger" ? "Overdue" : "Awaiting";
                return (
                  <li key={r.href} className="rounded-xl border border-line bg-card p-3">
                    <Link to={r.href as "/"} className="block">
                      <div className="flex items-center gap-2">
                        <Pill tone={pillTone}>{statusWord}</Pill>
                        <p className="text-sm text-pretty">{r.text}</p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty text="No reminders." />
          )}
        </Panel>

        {role !== "viewer" ? (
          <Panel title="Quick actions">
            <div className="grid gap-2 sm:grid-cols-3">
              <Button variant="gold" onClick={() => navigate({ to: "/quotes/new" } as never)}>
                New quotation
              </Button>
              <Button variant="gold" onClick={() => navigate({ to: "/clients/new" } as never)}>
                New client
              </Button>
              <Button onClick={() => navigate({ to: "/stamps" as never })}>Stamps</Button>
            </div>
          </Panel>
        ) : null}

        <Panel title="Recent activity">
          {activity ? (
            activity.length ? (
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="text-left text-muted">
                    <th className="text-left py-2 pr-4">Action</th>
                    <th className="text-left py-2 pr-4">Entity</th>
                    <th className="text-left py-2 pr-4">Detail</th>
                    <th className="text-right py-2 pr-4">At</th>
                  </tr>
                </thead>
                <tbody>
                  {activity.map((row) => (
                    <tr key={`${row.at}-${row.entityId}`} className="border-b border-line/60">
                      <td className="py-2 pr-4">{row.action}</td>
                      <td className="py-2 pr-4">{row.entity}</td>
                      <td className="py-2 text-pretty pr-4">{row.detail}</td>
                      <td className="py-2 text-right text-muted pr-4">{row.at}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Empty text="No recent activity." />
            )
          ) : (
            <p className="text-sm text-muted">Loading activity…</p>
          )}
        </Panel>
      </section>
    </Shell>
  );
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: ReactNode;
  tone?: "danger";
}) {
  return (
    <section className="rounded-xl border border-line bg-card p-4">
      <p className="text-sm text-muted">{label}</p>
      <div className="mt-1 flex items-baseline gap-2">
        <span
          className={`font-display text-2xl font-bold text-ink tabular-nums ${
            tone === "danger" ? "text-danger" : ""
          }`}
        >
          {value}
        </span>
      </div>
    </section>
  );
}
