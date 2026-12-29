import { useEffect, useMemo, useState } from "react";
import {
  getWorkspace,
  deleteOperationalForm,
  getOperationalForm,
  listJobs,
  listOperationalForms,
  listSuppliers,
  saveOperationalForm,
  transitionOperationalForm,
} from "@/lib/touchline/api";
import type { Workspace } from "@/lib/touchline/types";
import { hasPermission } from "@/lib/touchline/permissions";
import { divisionDisplayName } from "@/lib/touchline/division-labels";
import type {
  OperationalForm,
  OperationalFormKind,
  OperationalFormLine,
} from "@/lib/touchline/types";
import { Eye, Printer } from "lucide-react";
import { PageTitle } from "./shell";
import { DEFAULT_DOC_PRINT_OPTIONS, PrintOptionsDropdown } from "./print-dialog";
import { Letterhead, Meta, type DocumentPrintOptions } from "./paper";
import {
  Button,
  Field,
  Money,
  Panel,
  Pill,
  Select,
  Spinner,
  TextArea,
  TextInput,
  run,
  statusTone,
} from "./ui";

const FORM_KIND_OPTIONS: Array<{
  kind: OperationalFormKind;
  label: string;
  short: string;
  description: string;
}> = [
  { kind: "purchase_requisition", label: "Purchase Requisition", short: "PR", description: "Request goods or services before a supplier purchase is authorised." },
  { kind: "purchase_order", label: "Purchase Order", short: "PO", description: "Authorise a supplier to deliver agreed goods or services." },
  { kind: "goods_received", label: "Goods Received / Inspection", short: "GRN", description: "Record supplier delivery, quantities and inspection condition." },
  { kind: "material_requisition", label: "Material Requisition", short: "MR", description: "Issue or allocate materials to a team, department or job." },
  { kind: "variation_order", label: "Variation / Change Order", short: "VAR", description: "Approve a change in scope, requirement or agreed work." },
  { kind: "work_service_request", label: "Work / Service Request", short: "WSR", description: "Request internal or external work, maintenance or a service." },
];

type FormCreateMode = "choose" | OperationalFormKind | "";
type GuidedFormKind = Extract<
  OperationalFormKind,
  "purchase_requisition" | "purchase_order" | "goods_received" | "material_requisition" | "variation_order" | "work_service_request"
>;
type GuidedFormStep = "details" | "items" | "review";
const GUIDED_FORM_STEP_IDS: GuidedFormStep[] = ["details", "items", "review"];

const GUIDED_FORM_STEPS: Record<GuidedFormKind, {
  id: GuidedFormStep;
  label: string;
  description: string;
}[]> = {
  purchase_requisition: [
    { id: "details", label: "Request details", description: "Who needs it, and by when." },
    { id: "items", label: "Items & justification", description: "What is needed, and why." },
    { id: "review", label: "Review", description: "Check the document before submission." },
  ],
  purchase_order: [
    { id: "details", label: "Supplier & order", description: "Choose the supplier, related job and delivery timing." },
    { id: "items", label: "Items & terms", description: "List the goods or services and agreed amounts." },
    { id: "review", label: "Review & approval", description: "Check the supplier, items, terms and total before requesting approval." },
  ],
  goods_received: [
    { id: "details", label: "Delivery details", description: "Record the source, receipt date and inspector." },
    { id: "items", label: "Inspection & items", description: "Record received quantities, condition and any discrepancies." },
    { id: "review", label: "Review receipt", description: "Check the delivery record before submitting it for approval." },
  ],
  material_requisition: [
    { id: "details", label: "Request details", description: "Who needs the materials, and where they will go." },
    { id: "items", label: "Materials & use", description: "List the materials, quantities and intended use." },
    { id: "review", label: "Review & approval", description: "Check the request before materials are issued." },
  ],
  variation_order: [
    { id: "details", label: "Change details", description: "Which job is affected, and who is requesting the change." },
    { id: "items", label: "Scope & impact", description: "Compare the agreed scope with the proposed change." },
    { id: "review", label: "Review & approval", description: "Check the change and its impact before submitting." },
  ],
  work_service_request: [
    { id: "details", label: "Request details", description: "Who needs the work, where it is, and by when." },
    { id: "items", label: "Work & service details", description: "Describe what needs to be done and why." },
    { id: "review", label: "Review & approval", description: "Check the request before work is assigned or started." },
  ],
};

function kindLabel(kind: OperationalFormKind) {
  return FORM_KIND_OPTIONS.find((option) => option.kind === kind)?.label ?? kind;
}

function newLine(): OperationalFormLine {
  return {
    id: crypto.randomUUID(),
    description: "",
    quantity: 1,
    unit: "",
    amountCents: 0,
    notes: "",
  };
}

function displayDate(value: string) {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" });
}

