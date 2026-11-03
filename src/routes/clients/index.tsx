import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageTitle, Shell } from "@/components/shell";
import { RowLink, Toolbar } from "@/components/list";
import { Button, Empty, Money, Pill } from "@/components/ui";
import { listClients } from "@/lib/touchline/api";
import type { Client } from "@/lib/touchline/types";

export const Route = createFileRoute("/clients/")({ component: ClientsPage });

type ClientRow = Client & { outstandingCents: number };

function flagTone(flag: string) {
  return flag === "active" ? "ok" : flag === "slow" ? "gold" : "danger";
}

function ClientsPage() {
  return (
    <Shell>
      <ClientsList />
    </Shell>
  );
}

function ClientsList() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<ClientRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = () => {
    setLoaded(false);
    listClients({ data: query })
      .then((next) => {
        setRows(next);
        setLoaded(true);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Could not load clients");
        setLoaded(true);
      });
  };

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(load, 300);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [query]);

  const filtered = useMemo(() => rows, [rows]);

  return (
    <div className="grid gap-4">
      <PageTitle title="Clients">
        <Button onClick={() => navigate({ to: "/clients/new", params: {} } as never)}>New client</Button>
      </PageTitle>
      <Toolbar query={query} onQuery={setQuery} placeholder="Search clients…" />
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {!loaded ? <p className="text-sm text-muted">Loading clients…</p> : null}
      {loaded && !error ? (
        filtered.length ? (
          <div className="grid gap-2">
            {filtered.map((row) => (
              <RowLink key={row.id} to={`/clients/${row.id}`}>
                <div className="min-w-0">
                  <p className="font-display font-semibold">{row.name}</p>
                  <p className="text-xs text-muted">
                    {row.tradingName ? `Trading as ${row.tradingName} · ` : ""}{row.town || "—"}
                    {row.clientType ? ` · ${row.clientType}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Pill tone={flagTone(row.flag)}>{row.flag}</Pill>
                  <Money cents={row.outstandingCents ?? 0} />
                </div>
              </RowLink>
            ))}
          </div>
        ) : (
          <Empty text="No clients match." />
        )
      ) : null}
    </div>
  );
}
