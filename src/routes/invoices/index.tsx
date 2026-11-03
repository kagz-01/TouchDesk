import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageTitle, Shell, useWorkspace } from "@/components/shell";
import { FilterButton, RowLink, Toolbar } from "@/components/list";
import { Button, Empty, Field, Money, Panel, Pill, Select, statusTone, run } from "@/components/ui";
import { createInvoice, listInvoices, listQuotes } from "@/lib/touchline/api";
import { formatKes } from "@/lib/touchline/money";

export const Route = createFileRoute("/invoices/")({ component: InvoicesPage });

type InvoiceRow = {
  id: string;
  number: string;
  kind: string;
  status: string;
  division: string;
  clientName: string;
  docDate: string;
  dueDate: string;
  grandCents: number;
  balanceCents: number;
};

type QuotePick = {
  id: string;
  number: string;
  status: string;
  projectTitle: string;
  clientName: string;
  isTemplate: boolean;
};

const INVOICE_STATUSES = ["All", "draft", "issued", "partial", "paid", "overdue", "void"] as const;
const KINDS = ["full", "deposit", "progress", "proforma"] as const;

function InvoicesPage() {
  return (
    <Shell>
      <InvoicesList />
    </Shell>
  );
}

function InvoicesList() {
  const { role } = useWorkspace();
  const navigate = useNavigate();
  const [rows, setRows] = useState<InvoiceRow[]>([]);
  const [quotes, setQuotes] = useState<QuotePick[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [creating, setCreating] = useState(false);
  const [quoteId, setQuoteId] = useState("");
  const [kind, setKind] = useState("full");

  useEffect(() => {
    Promise.all([listInvoices(), listQuotes()])
      .then(([invoiceList, quoteList]) => {
        setRows(invoiceList);
        setQuotes(quoteList.filter((q) => q.status === "approved" && !q.isTemplate));
        setLoaded(true);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Could not load invoices");
        setLoaded(true);
      });
  }, []);

  const match = (row: InvoiceRow) => {
    const q = query.trim().toLowerCase();
    const hit = !q || row.number.toLowerCase().includes(q) || row.clientName.toLowerCase().includes(q);
    const okStatus = status === "All" || row.status === status;
    return hit && okStatus;
  };

  const filtered = useMemo(() => rows.filter(match), [rows, query, status]);

  const create = () =>
    void run("Invoice created", async () => {
      if (!quoteId) throw new Error("Choose a quotation.");
      const saved = await createInvoice({ data: { quoteId, kind } });
      if (saved) {
        setCreating(false);
        setQuoteId("");
        navigate({ to: "/invoices/$invoiceId", params: { invoiceId: saved.invoice.id } } as never);
      }
    });

  return (
    <div className="grid gap-4">
      <PageTitle title="Invoices">
        {role !== "viewer" ? (
          <Button variant="gold" onClick={() => setCreating(true)}>
            New invoice
          </Button>
        ) : null}
      </PageTitle>

      <Toolbar query={query} onQuery={setQuery} placeholder="Search invoices…">
        {INVOICE_STATUSES.map((item) => (
          <FilterButton key={item} active={status === item} onClick={() => setStatus(item)}>
            {item}
          </FilterButton>
        ))}
      </Toolbar>

      {!loaded ? <p className="text-sm text-muted">Loading invoices…</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {loaded && !error ? (
        filtered.length ? (
          <div className="grid gap-2">
            {filtered.map((row) => (
              <RowLink key={row.id} to={`/invoices/${row.id}`}>
                <div className="min-w-0">
                  <p className="font-display font-semibold">
                    {row.number}
                    {row.kind === "proforma" ? " · Proforma" : row.division === "signage" ? " · Signage" : ""}
                  </p>
                  <p className="truncate text-muted">{row.clientName || "No client"}</p>
                  <p className="truncate text-xs text-muted">
                    {row.docDate || "—"} · due {row.dueDate || "—"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Pill tone={statusTone(row.status)}>{row.status}</Pill>
                  <div className="flex flex-col items-end">
                    <span className="text-xs text-muted">Grand</span>
                    <Money cents={row.grandCents} />
                    {row.balanceCents > 0 ? (
                      <span className="text-xs text-muted">Balance {formatKes(row.balanceCents)}</span>
                    ) : null}
                  </div>
                </div>
              </RowLink>
            ))}
          </div>
        ) : (
          <Empty text="No invoices match. Create your first invoice from an approved quotation." />
        )
      ) : null}

      {role !== "viewer" && creating ? (
        <Panel title="New invoice" action={<Button onClick={create}>Create draft</Button>}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Quotation">
              <Select value={quoteId} onChange={(e) => setQuoteId(e.target.value)}>
                <option value="">Choose an approved quotation…</option>
                {quotes.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.number} — {q.projectTitle || q.clientName || "Quotation"}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Kind">
              <Select value={kind} onChange={(e) => setKind(e.target.value)}>
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k === "full" ? "Full" : k === "deposit" ? "Deposit" : k === "progress" ? "Progress" : "Proforma"}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <p className="text-xs text-muted">
            Drafts are editable until issued. Deposit and progress invoices bill a percentage of the quotation.
          </p>
        </Panel>
      ) : null}
    </div>
  );
}
