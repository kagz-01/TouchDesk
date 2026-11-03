import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageTitle, Shell, useWorkspace } from "@/components/shell";
import { FilterButton, RowLink, Toolbar } from "@/components/list";
import { Button, Empty, Pill, statusTone } from "@/components/ui";
import { listDeliveries } from "@/lib/touchline/api";

export const Route = createFileRoute("/deliveries/")({ component: DeliveriesPage });

type DeliveryRow = {
  id: string;
  number: string;
  status: string;
  docDate: string;
  clientName: string;
  jobNumber: string;
  jobId: string;
};

const DELIVERY_STATUSES = ["All", "draft", "issued", "signed", "void"] as const;

function DeliveriesPage() {
  return (
    <Shell>
      <DeliveriesList />
    </Shell>
  );
}

function DeliveriesList() {
  const { role } = useWorkspace();
  const [rows, setRows] = useState<DeliveryRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");

  useEffect(() => {
    listDeliveries()
      .then((next) => {
        setRows(next);
        setLoaded(true);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Could not load deliveries");
        setLoaded(true);
      });
  }, []);

  const match = (row: DeliveryRow) => {
    const q = query.trim().toLowerCase();
    const hit =
      !q ||
      row.number.toLowerCase().includes(q) ||
      row.clientName.toLowerCase().includes(q) ||
      row.jobNumber.toLowerCase().includes(q);
    const okStatus = status === "All" || row.status === status;
    return hit && okStatus;
  };

  const filtered = useMemo(() => rows.filter(match), [rows, query, status]);

  return (
    <div className="grid gap-4">
      <PageTitle title="Deliveries">
        {role !== "viewer" ? <Button variant="gold">New delivery</Button> : null}
      </PageTitle>

      <Toolbar query={query} onQuery={setQuery} placeholder="Search deliveries…">
        {DELIVERY_STATUSES.map((item) => (
          <FilterButton key={item} active={status === item} onClick={() => setStatus(item)}>
            {item}
          </FilterButton>
        ))}
      </Toolbar>

      {!loaded ? <p className="text-sm text-muted">Loading deliveries…</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {loaded && !error ? (
        filtered.length ? (
          <div className="grid gap-2">
            {filtered.map((row) => (
              <RowLink key={row.id} to={`/deliveries/${row.id}`}>
                <div className="min-w-0">
                  <p className="font-display font-semibold">{row.number}</p>
                  <p className="truncate text-muted">{row.clientName || "No client"}</p>
                  <p className="truncate text-xs text-muted">
                    {row.jobNumber || "No job"} · {row.docDate || "—"}
                  </p>
                </div>
                <div className="flex items-center justify-end">
                  <Pill tone={statusTone(row.status)}>{row.status}</Pill>
                </div>
              </RowLink>
            ))}
          </div>
        ) : (
          <Empty text="No deliveries match. Create a delivery note from a job." />
        )
      ) : null}
    </div>
  );
}
