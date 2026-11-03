import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageTitle, Shell, useWorkspace } from "@/components/shell";
import { FilterButton, RowLink, Toolbar } from "@/components/list";
import { Button, Empty, Money, Panel, Pill, run, statusTone } from "@/components/ui";
import { convertRequest, listRequests, setRequestStatus } from "@/lib/touchline/api";
import type { RequestRow } from "@/lib/touchline/types";

export const Route = createFileRoute("/requests/")({ component: RequestsPage });

const STATUSES = ["All", "new", "contacted", "quoted", "closed"] as const;

function RequestsPage() {
  return (
    <Shell>
      <RequestsList />
    </Shell>
  );
}

function RequestsList() {
  const { company, role } = useWorkspace();
  const navigate = useNavigate();
  const canWrite = role !== "viewer";
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<typeof STATUSES[number]>("All");

  useEffect(() => {
    listRequests()
      .then((next) => {
        setRows(next);
        setLoaded(true);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Could not load requests");
        setLoaded(true);
      });
  }, []);

  const filtered = useMemo(
    () => rows.filter((row) => status === "All" || row.status === status),
    [rows, status],
  );

  const setRowStatus = (id: string, next: string) =>
    void run("Status updated", async () => {
      const saved = await setRequestStatus({ data: { id, status: next } });
      setRows(saved);
      setStatus("All");
    });

  const convertRow = (id: string) =>
    void run("Quote created", async () => {
      const result = await convertRequest({ data: id });
      navigate({ to: "/quotes/$quoteId", params: { quoteId: result.quote.id } } as never);
    });

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!loaded) return <p className="text-sm text-muted">Loading requests…</p>;

  return (
    <div className="grid gap-4">
      <PageTitle title="Requests" />
      <Toolbar placeholder="Search requests…">
        {STATUSES.map((item) => (
          <FilterButton key={item} active={status === item} onClick={() => setStatus(item)}>
            {item}
          </FilterButton>
        ))}
      </Toolbar>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {loaded && !error ? (
        filtered.length ? (
          <div className="grid gap-2">
            {filtered.map((row) => (
              <div key={row.id} className="rounded-xl border border-line p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <p className="font-display font-semibold">{row.companyName || row.contactName}</p>
                  <Pill tone={statusTone(row.status)}>{row.status}</Pill>
                </div>
                <p className="text-xs text-muted mb-2">
                  {row.product}{row.quantity ? ` · ${row.quantity}` : ""} ·
                  {row.division === "signage" ? "Signage" : "Branding"}{row.deadline ? ` · deadline ${row.deadline}` : ""}
                </p>
                <p className="text-xs text-muted">
                  {row.contactName} · {row.phone} · {row.email || "—"}
                </p>
                {row.message ? <p className="mt-1 text-sm">{row.message}</p> : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  {canWrite ? (
                    <>
                      {["new", "contacted", "quoted", "closed"].map((next) => (
                        <Button
                          key={next}
                          variant="ghost"
                          size="sm"
                          disabled={row.status === next}
                          onClick={() => void setRowStatus(row.id, next)}
                        >
                          {next}
                        </Button>
                      ))}
                      <Button variant="gold" size="sm" onClick={() => void convertRow(row.id)}>
                        Convert to quote
                      </Button>
                    </>
                  ) : null}
                  {row.quoteId ? (
                    <RowLink to={`/quotes/${row.quoteId}`} className="min-w-fit">
                      <Button variant="ghost" size="sm">Open quote</Button>
                    </RowLink>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Empty text="No requests match." />
        )
      ) : null}

      <Panel title="Website intake">
        <p className="text-sm mb-3">
          Public token:{company.publicRequestToken ? (
            <span className="ml-1 font-mono text-sm">{company.publicRequestToken}</span>
          ) : (
            <span className="text-muted"> (not visible to your role)</span>
          )}
        </p>
        <p className="text-sm mb-3">
          Website visitors POST quote requests to <span className="font-mono text-sm">/api/public/request</span> with header{" "}
          <span className="font-mono text-sm">x-touchline-token</span> set to the public token above.
        </p>
        <p className="text-sm mb-3">Example body:</p>
        <pre className="mb-4 rounded-xl border border-line bg-paper p-3 text-xs overflow-x-auto font-mono">{`{
  "contactName": "Peter Otieno",
  "companyName": "Harbour Logistics",
  "phone": "+254 722 100 200",
  "email": "peter@example.com",
  "product": "Vehicle branding for 6 vans",
  "quantity": "6",
  "deadline": "2025-12-15",
  "message": "Please quote full wraps and door logos.",
  "division": "signage"
}`}</pre>
        <p className="text-sm text-muted">
          Requests land here with status "new" and can be converted into quotations from this page.
        </p>
      </Panel>
    </div>
  );
}
