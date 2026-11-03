import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageTitle, Shell, useWorkspace } from "@/components/shell";
import { FilterButton, RowLink, Toolbar } from "@/components/list";
import { Button, Empty, Money, Pill, statusTone } from "@/components/ui";
import { listQuotes } from "@/lib/touchline/api";
import { QUOTE_STATUSES } from "@/lib/touchline/types";

export const Route = createFileRoute("/quotes/")({ component: QuotesPage });

type QuoteRow = {
  id: string;
  number: string;
  revision: number;
  division: string;
  status: string;
  projectTitle: string;
  clientName: string;
  grandCents: number;
  validityUntil: string;
  isTemplate: boolean;
  templateName: string;
  updatedAt: string;
};

function QuotesPage() {
  return (
    <Shell>
      <QuotesList />
    </Shell>
  );
}

function QuotesList() {
  const { role } = useWorkspace();
  const navigate = useNavigate();
  const [rows, setRows] = useState<QuoteRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [showTemplates, setShowTemplates] = useState(false);

  useEffect(() => {
    listQuotes()
      .then((next) => {
        setRows(next);
        setLoaded(true);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Could not load quotations");
        setLoaded(true);
      });
  }, []);

  const match = (row: QuoteRow) => {
    const q = query.trim().toLowerCase();
    const hit =
      !q ||
      row.number.toLowerCase().includes(q) ||
      row.projectTitle.toLowerCase().includes(q) ||
      row.clientName.toLowerCase().includes(q) ||
      row.templateName.toLowerCase().includes(q);
    const okStatus = status === "All" || row.status === status;
    return hit && okStatus;
  };

  const quotes = useMemo(() => rows.filter((row) => !row.isTemplate && match(row)), [rows, query, status]);
  const templates = useMemo(() => rows.filter((row) => row.isTemplate && match(row)), [rows, query, status]);

  return (
    <div className="grid gap-4">
      <PageTitle title="Quotations">
        {role !== "viewer" ? (
          <Button variant="gold" onClick={() => navigate({ to: "/quotes/new" } as never)}>New quotation</Button>
        ) : null}
      </PageTitle>

      <Toolbar query={query} onQuery={setQuery} placeholder="Search quotations…">
        <FilterButton active={status === "All"} onClick={() => setStatus("All")}>All</FilterButton>
        {QUOTE_STATUSES.map((item) => (
          <FilterButton key={item} active={status === item} onClick={() => setStatus(item)}>{item}</FilterButton>
        ))}
        <FilterButton active={showTemplates} onClick={() => setShowTemplates((v) => !v)}>Templates</FilterButton>
      </Toolbar>

      {!loaded ? <p className="text-sm text-muted">Loading quotations…</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {loaded && !error ? (
        quotes.length ? (
          <div className="grid gap-2">
            {quotes.map((row) => (
              <RowLink key={row.id} to={`/quotes/${row.id}`}>
                <div className="min-w-0">
                  <p className="font-display font-semibold">
                    {row.number}
                    {row.revision > 1 ? ` · Rev ${row.revision}` : ""}
                    {row.division === "signage" ? " · Signage" : ""}
                  </p>
                  <p className="truncate text-muted">{row.projectTitle || "—"}</p>
                  <p className="truncate text-xs text-muted">{row.clientName || "No client"}</p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Pill tone={statusTone(row.status)}>{row.status}</Pill>
                  <Money cents={row.grandCents} />
                  {row.validityUntil ? <span className="text-xs text-muted">until {row.validityUntil}</span> : null}
                </div>
              </RowLink>
            ))}
          </div>
        ) : (
          <Empty text="No quotations match. Create a new quotation to get started." />
        )
      ) : null}

      {loaded && !error && showTemplates ? (
        <section className="rounded-2xl border border-line bg-card p-4 shadow-sm sm:p-5">
          <h2 className="mb-4 font-display text-lg font-semibold">Templates</h2>
          {templates.length ? (
            <div className="grid gap-2">
              {templates.map((row) => (
                <RowLink key={row.id} to={`/quotes/${row.id}`}>
                  <div className="min-w-0">
                    <p className="font-display font-semibold">{row.templateName || "Template"}</p>
                    <p className="truncate text-xs text-muted">
                      {row.division === "signage" ? "Signage" : "Branding"}
                      {row.updatedAt ? ` · updated ${row.updatedAt.slice(0, 10)}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <Money cents={row.grandCents} />
                  </div>
                </RowLink>
              ))}
            </div>
          ) : (
            <Empty text="No templates yet. Save a quotation as a template to reuse its lines." />
          )}
        </section>
      ) : null}
    </div>
  );
}
