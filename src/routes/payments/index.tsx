import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Shell, useWorkspace } from "@/components/shell";
import { FilterButton, RowLink, Toolbar } from "@/components/list";
import { Button, Empty, Panel, Pill, Select, statusTone } from "@/components/ui";
import { PaymentForm } from "@/components/payment-form";
import { listInvoices, listPayments } from "@/lib/touchline/api";
import { formatKes } from "@/lib/touchline/money";

export const Route = createFileRoute("/payments/")({ component: PaymentsPage });

type PaymentRow = {
  id: string;
  receiptId: string;
  receiptNumber: string;
  receiptStatus: string;
  clientName: string;
  invoiceNumber: string;
  invoiceId: string;
  amountCents: number;
  method: string;
  reference: string;
  paidOn: string;
  status: string;
};

type InvoiceRow = {
  id: string;
  number: string;
  status: string;
  clientName: string;
  balanceCents: number;
};

const METHODS = ["All", "mpesa", "bank", "cheque", "cash"] as const;

function PaymentsPage() {
  return (
    <Shell>
      <PaymentsList />
    </Shell>
  );
}

function PaymentsList() {
  const { role } = useWorkspace();
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [method, setMethod] = useState("All");
  const [invoiceId, setInvoiceId] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([listPayments(), listInvoices()])
      .then(([payList, invList]) => {
        if (!active) return;
        setRows(payList);
        setInvoices(
          invList.filter((i) => (i.balanceCents ?? 0) > 0 && i.status !== "draft" && i.status !== "void"),
        );
        setLoaded(true);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load payments");
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const refetch = () => {
    listPayments()
      .then((payList) => {
        setRows(payList);
      })
      .catch(() => setRows([]));
    listInvoices()
      .then((invList) => {
        setInvoices(invList.filter((i) => (i.balanceCents ?? 0) > 0 && i.status !== "draft" && i.status !== "void"));
      })
      .catch(() => setInvoices([]));
  };

  const match = (row: PaymentRow) => {
    const q = query.trim().toLowerCase();
    const hit =
      !q ||
      row.clientName.toLowerCase().includes(q) ||
      row.invoiceNumber.toLowerCase().includes(q) ||
      row.reference.toLowerCase().includes(q) ||
      row.receiptNumber.toLowerCase().includes(q);
    const okMethod = method === "All" || row.method === method;
    return hit && okMethod;
  };

  const filtered = useMemo(() => rows.filter(match), [rows, query, method]);
  const selected = invoices.find((i) => i.id === invoiceId);

  return (
    <div className="grid gap-4">
      <PageTitle title="Payments">
        {role !== "viewer" ? <Button variant="gold">Record payment</Button> : null}
      </PageTitle>

      <Toolbar query={query} onQuery={setQuery} placeholder="Search payments…">
        {METHODS.map((item) => (
          <FilterButton key={item} active={method === item} onClick={() => setMethod(item)}>
            {item}
          </FilterButton>
        ))}
      </Toolbar>

      {!loaded ? <p className="text-sm text-muted">Loading payments…</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {role !== "viewer" && (
        <Panel title="Record payment">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Invoice with balance">
              <Select value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)}>
                <option value="">Choose an invoice…</option>
                {invoices.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.number} — {i.clientName} ({formatKes(i.balanceCents)} due)
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          {selected ? (
            <PaymentForm invoiceId={selected.id} balanceCents={selected.balanceCents} clientName={selected.clientName} onPaid={refetch} />
          ) : null}
        </Panel>
      ) : null}

      {loaded && !error ? (
        filtered.length ? (
          <div className="grid gap-2">
            {filtered.map((row) => {
              const content = (
                <div className="min-w-0">
                  <p className="font-display font-semibold">{row.receiptNumber || "Payment"}</p>
                  <p className="truncate text-muted">{row.clientName || "No client"}</p>
                  <p className="truncate text-xs text-muted">
                    {row.invoiceNumber || "—"} · {row.method}{row.reference ? ` · ${row.reference}` : ""} · {row.paidOn || "—"}
                  </p>
                </div>
              );
              const meta = (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Money cents={row.amountCents} />
                  <Pill tone={statusTone(row.receiptStatus || row.status)}>{row.receiptStatus || row.status}</Pill>
                </div>
              );
              const dimmed = row.receiptStatus === "void";
              if (row.receiptId) {
                return (
                  <RowLink key={row.id} to={`/payments/${row.receiptId}` as never}>
                    <div className={`flex items-center justify-between gap-3 ${dimmed ? "opacity-50" : ""}`}>{content}</div>
                    <div>{meta}</div>
                  </RowLink>
                );
              }
              return (
                <div key={row.id} className="rounded-xl border border-line bg-card p-3 text-sm shadow-sm flex items-center justify-between gap-3 ${dimmed ? "opacity-50" : ""}">
                  <div>{content}</div>
                  <div>{meta}</div>
                </div>
              );
            })}
          </div>
        ) : (
          <Empty text="No payments match." />
        )
      ) : null}
    </div>
  );
}
