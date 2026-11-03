import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Shell } from "@/components/shell";
import { FilterButton, RowLink, Toolbar } from "@/components/list";
import { Empty, Pill, statusTone } from "@/components/ui";
import { listJobs } from "@/lib/touchline/api";
import { JOB_STAGES } from "@/lib/touchline/types";

export const Route = createFileRoute("/jobs/")({ component: JobsPage });

type JobRow = {
  id: string;
  number: string;
  title: string;
  stage: string;
  division: string;
  clientName: string;
  deadline: string;
  priority: string;
  assignee: string;
  lpoNumber: string;
  quoteNumber: string;
};

function JobsPage() {
  return (
    <Shell>
      <JobsList />
    </Shell>
  );
}

function JobsList() {
  const [rows, setRows] = useState<JobRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("All");

  useEffect(() => {
    listJobs()
      .then((next) => {
        setRows(next);
        setLoaded(true);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Could not load jobs");
        setLoaded(true);
      });
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      const hit =
        !q ||
        row.number.toLowerCase().includes(q) ||
        row.title.toLowerCase().includes(q) ||
        row.clientName.toLowerCase().includes(q) ||
        row.quoteNumber.toLowerCase().includes(q);
      return hit && (stage === "All" || row.stage === stage);
    });
  }, [rows, query, stage]);

  return (
    <div className="grid gap-4">
      <PageTitle title="Jobs" />

      <Toolbar query={query} onQuery={setQuery} placeholder="Search jobs…">
        <FilterButton active={stage === "All"} onClick={() => setStage("All")}>All</FilterButton>
        {JOB_STAGES.map((item) => (
          <FilterButton key={item} active={stage === item} onClick={() => setStage(item)}>{item}</FilterButton>
        ))}
      </Toolbar>

      {!loaded ? <p className="text-sm text-muted">Loading jobs…</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {loaded && !error ? (
        filtered.length ? (
          <div className="grid gap-2">
            {filtered.map((row) => (
              <RowLink key={row.id} to={`/jobs/${row.id}`}>
                <div className="min-w-0">
                  <p className="font-display font-semibold">
                    {row.number}
                    {row.division === "signage" ? " · Signage" : ""}
                  </p>
                  <p className="truncate text-muted">{row.title || "—"}</p>
                  <p className="truncate text-xs text-muted">
                    {row.clientName || "No client"}
                    {row.quoteNumber ? ` · quote ${row.quoteNumber}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Pill tone={statusTone(row.stage)}>{row.stage}</Pill>
                  {row.priority === "urgent" ? <Pill tone="danger">Urgent</Pill> : null}
                  {row.deadline ? <span className="text-xs text-muted">due {row.deadline}</span> : null}
                </div>
              </RowLink>
            ))}
          </div>
        ) : (
          <Empty text="No jobs match. Approve a quotation and open a job from it." />
        )
      ) : null}
    </div>
  );
}