function FormPaper({
  form,
  company,
  printOptions,
}: {
  form: OperationalForm;
  company?: Workspace["company"];
  printOptions: Required<DocumentPrintOptions>;
}) {
  const total = form.payload.lines.reduce((sum, line) => sum + line.amountCents, 0);
  const showLineAmount = printOptions.showLineTotal;
  const showRequesterDetails = printOptions.showPreparedBy;
  const showApprover = printOptions.showApprovedBy;
  const lineColumnCount = showLineAmount ? 4 : 3;
  const departmentLabel = form.kind === "goods_received"
    ? "Receiving department"
    : form.kind === "material_requisition" || form.kind === "work_service_request"
      ? "Requesting department"
      : "Department";
  const requestedForLabel = form.kind === "material_requisition"
    ? "Issue to / recipient"
    : form.kind === "work_service_request"
      ? "Requested for / affected area"
      : "Requested for";
  const locationLabel = {
    purchase_requisition: "Requested location",
    purchase_order: "Delivery location",
    goods_received: "Receiving location",
    material_requisition: "Issue location",
    variation_order: "Job location",
    work_service_request: "Work location",
  }[form.kind];
  const receivedFrom = form.payload.receivedFrom?.trim() ?? "";
  const supplierName = form.supplierName?.trim() ?? "";
  const sameSupplierAndReceivedFrom = Boolean(
    supplierName && receivedFrom && supplierName.toLowerCase() === receivedFrom.toLowerCase(),
  );
  const requestMetadata = [
    { label: "Requested by", value: showRequesterDetails ? form.requesterName : "" },
    { label: departmentLabel, value: form.department },
    { label: requestedForLabel, value: form.requestedFor },
    { label: "Related job", value: form.jobNumber ?? "" },
    { label: locationLabel, value: form.payload.location ?? "" },
  ].filter((row) => Boolean(row.value));
  const documentMetadata = [
    { label: "Date", value: displayDate(form.createdAt) },
    { label: "Needed by", value: displayDate(form.dueDate) },
    {
      label: "Priority",
      value: `${form.priority.charAt(0).toUpperCase()}${form.priority.slice(1)}`,
    },
    { label: "Supplier", value: supplierName },
    {
      label: "Received from",
      value: sameSupplierAndReceivedFrom ? "" : receivedFrom,
    },
    { label: "Received on", value: displayDate(form.payload.receivedAt ?? "") },
    { label: "Inspected by", value: form.payload.inspectorName ?? "" },
    { label: "Inspection condition", value: form.payload.condition ?? "" },
    { label: "Payment terms", value: form.payload.paymentTerms ?? "" },
  ].filter((row) => Boolean(row.value));

  return (
    <article className="document-sheet mx-auto w-full max-w-4xl rounded-2xl border border-line p-5 shadow-sm sm:p-8">
      {company ? (
        <Letterhead
          company={company}
          division={form.payload.division}
          title={form.title}
          number={form.number}
          status={form.status}
        />
      ) : (
        <header className="flex flex-wrap items-start justify-between gap-5 border-b-2 border-line pb-5">
          <h1 className="font-display text-lg font-black">Company</h1>
          <div className="text-right">
            <p className="font-bold">{form.title}</p>
            <p className="mt-1 font-mono text-sm">{form.number}</p>
            <p className="mt-1 text-xs font-bold uppercase">{form.status}</p>
          </div>
        </header>
      )}

      <section className="mt-5 grid gap-3 sm:grid-cols-2">
        {requestMetadata.length > 0 && (
          <div className="rounded-xl border border-line bg-paper/30 p-3.5">
            <Meta rows={requestMetadata} />
          </div>
        )}
        {documentMetadata.length > 0 && (
          <div className="rounded-xl border border-line bg-paper/30 p-3.5">
            <Meta rows={documentMetadata} />
          </div>
        )}
      </section>

      {form.kind === "variation_order" ? (
        <div className="mt-5 grid gap-4">
          {form.payload.scope && (
            <section>
              <h2 className="text-xs font-black uppercase tracking-wider">
                {form.payload.purpose ? "Current approved scope" : "Purpose / scope"}
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{form.payload.scope}</p>
            </section>
          )}
          {form.payload.purpose && (
            <section>
              <h2 className="text-xs font-black uppercase tracking-wider">Change requested</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{form.payload.purpose}</p>
            </section>
          )}
        </div>
      ) : (form.payload.purpose || form.payload.scope) && (
        <section className="mt-5">
          <h2 className="text-xs font-black uppercase tracking-wider">
            {form.kind === "purchase_order"
              ? "Order purpose"
              : form.kind === "material_requisition"
                ? "Intended use"
                : form.kind === "work_service_request"
                  ? "Work or service requested"
                  : "Purpose / scope"}
          </h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">
            {form.kind === "work_service_request"
              ? (form.payload.scope?.trim() ? form.payload.scope : form.payload.purpose)
              : form.payload.purpose || form.payload.scope}
          </p>
        </section>
      )}
      {form.payload.reason && (
        <section className="mt-4">
          <h2 className="text-xs font-black uppercase tracking-wider">
            {form.kind === "variation_order"
              ? "Reason for change"
              : form.kind === "purchase_order"
                ? "Order note / justification"
                : form.kind === "goods_received"
                  ? "Discrepancies / notes"
                    : form.kind === "material_requisition"
                      ? "Need for materials"
                      : form.kind === "work_service_request"
                        ? "Reason / business impact"
                        : "Reason / justification"}
          </h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{form.payload.reason}</p>
        </section>
      )}

      <section className="mt-6">
        <h2 className="mb-2 text-sm font-black uppercase tracking-wider">
          {form.kind === "purchase_order"
            ? "Order items"
            : form.kind === "goods_received"
              ? "Received items"
              : form.kind === "material_requisition"
                ? "Materials requested"
                : form.kind === "work_service_request"
                  ? "Tasks / requirements"
                : form.kind === "variation_order"
                  ? "Change impacts"
                  : "Items / requirements"}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-paper/70">
                <th className="border border-line px-2 py-2 text-left">Description</th>
                <th className="border border-line px-2 py-2 text-right">Qty</th>
                <th className="border border-line px-2 py-2 text-left">Unit</th>
                {showLineAmount && (
                  <th className="border border-line px-2 py-2 text-right">
                    {form.kind === "purchase_order"
                      ? "Line total"
                      : form.kind === "goods_received"
                        ? "Value"
                        : form.kind === "material_requisition"
                          ? "Value (optional)"
                          : form.kind === "work_service_request"
                            ? "Estimated value (optional)"
                          : form.kind === "variation_order"
                            ? "Amount change"
                            : "Amount"}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {form.payload.lines.length === 0 ? (
                <tr>
                  <td colSpan={lineColumnCount} className="border border-line px-3 py-5 text-center text-muted">
                      {form.kind === "purchase_order"
                        ? "No order items recorded."
                        : form.kind === "goods_received"
                          ? "No received items recorded."
                          : form.kind === "material_requisition"
                            ? "No materials recorded."
                            : form.kind === "work_service_request"
                              ? "No task lines recorded."
                            : form.kind === "variation_order"
                              ? "No change impacts recorded."
                              : "No items or requirements recorded."}
                  </td>
                </tr>
              ) : form.payload.lines.map((line) => (
                <tr key={line.id}>
                  <td className="border border-line px-2 py-2">
                    <p>{line.description || "—"}</p>
                    {line.notes && <p className="mt-1 text-xs text-muted">{line.notes}</p>}
                  </td>
                  <td className="border border-line px-2 py-2 text-right">{line.quantity}</td>
                  <td className="border border-line px-2 py-2">{line.unit || "—"}</td>
                  {showLineAmount && (
                    <td className="border border-line px-2 py-2 text-right">
                      <Money cents={line.amountCents} currencyCode={company?.currencyCode} currencySymbol={company?.currencySymbol} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {showLineAmount && form.payload.lines.length > 0 && (
          <div className="mt-2 flex justify-end gap-3 border-t border-line pt-2 text-sm">
            <span className="font-semibold">
              {form.kind === "variation_order"
                ? "Net change"
                : form.kind === "goods_received"
                  ? "Total value"
                  : form.kind === "material_requisition"
                    ? "Estimated value"
                      : form.kind === "work_service_request"
                        ? "Estimated total"
                    : "Total"}
            </span>
            <Money cents={total} currencyCode={company?.currencyCode} currencySymbol={company?.currencySymbol} />
          </div>
        )}
      </section>

      {showApprover && (
        <footer className="mt-8 flex justify-end">
          <div className="w-full sm:w-1/2">
            <div className="h-8 border-b border-line" />
            <p className="mt-2 text-xs font-semibold uppercase">
              {form.approvedByName ? "Approved by" : "Authorised by"}
            </p>
            <p className="text-sm">{form.approvedByName || " "}</p>
          </div>
        </footer>
      )}
    </article>
  );
}

export function FormsPage({
  selectedKind: initialKind,
  createMode: initialCreateMode,
  onSelectedKindChange,
  onCreateModeChange,
}: {
  selectedKind: "all" | OperationalFormKind;
  createMode: FormCreateMode;
  onSelectedKindChange: (kind: "all" | OperationalFormKind) => void;
  onCreateModeChange: (mode: FormCreateMode) => void;
}) {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [error, setError] = useState("");
  const [forms, setForms] = useState<OperationalForm[]>([]);
  const [suppliers, setSuppliers] = useState<Awaited<ReturnType<typeof listSuppliers>>["suppliers"]>([]);
  const [jobs, setJobs] = useState<Awaited<ReturnType<typeof listJobs>>>([]);
  const [selectedId, setSelectedId] = useState("");
  const [selectedKind, setSelectedKind] = useState<"all" | OperationalFormKind>(initialKind);
  const [statusFilter, setStatusFilter] = useState<"all" | OperationalForm["status"]>("all");
  const [search, setSearch] = useState("");
  const [createMode, setCreateMode] = useState<FormCreateMode>(initialCreateMode);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<OperationalForm | null>(null);
  const [savedDraft, setSavedDraft] = useState<OperationalForm | null>(null);
  const [viewMode, setViewMode] = useState<"edit" | "preview">("edit");
  const [guidedFormStep, setGuidedFormStep] = useState<GuidedFormStep>("details");
  const [printOptions, setPrintOptions] = useState<Required<DocumentPrintOptions>>({
    ...DEFAULT_DOC_PRINT_OPTIONS,
  });
  const [reason, setReason] = useState("");
  const draftId = draft?.id;
  useEffect(() => setSelectedKind(initialKind), [initialKind]);
  useEffect(() => setCreateMode(initialCreateMode), [initialCreateMode]);
  useEffect(() => {
    setGuidedFormStep("details");
    setViewMode("edit");
  }, [draft?.id]);
  useEffect(() => {
    if (!draftId || typeof IntersectionObserver === "undefined") return;
    const sections = GUIDED_FORM_STEP_IDS
      .map((step) => document.getElementById(`operational-form-${draftId}-${step}`))
      .filter((section): section is HTMLElement => section !== null);
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleSection = entries
          .filter((entry) => entry.isIntersecting)
          .sort((left, right) => left.boundingClientRect.top - right.boundingClientRect.top)[0];
        const step = visibleSection?.target.getAttribute("data-guided-step");
        if (step === "details" || step === "items" || step === "review") {
          setGuidedFormStep(step);
        }
      },
      { rootMargin: "-120px 0px -65% 0px", threshold: 0 },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [draftId]);

  useEffect(() => {
    getWorkspace().then(setWs).catch((err: unknown) =>
      setError(err instanceof Error ? err.message : "Could not open workspace."),
    );
  }, []);
  const permissions = ws?.effectivePermissions ?? ws?.role;
  const canView = hasPermission(permissions, "viewForms");
  const canManage = hasPermission(permissions, "manageForms");
  const hasUnsavedChanges = Boolean(
    draft && savedDraft && JSON.stringify(draft) !== JSON.stringify(savedDraft),
  );

  const load = () => {
    listOperationalForms().then(setForms).catch((err: unknown) =>
      setError(err instanceof Error ? err.message : "Could not load forms."),
    );
  };

  const changeCreateMode = (mode: FormCreateMode) => {
    setCreateMode(mode);
    onCreateModeChange(mode);
  };

  useEffect(() => {
    if (!canView) return;
    load();
    listSuppliers().then((data) => setSuppliers(data.suppliers)).catch(() => undefined);
    listJobs().then(setJobs).catch(() => undefined);
  }, [canView]);

  useEffect(() => {
    if (!selectedId) {
      setDraft(null);
      setSavedDraft(null);
      return;
    }
    getOperationalForm({ data: selectedId })
      .then((form) => {
        setDraft(form);
        setSavedDraft(form);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load form."));
  }, [selectedId]);

  const visibleForms = useMemo(() => {
    const query = search.trim().toLowerCase();
    return forms.filter((form) =>
      (selectedKind === "all" || form.kind === selectedKind)
      && (statusFilter === "all" || form.status === statusFilter)
      && (!query
        || `${form.number} ${form.title} ${form.requesterName} ${kindLabel(form.kind)}`
          .toLowerCase().includes(query)),
    );
  }, [forms, search, selectedKind, statusFilter]);

  if (!ws) {
    return (
      <Panel title={error ? "Could not open forms" : "Loading forms"}>
        {error ? (
          <p className="text-sm text-danger">{error}</p>
        ) : (
          <div className="flex items-center gap-2 text-sm text-muted" role="status" aria-live="polite">
            <Spinner className="size-4" />
            <span>Checking your access and loading the form register…</span>
          </div>
        )}
      </Panel>
    );
  }

  if (!canView) {
    return (
      <Panel title="Access restricted">
        <p className="text-sm text-muted">Your role cannot view operational forms.</p>
      </Panel>
    );
  }

  const createForm = async (kind: OperationalFormKind) => {
    if (hasUnsavedChanges && !window.confirm("Discard your unsaved changes and start a new form draft?")) {
      return;
    }
    setSaving(true);
    try {
      const form = await saveOperationalForm({
        data: {
          kind,
          title: kindLabel(kind),
          priority: "normal",
          department: "",
          requesterName: ws?.userName ?? "",
          requestedFor: "",
          dueDate: "",
          payload: {
            division: "branding",
            purpose: "",
            scope: "",
            reason: "",
            location: "",
            receivedFrom: "",
            receivedAt: "",
            condition: "",
            inspectorName: "",
            paymentTerms: "",
            approvalLimitCents: 0,
            lines: [],
            custom: {},
          },
          preparedBy: ws?.userName ?? "",
        },
      });
      setDraft(form);
      setSavedDraft(form);
      setSelectedId(form.id);
      changeCreateMode("");
      setViewMode("edit");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create form.");
    } finally {
      setSaving(false);
    }
  };

  const saveDraft = async () => {
    if (!draft) return null;
    setSaving(true);
    try {
      const saved = await run("Form saved", () =>
        saveOperationalForm({
          data: {
            id: draft.id,
            kind: draft.kind,
            title: draft.title,
            priority: draft.priority,
            department: draft.department,
            requesterName: draft.requesterName,
            requestedFor: draft.requestedFor,
            dueDate: draft.dueDate,
            supplierId: draft.supplierId,
            jobId: draft.jobId,
            quoteId: draft.quoteId,
            invoiceId: draft.invoiceId,
            payload: draft.payload,
            preparedBy: draft.preparedBy,
          },
        }),
      );
      if (saved) {
        setDraft(saved);
        setSavedDraft(saved);
        load();
      }
      return saved ?? null;
    } finally {
      setSaving(false);
    }
  };

  const transition = async (action: "submit" | "approve" | "reject" | "cancel") => {
    if (!draft) return;
    await run(
      action === "submit"
        ? "Form submitted"
        : action === "approve"
          ? "Form approved"
          : action === "reject"
            ? "Form rejected"
            : "Form cancelled",
      () =>
        transitionOperationalForm({
          data: {
            id: draft.id,
            action,
            reason: reason.trim() || undefined,
            approvedByName: ws?.userName ?? "",
          },
        }).then((saved) => {
          setDraft(saved);
          setSavedDraft(saved);
          setReason("");
          load();
          return saved;
        }),
    );
  };

  const submitDraft = async () => {
    if (hasUnsavedChanges && !(await saveDraft())) return;
    await transition("submit");
  };

  const removeDraft = async () => {
    if (!draft) return;
    if (!window.confirm("Delete this form? This action cannot be undone.")) return;
    await run("Form deleted", () =>
      deleteOperationalForm({ data: draft.id }).then((rows) => {
        setForms(rows);
        setDraft(null);
        setSavedDraft(null);
        setSelectedId("");
        return rows;
      }),
    );
  };

  const updatePayload = (key: keyof NonNullable<OperationalForm["payload"]>, value: string | number) => {
    if (!draft) return;
    setDraft({
      ...draft,
      payload: {
        ...draft.payload,
        [key]: value,
      },
    });
  };

  const updateLine = (index: number, patch: Partial<OperationalFormLine>) => {
    if (!draft) return;
    const lines = [...draft.payload.lines];
    lines[index] = { ...lines[index]!, ...patch };
    setDraft({ ...draft, payload: { ...draft.payload, lines } });
  };

  const addLine = () => {
    if (!draft) return;
    setDraft({ ...draft, payload: { ...draft.payload, lines: [...draft.payload.lines, newLine()] } });
  };

  const editable = draft && ["draft", "rejected"].includes(draft.status) && canManage;

  const printForm = () => {
    window.print();
  };

  const backToRegister = () => {
    if (hasUnsavedChanges && !window.confirm("Discard your unsaved changes and return to the form register?")) {
      return;
    }
    setSelectedId("");
    setDraft(null);
    setSavedDraft(null);
    changeCreateMode("");
    setViewMode("edit");
  };

  const createOption = createMode && createMode !== "choose"
    ? FORM_KIND_OPTIONS.find((option) => option.kind === createMode)
    : undefined;

  if (createMode && !canManage) {
    return (
      <div className="grid gap-5">
        <PageTitle title="Form creation unavailable">
          <Button variant="ghost" onClick={backToRegister}>Form Register</Button>
        </PageTitle>
        <Panel title="Access restricted">
          <p className="text-sm text-muted">
            You can view the form register, but your role cannot create operational forms.
          </p>
        </Panel>
      </div>
    );
  }

  if (createOption && canManage) {
    return (
      <div className="grid gap-4">
        <PageTitle title={createOption.label}>
          <Button variant="ghost" onClick={backToRegister}>
            ← Form Register
          </Button>
          <Button variant="gold" disabled={saving} onClick={() => void createForm(createOption.kind)}>
            {saving ? "Creating draft…" : `Start ${createOption.short} draft`}
          </Button>
        </PageTitle>

        {error && (
          <Panel title="Could not create form">
            <p className="text-sm text-danger">{error}</p>
          </Panel>
        )}

        <section className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)]">
          <Panel>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl border border-gold/20 bg-gold/10 font-display text-lg font-black text-gold-deep">
                {createOption.short}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-wide text-action">New operational form</p>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">{createOption.description}</p>
                <div className="mt-5 rounded-xl border border-gold/20 bg-gold/5 px-4 py-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-ink">Draft first, submit when ready</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    Starting opens a draft only. Complete the sections, review the document, and submit it for approval when it is ready.
                  </p>
                </div>
              </div>
            </div>
          </Panel>

          <Panel title="How it works">
            <ol className="grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
              {[
                ["01", "Complete details", "Identify the requester and context."],
                ["02", "Add requirements", "Describe the items, work, or receipt."],
                ["03", "Review & submit", "Check the document before approval."],
              ].map(([number, title, description]) => (
                <li key={number} className="flex gap-3 rounded-xl border border-line bg-background/40 p-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gold/10 font-mono text-xs font-bold text-gold-deep">
                    {number}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">{title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Panel>
        </section>
      </div>
    );
  }

  if (createMode === "choose" && canManage) {
    return (
      <div className="grid gap-5">
        <PageTitle title="Choose a form type">
          <Button variant="ghost" onClick={backToRegister}>Form Register</Button>
        </PageTitle>
        {error && (
          <Panel title="Could not create form">
            <p className="text-sm text-danger">{error}</p>
          </Panel>
        )}
        <p className="text-sm text-muted">
          Choose the document that matches the action. You can complete and preview it before submitting.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {FORM_KIND_OPTIONS.map((option) => (
            <button
              key={option.kind}
              type="button"
              disabled={saving}
              onClick={() => void createForm(option.kind)}
              className="min-h-36 rounded-2xl border border-line bg-card p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-gold/70 hover:bg-gold/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="font-display text-base font-black text-ink">{option.label}</span>
                <span className="shrink-0 rounded-lg bg-gold/15 px-2.5 py-1 text-xs font-black text-gold-deep">{option.short}</span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted">{option.description}</p>
              <span className="mt-4 inline-flex text-xs font-bold text-action">
                {saving ? "Creating…" : "Create draft →"}
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const getCurrentDraft = () => draft;
  const editorDraft = getCurrentDraft();
  if (editorDraft) {
    const draft = editorDraft;
    const isPurchaseRequisition = draft.kind === "purchase_requisition";
    const isPurchaseOrder = draft.kind === "purchase_order";
    const isGoodsReceived = draft.kind === "goods_received";
    const isMaterialRequisition = draft.kind === "material_requisition";
    const isVariationOrder = draft.kind === "variation_order";
    const isWorkServiceRequest = draft.kind === "work_service_request";
    const guidedFormKind: GuidedFormKind | undefined = isPurchaseRequisition
      ? "purchase_requisition"
      : isPurchaseOrder
        ? "purchase_order"
        : isGoodsReceived
          ? "goods_received"
          : isMaterialRequisition
            ? "material_requisition"
            : isVariationOrder
              ? "variation_order"
              : isWorkServiceRequest
                ? "work_service_request"
                : undefined;
    const guidedSteps = guidedFormKind ? GUIDED_FORM_STEPS[guidedFormKind] : undefined;
    const isGuidedForm = Boolean(guidedSteps);
    const lineLabel = isPurchaseRequisition
      ? "Requested item"
      : isPurchaseOrder
        ? "Order item"
        : isGoodsReceived
          ? "Received item"
          : isMaterialRequisition
            ? "Material"
            : isVariationOrder
              ? "Change impact"
              : isWorkServiceRequest
                ? "Task / requirement"
                : "Line item";
    const addLineLabel = isPurchaseRequisition
      ? "Add requested item"
      : isPurchaseOrder
        ? "Add order item"
        : isGoodsReceived
          ? "Add received item"
          : isMaterialRequisition
            ? "Add material"
            : isVariationOrder
              ? "Add impact"
              : isWorkServiceRequest
                ? "Add task / requirement"
                : "Add line item";
    const quantityLabel = isGoodsReceived
      ? "Quantity received"
      : isPurchaseOrder
        ? "Quantity ordered"
        : isMaterialRequisition || isPurchaseRequisition
          ? "Quantity requested"
          : isWorkServiceRequest
            ? "Quantity / hours (if applicable)"
            : isVariationOrder
              ? "Quantity / measure (if applicable)"
              : "Quantity";
    const amountLabel = isVariationOrder
      ? "Amount change (+/-)"
      : isPurchaseOrder
        ? "Line total"
        : isGoodsReceived || isMaterialRequisition
          ? "Value (optional)"
          : isWorkServiceRequest
            ? "Estimated value (optional)"
            : isPurchaseRequisition
              ? "Estimated value (optional)"
              : "Amount";
    const notesLabel = isVariationOrder
      ? "Impact notes (schedule / delivery)"
      : isGoodsReceived
        ? "Inspection / discrepancy notes"
        : isMaterialRequisition
          ? "Material notes / specifications"
          : isWorkServiceRequest
            ? "Work instructions / notes"
            : isPurchaseRequisition
              ? "Specifications / request notes"
              : isPurchaseOrder
                ? "Item specifications / notes"
                : "Line notes";
    const descriptionLabel = isPurchaseRequisition
      ? "Item / service"
      : isPurchaseOrder
        ? "Goods / service"
        : isGoodsReceived
          ? "Received item"
          : isMaterialRequisition
            ? "Material"
            : isVariationOrder
              ? "Change impact"
              : isWorkServiceRequest
                ? "Task / service"
                : "Description";
    const linePlaceholder = isPurchaseRequisition
      ? "e.g. 500 printed brochures"
      : isPurchaseOrder
        ? "e.g. Office chairs, including model and specification"
        : isGoodsReceived
          ? "e.g. 10 cartons received"
          : isMaterialRequisition
            ? "e.g. 20 sheets of 3 mm acrylic"
            : isVariationOrder
              ? "e.g. Add a wall-mounted sign at reception"
              : isWorkServiceRequest
                ? "e.g. Repair the reception counter lighting"
                : "";
    const emptyLineTitle = isPurchaseRequisition
      ? "No items added to this request yet"
      : isPurchaseOrder
        ? "No items on this order yet"
        : isGoodsReceived
          ? "No received items added yet"
          : isMaterialRequisition
            ? "No materials added yet"
            : isVariationOrder
              ? "No impact items added yet"
              : isWorkServiceRequest
                ? "No task lines added yet"
                : "No items added yet";
    const emptyLineDescription = isPurchaseRequisition
      ? "List each product or service, including its quantity and estimated amount where available."
      : isPurchaseOrder
        ? "List each good or service, with its agreed quantity, unit and line amount."
        : isGoodsReceived
          ? "Record the quantity actually delivered. Add notes for damaged, missing, or substituted items."
          : isMaterialRequisition
            ? "List each material and the quantity needed. Use notes for size, colour, or other specifications."
            : isVariationOrder
              ? "Add costed work or other impacts when relevant. Use line notes for schedule or delivery changes."
              : isWorkServiceRequest
                ? "Add separate tasks, parts, or service requirements when useful. The overall request is described above."
                : "Add a line when this form needs a quantity or amount breakdown.";
    const totalLabel = isVariationOrder
      ? "Net change"
      : isGoodsReceived
        ? "Total value"
        : isMaterialRequisition
          ? "Estimated value"
          : isWorkServiceRequest || isPurchaseRequisition
            ? "Estimated total"
            : isPurchaseOrder
              ? "Order total"
              : "Total";
    const describedLineCount = draft.payload.lines.filter((line) => line.description.trim()).length;
    const itemWithQuantityCount = draft.payload.lines.filter(
      (line) => line.description.trim() && line.quantity > 0,
    ).length;
    const hasProposedChange = Boolean(draft.payload.purpose?.trim());
    const hasWorkServiceDescription = Boolean(
      draft.payload.scope?.trim() || draft.payload.purpose?.trim(),
    );
    const hasSupplier = Boolean(draft.supplierId);
    const hasReceiptSource = hasSupplier || Boolean(draft.payload.receivedFrom?.trim());
    const selectedSupplierName = suppliers.find((supplier) => supplier.id === draft.supplierId)?.name
      ?? draft.supplierName;
    const missingReceiptFields = isGoodsReceived
      ? [
        ...(!hasReceiptSource ? ["Choose a supplier or enter who the goods were received from."] : []),
        ...(!draft.payload.receivedAt?.trim() ? ["Enter the date received."] : []),
        ...(!draft.payload.inspectorName?.trim() ? ["Name the inspector."] : []),
        ...(!draft.payload.condition?.trim() ? ["Record the condition of the delivery."] : []),
        ...(itemWithQuantityCount === 0 ? ["Add an item with a description and received quantity."] : []),
      ]
      : [];
    const guidedFormCanSubmit = isPurchaseRequisition
      ? describedLineCount > 0
      : isPurchaseOrder
        ? hasSupplier && describedLineCount > 0
        : isGoodsReceived
          ? missingReceiptFields.length === 0
          : isMaterialRequisition
            ? itemWithQuantityCount > 0
            : isVariationOrder
              ? hasProposedChange
              : isWorkServiceRequest
                ? hasWorkServiceDescription
                : true;
    const goToGuidedStep = (index: number) => {
      const step = guidedSteps?.[index];
      if (!step) return;
      setGuidedFormStep(step.id);
      document
        .getElementById(`operational-form-${draft.id}-${step.id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    return (
      <div className="grid gap-5 pb-24 lg:pb-6">
        <div className="no-print sticky top-0 z-30 -mx-4 -mt-4 mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-line/70 bg-card/95 px-4 py-2.5 shadow-2xs backdrop-blur-md sm:-mx-6 sm:px-6 sm:-mt-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button variant="ghost" className="h-10 min-h-10 shrink-0 px-3 text-xs" onClick={backToRegister}>
              ← <span className="hidden sm:inline">All forms</span><span className="sm:hidden">Back</span>
            </Button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="max-w-[42vw] truncate font-display text-sm font-extrabold text-ink sm:max-w-none sm:text-base">
                  {draft.title}
                </h1>
                <Pill tone={statusTone(draft.status)}>{draft.status}</Pill>
                {hasUnsavedChanges && <span className="text-[10px] font-bold text-gold-deep">Unsaved</span>}
              </div>
              <p className="truncate font-mono text-[11px] text-muted">
                {draft.number} · {kindLabel(draft.kind)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {!isGuidedForm && (
              <>
                <Button
                  variant="ghost"
                  className="h-10 min-h-10 px-3 text-xs"
                  onClick={() => setViewMode(viewMode === "preview" ? "edit" : "preview")}
                >
                  {viewMode === "preview" ? "Edit form" : "Live preview"}
                </Button>
                <Button
                  variant="ghost"
                  className="h-10 min-h-10 px-3 text-xs"
                  onClick={() => {
                    if (viewMode !== "preview") {
                      setViewMode("preview");
                      return;
                    }
                    printForm();
                  }}
                >
                  {viewMode === "preview" ? "Print" : "Print preview"}
                </Button>
              </>
            )}
            {editable && (
              <>
                <Button className="h-10 min-h-10 px-3 text-xs" onClick={() => void saveDraft()} disabled={saving || !hasUnsavedChanges}>
                  Save draft
                </Button>
                {isGuidedForm
                  ? (
                    <Button
                      variant="gold"
                      className="h-10 min-h-10 px-3 text-xs"
                      onClick={() => void submitDraft()}
                      disabled={saving || !guidedFormCanSubmit}
                    >
                      {saving ? "Submitting…" : "Submit for approval"}
                    </Button>
                  )
                  : (
                    <Button variant="gold" className="h-10 min-h-10 px-3 text-xs" onClick={() => void submitDraft()} disabled={saving}>
                      {hasUnsavedChanges ? "Save & submit" : "Submit"}
                    </Button>
                  )}
              </>
            )}
            {draft.status === "submitted" && canManage && (
              <>
                <Button variant="gold" className="h-10 min-h-10 px-3 text-xs" onClick={() => void transition("approve")}>
                  Approve
                </Button>
                <Button variant="danger" className="h-10 min-h-10 px-3 text-xs" onClick={() => void transition("reject")}>
                  Reject
                </Button>
              </>
            )}
          </div>
        </div>

        {error && (
          <div className="no-print">
            <Panel title="Could not complete the action">
              <p className="text-sm text-danger">{error}</p>
            </Panel>
          </div>
        )}

        {!isGuidedForm && viewMode === "preview" ? (
          <FormPaper form={draft} company={ws?.company} printOptions={printOptions} />
        ) : (
          <div className="grid gap-4">
            {isGuidedForm && guidedSteps && (
              <>
                <nav
                  aria-label={
                    isPurchaseOrder
                      ? "Purchase order sections"
                      : isGoodsReceived
                        ? "Goods received sections"
                        : isMaterialRequisition
                          ? "Material requisition sections"
                          : isWorkServiceRequest
                            ? "Work / service request sections"
                          : isVariationOrder
                            ? "Variation order sections"
                            : "Purchase requisition sections"
                  }
                  className="no-print sticky top-28 z-20 -mx-4 border-b border-line/70 bg-card/95 px-4 py-2 shadow-2xs backdrop-blur-md sm:-mx-6 sm:top-14 sm:px-6"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <ol className="grid min-w-[220px] flex-1 grid-cols-3 gap-1.5 sm:min-w-[26rem] sm:gap-2">
                      {guidedSteps.map((step, index) => {
                        const active = step.id === guidedFormStep;
                        return (
                          <li key={step.id}>
                            <button
                              type="button"
                              aria-current={active ? "step" : undefined}
                              onClick={() => goToGuidedStep(index)}
                              className={[
                                "flex min-h-10 w-full items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:gap-2 sm:px-3",
                                active
                                  ? "border-gold/60 bg-gold/10 text-ink"
                                  : "border-line bg-background/40 text-muted hover:border-gold/40 hover:text-ink",
                              ].join(" ")}
                            >
                              <span
                                className={[
                                  "grid size-6 shrink-0 place-items-center rounded-full font-mono text-[10px] font-bold sm:size-7 sm:text-xs",
                                  active ? "bg-gold text-on-gold" : "bg-paper text-muted",
                                ].join(" ")}
                              >
                                {String(index + 1).padStart(2, "0")}
                              </span>
                              <span className="min-w-0 truncate text-[10px] font-bold leading-tight sm:text-xs">
                                {step.label}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                    <div className="flex w-full shrink-0 items-center justify-between gap-1.5 sm:w-auto sm:justify-end">
                      <Button
                        variant="ghost"
                        className="h-9 min-h-9 gap-1.5 px-2.5 text-xs"
                        onClick={() => goToGuidedStep(guidedSteps.length - 1)}
                      >
                        <Eye className="size-3.5" />
                        Preview
                      </Button>
                      <PrintOptionsDropdown
                        options={printOptions}
                        onChange={setPrintOptions}
                        fields={["showPreparedBy", "showApprovedBy", "showLineTotal"]}
                        labels={{
                          showPreparedBy: "Show requester details",
                          showApprovedBy: "Show approval signature",
                          showLineTotal: "Show line amount / value",
                        }}
                      />
                      <Button
                        variant="ghost"
                        className="h-9 min-h-9 gap-1.5 px-2.5 text-xs"
                        onClick={printForm}
                      >
                        <Printer className="size-3.5" />
                        <span className="hidden sm:inline">Print / Save PDF</span>
                        <span className="sm:hidden">Print</span>
                      </Button>
                    </div>
                  </div>
                </nav>
              </>
            )}

            <section
              id={`operational-form-${draft.id}-details`}
              data-guided-step="details"
              className="scroll-mt-48 sm:scroll-mt-28"
            >
              <Panel title={
                isPurchaseRequisition
                  ? "Request details"
                  : isPurchaseOrder
                    ? "Supplier & order details"
                    : isGoodsReceived
                      ? "Delivery details"
                      : isMaterialRequisition
                        ? "Material request details"
                        : isWorkServiceRequest
                          ? "Request details"
                        : isVariationOrder
                          ? "Change details"
                          : "Form details"
              }>
                {(isPurchaseRequisition || isPurchaseOrder || isGoodsReceived || isMaterialRequisition || isVariationOrder || isWorkServiceRequest) && (
                  <p className="mb-4 text-sm leading-relaxed text-muted">
                    {isPurchaseRequisition
                      ? "Start with who is requesting the purchase and when it is needed. Supplier and job details can be left blank if they are not known yet."
                      : isPurchaseOrder
                        ? "Choose who will supply the order, connect it to the relevant job, and confirm when the goods or services are needed."
                        : isGoodsReceived
                          ? "Identify the source of the delivery, when it arrived, and who checked it. Add the supplier when known, or enter who it was received from."
                          : isMaterialRequisition
                            ? "Identify who needs the materials, who they are for, and where they should be issued. Link a job when relevant."
                              : isWorkServiceRequest
                                ? "Identify who needs the work, the affected person or area, where it should happen, and when it is needed. Link a job when relevant."
                                : "Link this change to the affected job and identify who is requesting it. Add a needed-by date when timing matters."}
                  </p>
                )}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <div>
                    <Field label="Business division / brand">
                      <Select
                        value={draft.payload.division}
                        disabled={!editable}
                        onChange={(event) =>
                          updatePayload(
                            "division",
                            event.target.value === "signage" ? "signage" : "branding",
                          )
                        }
                      >
                        <option value="branding">{divisionDisplayName("branding", ws?.company)}</option>
                        <option value="signage">{divisionDisplayName("signage", ws?.company)}</option>
                      </Select>
                    </Field>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted">
                      A linked job sets the division; otherwise choose the logo for this form.
                    </p>
                  </div>
                  <Field label="Document title">
                    <TextInput value={draft.title} disabled={!editable} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
                  </Field>
                  <Field label="Priority">
                    <Select value={draft.priority} disabled={!editable} onChange={(event) => setDraft({ ...draft, priority: event.target.value as OperationalForm["priority"] })}>
                      <option value="low">Low</option>
                      <option value="normal">Normal</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </Select>
                  </Field>
                  <Field label="Requester">
                    <TextInput value={draft.requesterName} disabled={!editable} onChange={(event) => setDraft({ ...draft, requesterName: event.target.value })} />
                  </Field>
                  <Field label={
                    isGoodsReceived
                      ? "Receiving department"
                      : isMaterialRequisition
                        ? "Requesting department"
                        : isWorkServiceRequest
                          ? "Requesting department"
                        : "Department"
                  }>
                    <TextInput value={draft.department} disabled={!editable} onChange={(event) => setDraft({ ...draft, department: event.target.value })} />
                  </Field>
                  {!isGoodsReceived && (
                    <>
                      <Field label={
                        isMaterialRequisition
                          ? "Issue to / recipient"
                          : isWorkServiceRequest
                            ? "Requested for / affected area"
                            : "Requested for"
                      }>
                        <TextInput value={draft.requestedFor} disabled={!editable} onChange={(event) => setDraft({ ...draft, requestedFor: event.target.value })} />
                      </Field>
                      <Field label={
                        isPurchaseOrder
                          ? "Required delivery date"
                          : isWorkServiceRequest
                            ? "Needed by"
                            : "Needed / due date"
                      }>
                        <TextInput type="date" value={draft.dueDate} disabled={!editable} onChange={(event) => setDraft({ ...draft, dueDate: event.target.value })} />
                      </Field>
                    </>
                  )}
                  {["purchase_requisition", "purchase_order", "goods_received"].includes(draft.kind) && (
                    <Field label="Supplier">
                      <Select value={draft.supplierId ?? ""} disabled={!editable} onChange={(event) => setDraft({ ...draft, supplierId: event.target.value || undefined })}>
                        <option value="">No supplier selected</option>
                        {suppliers.map((supplier) => (
                          <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
                        ))}
                      </Select>
                    </Field>
                  )}
                  {isGoodsReceived && (
                    <>
                      <Field label="Received from">
                        <TextInput value={draft.payload.receivedFrom ?? ""} disabled={!editable} onChange={(event) => updatePayload("receivedFrom", event.target.value)} />
                      </Field>
                      <Field label="Received on">
                        <TextInput type="date" value={draft.payload.receivedAt ?? ""} disabled={!editable} onChange={(event) => updatePayload("receivedAt", event.target.value)} />
                      </Field>
                      <Field label="Inspected by">
                        <TextInput value={draft.payload.inspectorName ?? ""} disabled={!editable} onChange={(event) => updatePayload("inspectorName", event.target.value)} />
                      </Field>
                    </>
                  )}
                  {isPurchaseOrder && (
                    <Field label="Delivery location">
                      <TextInput value={draft.payload.location ?? ""} disabled={!editable} onChange={(event) => updatePayload("location", event.target.value)} />
                    </Field>
                  )}
                  {isMaterialRequisition && (
                    <Field label="Issue location">
                      <TextInput value={draft.payload.location ?? ""} disabled={!editable} onChange={(event) => updatePayload("location", event.target.value)} />
                    </Field>
                  )}
                  {isWorkServiceRequest && (
                    <Field label="Work location">
                      <TextInput value={draft.payload.location ?? ""} disabled={!editable} onChange={(event) => updatePayload("location", event.target.value)} />
                    </Field>
                  )}
                  <Field label="Related job">
                    <Select
                      value={draft.jobId ?? ""}
                      disabled={!editable}
                      onChange={(event) => {
                        const jobId = event.target.value || undefined;
                        const jobDivision = jobs.find((job) => job.id === jobId)?.division;
                        setDraft({
                          ...draft,
                          jobId,
                          payload: {
                            ...draft.payload,
                            division:
                              jobDivision === "signage" || jobDivision === "branding"
                                ? jobDivision
                                : draft.payload.division,
                          },
                        });
                      }}
                    >
                      <option value="">No job selected</option>
                      {jobs.map((job) => (
                        <option key={job.id} value={job.id}>{job.number} — {job.title}</option>
                      ))}
                    </Select>
                  </Field>
                </div>
              </Panel>
            </section>

            <section
              id={`operational-form-${draft.id}-items`}
              data-guided-step="items"
              className="grid gap-4 scroll-mt-48 sm:scroll-mt-28"
            >
            <Panel title={
              isPurchaseRequisition
                ? "Purpose and justification"
                : isPurchaseOrder
                  ? "Order purpose & terms"
                  : isGoodsReceived
                    ? "Inspection & discrepancies"
                    : isMaterialRequisition
                      ? "Materials & intended use"
                      : isWorkServiceRequest
                        ? "Work & service details"
                      : isVariationOrder
                        ? "Scope and change"
                        : "Purpose and context"
            }>
              {(isPurchaseRequisition || isPurchaseOrder || isGoodsReceived || isMaterialRequisition || isVariationOrder || isWorkServiceRequest) && (
                <p className="mb-4 text-sm leading-relaxed text-muted">
                  {isPurchaseRequisition
                    ? "Explain what the purchase supports and why it is needed. Add each requested product or service as its own item below."
                    : isPurchaseOrder
                      ? "Describe what this order is for, then add the agreed goods or services and payment terms."
                      : isGoodsReceived
                        ? "Record the overall condition and any discrepancies. Add each received item below using the actual quantity delivered."
                        : isMaterialRequisition
                          ? "Explain how the materials will be used and why they are needed. List each material and quantity separately."
                          : isWorkServiceRequest
                            ? "Describe the work or service needed and the business reason. Add separate task or requirement lines below when they make the request clearer."
                            : "Record what was agreed, what needs to change, and why. Add cost or work impacts below; use the notes to explain schedule effects."}
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                {isGoodsReceived ? (
                  <Field label="Overall condition">
                    <TextArea value={draft.payload.condition ?? ""} disabled={!editable} onChange={(event) => updatePayload("condition", event.target.value)} />
                  </Field>
                ) : isVariationOrder ? (
                  <>
                    <Field label="Current approved scope">
                      <TextArea value={draft.payload.scope ?? ""} disabled={!editable} onChange={(event) => updatePayload("scope", event.target.value)} />
                    </Field>
                    <Field label="Change requested">
                      <TextArea value={draft.payload.purpose ?? ""} disabled={!editable} onChange={(event) => updatePayload("purpose", event.target.value)} />
                    </Field>
                  </>
                ) : (
                  <Field label={
                    isPurchaseOrder
                      ? "Order purpose / scope"
                      : isMaterialRequisition
                        ? "Intended use"
                        : isWorkServiceRequest
                          ? "Work or service needed"
                          : "Purpose / scope"
                  }>
                    <TextArea
                      value={
                        isWorkServiceRequest
                          ? (draft.payload.scope?.trim() ? draft.payload.scope : draft.payload.purpose ?? "")
                          : draft.payload.purpose ?? draft.payload.scope ?? ""
                      }
                      disabled={!editable}
                      onChange={(event) => updatePayload("scope", event.target.value)}
                    />
                  </Field>
                )}
                <Field label={
                  isVariationOrder
                    ? "Reason for change"
                    : isPurchaseOrder
                      ? "Order note / justification"
                      : isGoodsReceived
                        ? "Discrepancies / notes"
                        : isMaterialRequisition
                          ? "Why are these materials needed?"
                          : isWorkServiceRequest
                            ? "Reason / business impact"
                          : "Reason / justification"
                }>
                  <TextArea value={draft.payload.reason ?? ""} disabled={!editable} onChange={(event) => updatePayload("reason", event.target.value)} />
                </Field>
                {draft.kind === "purchase_order" && (
                  <Field label="Payment terms">
                    <TextInput value={draft.payload.paymentTerms ?? ""} disabled={!editable} onChange={(event) => updatePayload("paymentTerms", event.target.value)} />
                  </Field>
                )}
              </div>
            </Panel>

            <Panel title={
                isPurchaseRequisition
                  ? `Requested items (${describedLineCount})`
                  : isPurchaseOrder
                    ? `Order items (${describedLineCount})`
                    : isGoodsReceived
                      ? `Received items (${describedLineCount})`
                      : isMaterialRequisition
                        ? `Materials requested (${describedLineCount})`
                        : isWorkServiceRequest
                          ? `Tasks / requirements (${describedLineCount})`
                        : isVariationOrder
                          ? `Change impacts (${describedLineCount})`
                          : "Items / requirements"
            }>
              {draft.payload.lines.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line p-5 text-center">
                  <p className="text-sm font-semibold text-ink">{emptyLineTitle}</p>
                  <p className="mx-auto mt-1 max-w-lg text-sm leading-relaxed text-muted">{emptyLineDescription}</p>
                  {editable && (
                    <Button variant="ghost" className="mt-4 min-h-11 px-4" onClick={addLine}>
                      + {addLineLabel}
                    </Button>
                  )}
                </div>
              ) : (
                <div className="grid gap-3">
                  {draft.payload.lines.map((line, index) => (
                    <article key={line.id} className="rounded-2xl border border-line bg-background/40 p-4 sm:p-5">
                      <header className="mb-4 flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gold/10 font-mono text-xs font-bold text-gold-deep">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-ink">{lineLabel}</p>
                            <p className="truncate text-xs text-muted">
                              {line.description || "Add a clear description"}
                            </p>
                          </div>
                        </div>
                        {editable && (
                          <Button
                            variant="danger"
                            className="min-h-10 shrink-0 px-3 text-xs"
                            onClick={() => setDraft({
                              ...draft,
                              payload: {
                                ...draft.payload,
                                lines: draft.payload.lines.filter((_, lineIndex) => lineIndex !== index),
                              },
                            })}
                          >
                            Remove
                          </Button>
                        )}
                      </header>
                      <div className="grid gap-4">
                        <Field label={descriptionLabel}>
                          <TextInput
                            value={line.description}
                            placeholder={linePlaceholder}
                            disabled={!editable}
                            onChange={(event) => updateLine(index, { description: event.target.value })}
                          />
                        </Field>
                        <div className="grid gap-4 sm:grid-cols-3">
                          <Field label={quantityLabel}>
                            <TextInput
                              type="number"
                              min="0"
                              value={line.quantity}
                              disabled={!editable}
                              onChange={(event) => updateLine(index, { quantity: Number(event.target.value) || 0 })}
                            />
                          </Field>
                          <Field label="Unit">
                            <TextInput
                              value={line.unit}
                              disabled={!editable}
                              onChange={(event) => updateLine(index, { unit: event.target.value })}
                            />
                          </Field>
                          <Field label={amountLabel}>
                            <TextInput
                              type="number"
                              min={isVariationOrder ? undefined : "0"}
                              step="0.01"
                              value={(line.amountCents / 100).toFixed(2)}
                              disabled={!editable}
                              onChange={(event) => updateLine(index, {
                                amountCents: Math.round((Number(event.target.value) || 0) * 100),
                              })}
                            />
                          </Field>
                        </div>
                      {editable && (
                          <Field label={notesLabel}>
                            <TextInput
                              value={line.notes}
                              onChange={(event) => updateLine(index, { notes: event.target.value })}
                            />
                          </Field>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
              {draft.payload.lines.length > 0 && editable && (
                <Button
                  variant="ghost"
                  className="mt-4 min-h-12 w-full border border-dashed border-line"
                  onClick={addLine}
                >
                  + {addLineLabel}
                </Button>
              )}
              {draft.payload.lines.length > 0 && (
                <div className="mt-4 flex justify-end gap-3 border-t border-line pt-3 text-sm">
                  <span className="font-semibold text-muted">{totalLabel}</span>
                  <Money
                    cents={draft.payload.lines.reduce((sum, line) => sum + line.amountCents, 0)}
                    currencyCode={ws?.company.currencyCode}
                    currencySymbol={ws?.company.currencySymbol}
                  />
                </div>
              )}
            </Panel>
            </section>

            {isGuidedForm && (
              <section
                id={`operational-form-${draft.id}-review`}
                data-guided-step="review"
                className="grid gap-4 scroll-mt-48 sm:scroll-mt-28"
              >
                <div className="no-print">
                  <Panel title={
                    isPurchaseOrder
                      ? "Review purchase order"
                      : isGoodsReceived
                        ? "Review goods received"
                        : isMaterialRequisition
                          ? "Review materials request"
                          : isWorkServiceRequest
                            ? "Review Work / Service Request"
                          : isVariationOrder
                            ? "Review change order"
                            : "Review before submitting"
                  }>
                    <p className="text-sm leading-relaxed text-muted">
                      {isPurchaseOrder
                        ? "Confirm the supplier, delivery timing, terms and line totals. Approval authorizes the order; submitting only sends it for review."
                        : isGoodsReceived
                          ? "Confirm the source, date, inspector, received quantities and condition before submitting this receipt for approval."
                          : isMaterialRequisition
                            ? "Confirm who needs the materials, where they should go, and the quantities required. Approval authorizes the issue request."
                            : isWorkServiceRequest
                              ? "Confirm who needs the work, where it should happen, what is required, and when. Submit for approval before assigning or starting the work."
                              : isVariationOrder
                                ? "Confirm the original scope, requested change and any cost or schedule impacts. Submit for approval before carrying out the changed work."
                                : "Check the request details, justification and item quantities. Submitting sends this draft for approval; it does not create a purchase order."}
                    </p>
                    {isPurchaseRequisition ? (
                      <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-3">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Requester</p>
                          <p className="mt-1 text-sm font-semibold text-ink">{draft.requesterName || "Not entered"}</p>
                          <p className="mt-1 text-xs text-muted">{draft.department || "No department selected"}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Purpose</p>
                          <p className="mt-1 text-sm font-semibold text-ink">
                            {draft.payload.purpose || draft.payload.scope || "Not entered"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Requested items</p>
                          <p className="mt-1 text-sm font-semibold text-ink">
                            {describedLineCount} {describedLineCount === 1 ? "item" : "items"}
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            {draft.dueDate ? `Needed by ${displayDate(draft.dueDate)}` : "No needed-by date"}
                          </p>
                        </div>
                      </div>
                    ) : isPurchaseOrder ? (
                      <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-3">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Supplier</p>
                          <p className="mt-1 text-sm font-semibold text-ink">{selectedSupplierName || "Not selected"}</p>
                          <p className="mt-1 text-xs text-muted">
                            {draft.jobNumber ? `For ${draft.jobNumber}` : "No related job"}
                          </p>
                          {draft.payload.location && (
                            <p className="mt-1 text-xs text-muted">
                              Deliver to {draft.payload.location}
                            </p>
                          )}
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Requested by</p>
                          <p className="mt-1 text-sm font-semibold text-ink">{draft.requesterName || "Not entered"}</p>
                          <p className="mt-1 text-xs text-muted">
                            {draft.dueDate ? `Needed by ${displayDate(draft.dueDate)}` : "No needed-by date"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Order terms & value</p>
                          <p className="mt-1 text-sm font-semibold text-ink">{draft.payload.paymentTerms || "No payment terms entered"}</p>
                          <p className="mt-1 text-xs text-muted">
                            {describedLineCount} {describedLineCount === 1 ? "item" : "items"} ·{" "}
                            <Money
                              cents={draft.payload.lines.reduce((sum, line) => sum + line.amountCents, 0)}
                              currencyCode={ws?.company.currencyCode}
                              currencySymbol={ws?.company.currencySymbol}
                            />
                          </p>
                        </div>
                      </div>
                    ) : isGoodsReceived ? (
                      <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-3">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Source & job</p>
                          <p className="mt-1 text-sm font-semibold text-ink">
                            {selectedSupplierName || draft.payload.receivedFrom || "Not recorded"}
                          </p>
                          {draft.payload.receivedFrom && selectedSupplierName && (
                            <p className="mt-1 text-xs text-muted">Received from {draft.payload.receivedFrom}</p>
                          )}
                          <p className="mt-1 text-xs text-muted">
                            {draft.jobNumber ? `For ${draft.jobNumber}` : "No related job"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Receipt & inspection</p>
                          <p className="mt-1 text-sm font-semibold text-ink">
                            {draft.payload.receivedAt ? displayDate(draft.payload.receivedAt) : "Date not entered"}
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            {draft.payload.inspectorName ? `Inspected by ${draft.payload.inspectorName}` : "Inspector not entered"}
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            {draft.payload.condition || "Condition not recorded"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Received items</p>
                          <p className="mt-1 text-sm font-semibold text-ink">
                            {itemWithQuantityCount} {itemWithQuantityCount === 1 ? "item" : "items"}
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            Total value:{" "}
                            <Money
                              cents={draft.payload.lines.reduce((sum, line) => sum + line.amountCents, 0)}
                              currencyCode={ws?.company.currencyCode}
                              currencySymbol={ws?.company.currencySymbol}
                            />
                          </p>
                        </div>
                        {draft.payload.reason && (
                          <div className="sm:col-span-3">
                            <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Discrepancies / notes</p>
                            <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{draft.payload.reason}</p>
                          </div>
                        )}
                      </div>
                    ) : isMaterialRequisition ? (
                      <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-3">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Requested by</p>
                          <p className="mt-1 text-sm font-semibold text-ink">{draft.requesterName || "Not entered"}</p>
                          <p className="mt-1 text-xs text-muted">
                            {draft.department || "No requesting department"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Issue destination</p>
                          <p className="mt-1 text-sm font-semibold text-ink">
                            {draft.requestedFor || "No recipient entered"}
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            {[draft.payload.location, draft.jobNumber].filter(Boolean).join(" · ") || "No location or job"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Materials & timing</p>
                          <p className="mt-1 text-sm font-semibold text-ink">
                            {itemWithQuantityCount} {itemWithQuantityCount === 1 ? "material" : "materials"}
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            {draft.dueDate ? `Needed by ${displayDate(draft.dueDate)}` : "No needed-by date"}
                          </p>
                        </div>
                        <div className="sm:col-span-3">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Intended use</p>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-ink">
                            {draft.payload.scope || "Not entered"}
                          </p>
                        </div>
                        {draft.payload.reason && (
                          <div className="sm:col-span-3">
                            <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Why materials are needed</p>
                            <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{draft.payload.reason}</p>
                          </div>
                        )}
                      </div>
                    ) : isWorkServiceRequest ? (
                      <div className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-3">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Requested by</p>
                          <p className="mt-1 text-sm font-semibold text-ink">{draft.requesterName || "Not entered"}</p>
                          <p className="mt-1 text-xs text-muted">{draft.department || "No requesting department"}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Work location & job</p>
                          <p className="mt-1 text-sm font-semibold text-ink">{draft.payload.location || "No work location entered"}</p>
                          <p className="mt-1 text-xs text-muted">
                            {[draft.requestedFor, draft.jobNumber].filter(Boolean).join(" · ") || "No affected person, area, or job"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Timing & task lines</p>
                          <p className="mt-1 text-sm font-semibold text-ink">
                            {draft.dueDate ? `Needed by ${displayDate(draft.dueDate)}` : "No requested completion date"}
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            {describedLineCount} {describedLineCount === 1 ? "supporting line" : "supporting lines"}
                          </p>
                        </div>
                        <div className="sm:col-span-3">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Work or service needed</p>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-ink">
                            {draft.payload.scope?.trim() ? draft.payload.scope : draft.payload.purpose || "Not entered"}
                          </p>
                        </div>
                        {draft.payload.reason && (
                          <div className="sm:col-span-3">
                            <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Reason / business impact</p>
                            <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{draft.payload.reason}</p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Requester / job</p>
                          <p className="mt-1 text-sm font-semibold text-ink">{draft.requesterName || "Not entered"}</p>
                          <p className="mt-1 text-xs text-muted">
                            {[draft.department, draft.jobNumber].filter(Boolean).join(" · ") || "No job linked"}
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            {draft.dueDate ? `Needed by ${displayDate(draft.dueDate)}` : "No needed-by date"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Change requested</p>
                          <p className="mt-1 whitespace-pre-wrap text-sm font-semibold text-ink">
                            {draft.payload.purpose || "Not entered"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Current approved scope</p>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-ink">
                            {draft.payload.scope || "Not entered"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Impact estimate</p>
                          <p className="mt-1 text-sm font-semibold text-ink">
                            {describedLineCount} {describedLineCount === 1 ? "impact line" : "impact lines"}
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            Total change:{" "}
                            <Money
                              cents={draft.payload.lines.reduce((sum, line) => sum + line.amountCents, 0)}
                              currencyCode={ws?.company.currencyCode}
                              currencySymbol={ws?.company.currencySymbol}
                            />
                          </p>
                        </div>
                        {draft.payload.reason && (
                          <div className="sm:col-span-2">
                            <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Reason for change</p>
                            <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{draft.payload.reason}</p>
                          </div>
                        )}
                      </div>
                    )}
                    {editable && !guidedFormCanSubmit && (
                      isGoodsReceived ? (
                        <div className="mt-4 rounded-xl border border-gold/40 bg-gold/10 px-3 py-3 text-sm text-ink">
                          <p className="font-semibold">Complete these details before submitting:</p>
                          <ul className="mt-2 list-disc space-y-1 pl-5">
                            {missingReceiptFields.map((message) => <li key={message}>{message}</li>)}
                          </ul>
                        </div>
                      ) : (
                        <p className="mt-4 rounded-xl border border-gold/40 bg-gold/10 px-3 py-2 text-sm text-ink">
                          {isPurchaseRequisition
                            ? "Add at least one described item to Requested items before submitting."
                            : isPurchaseOrder
                              ? "Select a supplier and add at least one described order item before submitting."
                              : isMaterialRequisition
                                ? "Add at least one material with a description and positive quantity before submitting."
                                : isWorkServiceRequest
                                  ? "Describe the work or service needed before submitting."
                                  : "Describe the proposed change before submitting."}
                        </p>
                      )
                    )}
                  </Panel>
                </div>
                <FormPaper form={draft} company={ws?.company} printOptions={printOptions} />
              </section>
            )}

            <div className="no-print grid gap-4">
              {draft.status === "submitted" && canManage && (
                <Panel title="Approval decision">
                  <Field label="Decision note">
                    <TextArea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Add a note when rejecting or cancelling (optional)" />
                  </Field>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="ghost" onClick={() => void transition("cancel")}>Cancel form</Button>
                  </div>
                </Panel>
              )}
              {draft.status === "rejected" && draft.rejectedReason && (
                <Panel title="Returned for changes">
                  <p className="text-sm text-danger">{draft.rejectedReason}</p>
                </Panel>
              )}
              {draft.status === "cancelled" && draft.cancelledReason && (
                <Panel title="Cancellation note">
                  <p className="text-sm text-muted">{draft.cancelledReason}</p>
                </Panel>
              )}
              {draft.status === "approved" && (
                <Panel title="Approval complete">
                  <p className="text-sm text-ok">Approved by {draft.approvedByName || "the approver"}.</p>
                </Panel>
              )}
            </div>
            {editable && (
              <div className="no-print flex justify-end">
                <Button variant="danger" onClick={() => void removeDraft()}>Delete draft</Button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <PageTitle title={selectedKind === "all" ? "Form Register" : kindLabel(selectedKind)}>
        {canManage && (
          <Button variant="gold" onClick={() => changeCreateMode("choose")}>
            + New Form
          </Button>
        )}
        {draft && (
          <Button variant="ghost" onClick={printForm}>
            Print
          </Button>
        )}
      </PageTitle>

      <p className="-mt-2 max-w-3xl text-sm leading-relaxed text-muted">
        {selectedKind === "all"
          ? "All operational forms in one place. Choose a type in the sidebar or use the filters below to narrow the register."
          : `Showing ${kindLabel(selectedKind)} forms. Select All form types below to return to the full register.`}
      </p>

      {error && (
        <Panel title="Could not complete the action">
          <p className="text-sm text-danger">{error}</p>
        </Panel>
      )}

      <Panel title="Filter forms">
        <div className="grid gap-3 md:grid-cols-[1fr_220px_180px]">
          <TextInput value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by number, title, or requester" />
          <Select
            value={selectedKind}
            onChange={(event) => {
              const nextKind = event.target.value as "all" | OperationalFormKind;
              setSelectedKind(nextKind);
              onSelectedKindChange(nextKind);
            }}
          >
            <option value="all">All form types</option>
            {FORM_KIND_OPTIONS.map((option) => (
              <option key={option.kind} value={option.kind}>{option.label}</option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | OperationalForm["status"])}>
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="submitted">Submitted</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
          </Select>
        </div>
      </Panel>

      <div className="grid gap-4">
        <Panel title="Form register">
          {visibleForms.length === 0 ? (
            <p className="text-sm text-muted">No forms match this view.</p>
          ) : (
            <div className="grid gap-2">
              {visibleForms.map((form) => (
                <button
                  key={form.id}
                  type="button"
                  onClick={() => setSelectedId(form.id)}
                  className={[
                    "w-full rounded-xl border p-3 text-left transition",
                    selectedId === form.id
                      ? "border-gold bg-gold/10"
                      : "border-line bg-background/40 hover:border-gold/40",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-black text-action">{form.number}</span>
                    <Pill tone={statusTone(form.status)}>{form.status}</Pill>
                  </div>
                  <p className="mt-1 font-semibold text-ink">{form.title}</p>
                  <p className="mt-1 text-xs text-muted">{kindLabel(form.kind)} · {form.requesterName || "No requester"}</p>
                </button>
              ))}
            </div>
          )}
        </Panel>

        {draft ? (
          <article className="document-sheet rounded-2xl border border-line bg-card p-4 shadow-sm sm:p-6">
            <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-action">{kindLabel(draft.kind)}</p>
                <h2 className="mt-1 font-display text-xl font-black text-ink">{draft.title}</h2>
                <p className="mt-1 font-mono text-xs text-muted">{draft.number}</p>
              </div>
              <Pill tone={statusTone(draft.status)}>{draft.status}</Pill>
            </header>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Document title">
                <TextInput value={draft.title} disabled={!editable} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
              </Field>
              <Field label="Priority">
                <Select value={draft.priority} disabled={!editable} onChange={(event) => setDraft({ ...draft, priority: event.target.value as OperationalForm["priority"] })}>
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </Select>
              </Field>
              <Field label="Requester">
                <TextInput value={draft.requesterName} disabled={!editable} onChange={(event) => setDraft({ ...draft, requesterName: event.target.value })} />
              </Field>
              <Field label="Department">
                <TextInput value={draft.department} disabled={!editable} onChange={(event) => setDraft({ ...draft, department: event.target.value })} />
              </Field>
              <Field label="Requested for">
                <TextInput value={draft.requestedFor} disabled={!editable} onChange={(event) => setDraft({ ...draft, requestedFor: event.target.value })} />
              </Field>
              <Field label="Needed / due date">
                <TextInput type="date" value={draft.dueDate} disabled={!editable} onChange={(event) => setDraft({ ...draft, dueDate: event.target.value })} />
              </Field>
              {["purchase_requisition", "purchase_order", "goods_received"].includes(draft.kind) && (
                <Field label="Supplier">
                  <Select value={draft.supplierId ?? ""} disabled={!editable} onChange={(event) => setDraft({ ...draft, supplierId: event.target.value || undefined })}>
                    <option value="">No supplier selected</option>
                    {suppliers.map((supplier) => (
                      <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
                    ))}
                  </Select>
                </Field>
              )}
              <Field label="Related job">
                <Select value={draft.jobId ?? ""} disabled={!editable} onChange={(event) => setDraft({ ...draft, jobId: event.target.value || undefined })}>
                  <option value="">No job selected</option>
                  {jobs.map((job) => (
                    <option key={job.id} value={job.id}>{job.number} — {job.title}</option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="mt-4 grid gap-3">
              <Field label="Purpose / scope">
                <TextArea value={draft.payload.purpose ?? draft.payload.scope ?? ""} disabled={!editable} onChange={(event) => updatePayload("scope", event.target.value)} />
              </Field>
              <Field label="Reason / justification">
                <TextArea value={draft.payload.reason ?? ""} disabled={!editable} onChange={(event) => updatePayload("reason", event.target.value)} />
              </Field>
              {draft.kind === "work_service_request" && (
                <Field label="Location">
                  <TextInput value={draft.payload.location ?? ""} disabled={!editable} onChange={(event) => updatePayload("location", event.target.value)} />
                </Field>
              )}
              {draft.kind === "goods_received" && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Received from">
                    <TextInput value={draft.payload.receivedFrom ?? ""} disabled={!editable} onChange={(event) => updatePayload("receivedFrom", event.target.value)} />
                  </Field>
                  <Field label="Inspection / received by">
                    <TextInput value={draft.payload.inspectorName ?? ""} disabled={!editable} onChange={(event) => updatePayload("inspectorName", event.target.value)} />
                  </Field>
                  <Field label="Condition">
                    <TextInput value={draft.payload.condition ?? ""} disabled={!editable} onChange={(event) => updatePayload("condition", event.target.value)} />
                  </Field>
                </div>
              )}
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-black text-ink">Items / requirements</h3>
                {editable && (
                  <Button variant="ghost" className="min-h-9 px-3 py-1 text-xs" onClick={() => setDraft({ ...draft, payload: { ...draft.payload, lines: [...draft.payload.lines, newLine()] } })}>
                    + Add line
                  </Button>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-background/40">
                      <th className="border border-line px-2 py-2 text-left">Description</th>
                      <th className="border border-line px-2 py-2 text-right">Qty</th>
                      <th className="border border-line px-2 py-2">Unit</th>
                      <th className="border border-line px-2 py-2 text-right">Amount</th>
                      {editable && <th className="border border-line px-2 py-2" />}
                    </tr>
                  </thead>
                  <tbody>
                    {draft.payload.lines.map((line, index) => (
                      <tr key={line.id}>
                        <td className="border border-line px-2 py-2">
                          {editable ? (
                            <TextInput value={line.description} onChange={(event) => {
                              const lines = [...draft.payload.lines];
                              lines[index] = { ...line, description: event.target.value };
                              setDraft({ ...draft, payload: { ...draft.payload, lines } });
                            }} />
                          ) : line.description}
                        </td>
                        <td className="border border-line px-2 py-2">
                          {editable ? (
                            <TextInput type="number" min="0" value={line.quantity} onChange={(event) => {
                              const lines = [...draft.payload.lines];
                              lines[index] = { ...line, quantity: Number(event.target.value) || 0 };
                              setDraft({ ...draft, payload: { ...draft.payload, lines } });
                            }} />
                          ) : line.quantity}
                        </td>
                        <td className="border border-line px-2 py-2">
                          {editable ? (
                            <TextInput value={line.unit} onChange={(event) => {
                              const lines = [...draft.payload.lines];
                              lines[index] = { ...line, unit: event.target.value };
                              setDraft({ ...draft, payload: { ...draft.payload, lines } });
                            }} />
                          ) : line.unit}
                        </td>
                        <td className="border border-line px-2 py-2 text-right tabular-nums">
                          {editable ? (
                            <TextInput type="number" min="0" step="0.01" value={(line.amountCents / 100).toFixed(2)} onChange={(event) => {
                              const lines = [...draft.payload.lines];
                              lines[index] = { ...line, amountCents: Math.round((Number(event.target.value) || 0) * 100) };
                              setDraft({ ...draft, payload: { ...draft.payload, lines } });
                            }} />
                          ) : <Money cents={line.amountCents} currencyCode={ws?.company.currencyCode} currencySymbol={ws?.company.currencySymbol} />}
                        </td>
                        {editable && (
                          <td className="border border-line px-2 py-2">
                            <Button variant="danger" className="min-h-9 px-2 py-1 text-xs" onClick={() => setDraft({ ...draft, payload: { ...draft.payload, lines: draft.payload.lines.filter((_, lineIndex) => lineIndex !== index) } })}>
                              Remove
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                    {draft.payload.lines.length === 0 && (
                      <tr>
                        <td colSpan={editable ? 5 : 4} className="border border-line px-3 py-6 text-center text-xs text-muted">No items or requirements added.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {draft.payload.lines.length > 0 && (
                <div className="mt-2 flex justify-end border-t border-line pt-2 text-sm">
                  <span className="mr-3 font-semibold text-muted">Total</span>
                  <Money
                    cents={draft.payload.lines.reduce((sum, line) => sum + line.amountCents, 0)}
                    currencyCode={ws?.company.currencyCode}
                    currencySymbol={ws?.company.currencySymbol}
                  />
                </div>
              )}
            </div>

            {editable && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                <Button onClick={() => void saveDraft()} disabled={saving}>Save draft</Button>
                <Button variant="gold" onClick={() => void transition("submit")}>Submit for approval</Button>
                {["draft", "rejected", "cancelled"].includes(draft.status) && (
                  <Button variant="danger" onClick={() => void removeDraft()}>Delete</Button>
                )}
              </div>
            )}

            {draft.status === "submitted" && canManage && (
              <div className="mt-5 grid gap-3 border-t border-line pt-4">
                <TextArea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Optional rejection or cancellation reason" />
                <div className="flex flex-wrap gap-2">
                  <Button variant="gold" onClick={() => void transition("approve")}>Approve</Button>
                  <Button variant="danger" onClick={() => void transition("reject")}>Reject</Button>
                  <Button variant="ghost" onClick={() => void transition("cancel")}>Cancel</Button>
                </div>
              </div>
            )}

            {draft.status === "rejected" && draft.rejectedReason && (
              <p className="mt-4 rounded-xl border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
                Rejected: {draft.rejectedReason}
              </p>
            )}
            {draft.status === "cancelled" && draft.cancelledReason && (
              <p className="mt-4 rounded-xl border border-line bg-background/40 p-3 text-sm text-muted">
                Cancelled: {draft.cancelledReason}
              </p>
            )}
            {draft.status === "approved" && (
              <p className="mt-4 rounded-xl border border-ok/30 bg-ok/10 p-3 text-sm text-ok">
                Approved by {draft.approvedByName || "the approver"}.
              </p>
            )}
          </article>
        ) : null}
      </div>
    </div>
  );
}
