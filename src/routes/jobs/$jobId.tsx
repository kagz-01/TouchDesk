import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { DetailHeader, Facts, RowLink } from "@/components/list";
import { Shell, useWorkspace } from "@/components/shell";
import { AttachmentsPanel } from "@/components/attachments-panel";
import { Button, Empty, Field, Money, Panel, Pill, Select, TextArea, TextInput, run, statusTone } from "@/components/ui";
import { createDelivery, createInvoice, getJob, addExpense, updateJob } from "@/lib/touchline/api";
import { JOB_STAGES } from "@/lib/touchline/types";
import { formatMilli, parseKes } from "@/lib/touchline/money";

export const Route = createFileRoute("/jobs/$jobId")({ component: JobDetailPage });

type JobPayload = Awaited<ReturnType<typeof getJob>>;

function JobDetailPage() {
  return (
    <Shell>
      <JobDetail />
    </Shell>
  );
}

function JobDetail() {
  const { jobId } = Route.useParams();
  const { role } = useWorkspace();
  const navigate = useNavigate();
  const [data, setData] = useState<JobPayload | null>(null);
  const [error, setError] = useState("");
  const [stage, setStage] = useState("Approved");
  const [deadline, setDeadline] = useState("");
  const [priority, setPriority] = useState("normal");
  const [assignee, setAssignee] = useState("");
  const [measurements, setMeasurements] = useState("");
  const [notes, setNotes] = useState("");
  const [artworkApproved, setArtworkApproved] = useState(false);
  const [expenseCategory, setExpenseCategory] = useState("");
  const [expenseDescription, setExpenseDescription] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState("");

  useEffect(() => {
    getJob({ data: jobId })
      .then((next) => {
        setData(next);
        setStage(next.job.stage);
        setDeadline(next.job.deadline);
        setPriority(next.job.priority || "normal");
        setAssignee(next.job.assignee);
        setMeasurements(next.job.measurements);
        setNotes(next.job.notes);
        setArtworkApproved(next.job.artworkApproved);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load this job"));
  }, [jobId]);

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!data) return <p className="text-sm text-muted">Opening the job…</p>;

  const { job, deliveries, expenses, purchases, profit, remaining } = data;
  const canWrite = role !== "viewer";

  const save = () =>
    void run("Job saved", async () => {
      const next = await updateJob({
        data: { id: jobId, stage, deadline, priority, assignee, measurements, notes, artworkApproved },
      });
      setData(next);
      return next;
    });

  const addDelivery = () =>
    void run("Delivery note created", () =>
      createDelivery({ data: jobId }).then((delivery) =>
        navigate({ to: "/deliveries/$id", params: { id: delivery.id } } as never),
      ),
    );

  const addInvoice = () =>
    void run("Invoice draft created", () =>
      createInvoice({ data: { jobId } }).then((inv) =>
        navigate({ to: "/invoices/$invoiceId", params: { invoiceId: inv.invoice.id } } as never),
      ),
    );

  const addCost = () =>
    void run("Expense recorded", async () => {
      const amountCents = parseKes(expenseAmount);
      if (amountCents == null) throw new Error("Enter the amount as a shilling figure, e.g. 2500 or 2,500.50.");
      if (!expenseCategory.trim()) throw new Error("Give the expense a category.");
      const next = await addExpense({
        data: { jobId, category: expenseCategory.trim(), description: expenseDescription.trim(), amountCents, spentOn: expenseDate },
      });
      setData(next);
      setExpenseCategory("");
      setExpenseDescription("");
      setExpenseAmount("");
      setExpenseDate("");
      return next;
    });

  return (
    <div className="grid gap-4">
      <DetailHeader
        backTo="/jobs"
        backLabel="Jobs"
        title={`${job.number} ${job.title}`}
        pill={<Pill tone={statusTone(job.stage)}>{job.stage}</Pill>}
        subtitle={
          <span>
            {job.clientName || "No client"}
            {job.quoteId ? (
              <>
                {" · "}
                <Link to={`/quotes/${job.quoteId}` as "/"} className="underline hover:text-ink">
                  {job.quoteNumber || "quotation"}
                </Link>
              </>
            ) : null}
          </span>
        }
        actions={
          canWrite ? (
            <>
              <Button onClick={addDelivery}>Create delivery</Button>
              <Button variant="gold" onClick={addInvoice}>Create invoice</Button>
            </>
          ) : null
        }
      />

      <Panel title="Details">
        <Facts
          items={[
            { label: "Client", value: job.clientName || "—" },
            { label: "Quotation", value: job.quoteNumber || "—" },
            { label: "LPO", value: job.lpoNumber || "—" },
            { label: "Division", value: job.division === "signage" ? "Signage" : "Branding" },
            { label: "Deadline", value: job.deadline || "—" },
            { label: "Priority", value: job.priority === "urgent" ? "Urgent" : "Normal" },
            { label: "Assignee", value: job.assignee || "—" },
            { label: "Artwork", value: job.artworkApproved ? `Approved ${job.artworkApprovedAt || ""}`.trim() : "Not approved" },
          ]}
        />
      </Panel>

      {canWrite ? (
        <Panel title="Edit job" action={<Button onClick={save}>Save changes</Button>}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Stage">
              <Select value={stage} onChange={(e) => setStage(e.target.value)}>
                {JOB_STAGES.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </Select>
            </Field>
            <Field label="Deadline">
              <TextInput type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </Field>
            <Field label="Priority">
              <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="normal">Normal</option>
                <option value="urgent">Urgent</option>
              </Select>
            </Field>
            <Field label="Assignee">
              <TextInput value={assignee} onChange={(e) => setAssignee(e.target.value)} placeholder="Who is on it" />
            </Field>
          </div>
          <div className="mt-3 grid gap-3">
            <Field label="Measurements">
              <TextArea value={measurements} onChange={(e) => setMeasurements(e.target.value)} placeholder="Site sizes, fixings, access notes…" />
            </Field>
            <Field label="Notes">
              <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={artworkApproved} onChange={(e) => setArtworkApproved(e.target.checked)} />
            Artwork approved by the client
          </label>
        </Panel>
      ) : null}

      <Panel title="Left to deliver">
        {remaining.length ? (
          <ul className="grid gap-2 text-sm">
            {remaining.map((line) => (
              <li key={line.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
                <span className="min-w-0 truncate">{line.description || "Line"}</span>
                <span className="shrink-0 tabular-nums text-muted">
                  {formatMilli(line.qtyMilli)} of {formatMilli(line.orderedMilli)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty text="Nothing left to deliver — this job is fully covered by its delivery notes." />
        )}
      </Panel>

      <Panel title="Deliveries">
        {deliveries.length ? (
          <div className="grid gap-2">
            {deliveries.map((note) => (
              <RowLink key={note.id} to={`/deliveries/${note.id}`}>
                <div className="min-w-0">
                  <p className="font-display font-semibold">{note.number}</p>
                  <p className="text-xs text-muted">{note.docDate || "—"}</p>
                </div>
                <div className="flex items-center justify-end">
                  <Pill tone={statusTone(note.status)}>{note.status}</Pill>
                </div>
              </RowLink>
            ))}
          </div>
        ) : (
          <Empty text="No delivery notes yet. Use “Create delivery” to raise one from what is left." />
        )}
      </Panel>

      {role === "boss" ? (
        <Panel title="Expenses">
          {expenses.length ? (
            <ul className="mb-4 grid gap-2 text-sm">
              {expenses.map((expense) => (
                <li key={expense.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
                  <span className="min-w-0">
                    <span className="font-medium">{expense.category}</span>
                    {expense.description ? <span className="text-muted"> — {expense.description}</span> : null}
                    <span className="block text-xs text-muted">{expense.spentOn || ""}</span>
                  </span>
                  <Money cents={expense.amountCents} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
              No expenses recorded on this job yet.
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category">
              <TextInput value={expenseCategory} onChange={(e) => setExpenseCategory(e.target.value)} placeholder="Fuel, material, sub-contract…" />
            </Field>
            <Field label="Description">
              <TextInput value={expenseDescription} onChange={(e) => setExpenseDescription(e.target.value)} />
            </Field>
            <Field label="Amount KES">
              <TextInput inputMode="decimal" value={expenseAmount} onChange={(e) => setExpenseAmount(e.target.value)} placeholder="2500" />
            </Field>
            <Field label="Spent on">
              <TextInput type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} />
            </Field>
          </div>
          <div className="mt-3">
            <Button variant="ghost" onClick={addCost}>Record expense</Button>
          </div>
        </Panel>
      ) : null}

      <Panel title="Purchases">
        {purchases.length ? (
          <ul className="grid gap-2 text-sm">
            {purchases.map((purchase) => (
              <li key={purchase.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
                <span className="min-w-0">
                  <span className="font-medium">{purchase.number || "Purchase"}</span>
                  <span className="block truncate text-muted">
                    {purchase.description || "—"}
                    {purchase.supplierName ? ` · ${purchase.supplierName}` : ""}
                  </span>
                </span>
                {role === "boss" ? <Money cents={purchase.amountCents} /> : null}
              </li>
            ))}
          </ul>
        ) : (
          <Empty text="No supplier purchases linked to this job." />
        )}
      </Panel>

      {profit ? (
        <Panel title="Profit">
          <div className="grid gap-3 text-sm sm:grid-cols-3">
            <p className="flex justify-between gap-3 rounded-xl border border-line px-3 py-2">
              <span className="text-muted">Invoiced (net)</span>
              <Money cents={profit.revenueCents} />
            </p>
            <p className="flex justify-between gap-3 rounded-xl border border-line px-3 py-2">
              <span className="text-muted">Cost</span>
              <Money cents={profit.costCents} />
            </p>
            <p className="flex justify-between gap-3 rounded-xl border border-line px-3 py-2 font-display font-bold">
              <span className="text-muted">Profit</span>
              <Money cents={profit.profitCents} />
            </p>
          </div>
        </Panel>
      ) : null}

      <AttachmentsPanel entity="job" entityId={jobId} />
    </div>
  );
}
