import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  BellRing,
  Building,
  CheckCircle2,
  CreditCard,
  ClipboardList,
  FileText,
  KeyRound,
  PackageCheck,
  Search,
  ShieldCheck,
  Smartphone,
  Tag,
  Truck,
  Users,
  Wrench,
} from "lucide-react";
import { hasPermission } from "@/lib/touchline/permissions";
import type { Workspace } from "@/lib/touchline/types";
import { PageTitle } from "./shell";
import { Button, Empty, Panel } from "./ui";

const GUIDE_CATEGORIES = [
  { key: "all", label: "All guidance" },
  { key: "access", label: "People & access" },
  { key: "sales", label: "Sales & clients" },
  { key: "pricing", label: "Quotations & pricing" },
  { key: "operations", label: "Production" },
  { key: "delivery", label: "Delivery" },
  { key: "finance", label: "Finance" },
  { key: "controls", label: "Controls & reporting" },
] as const;

type GuideCategory = (typeof GUIDE_CATEGORIES)[number]["key"];
type GuideSection = {
  category: Exclude<GuideCategory, "all">;
  title: string;
  icon: ReactNode;
  topics: { title: string; detail: string }[];
};

const GUIDE_SECTIONS: GuideSection[] = [
  {
    category: "access",
    title: "Access and company workspace",
    icon: <Building className="size-5 text-action" aria-hidden />,
    topics: [
      {
        title: "Invite-only sign-in.",
        detail:
          "A Boss adds a staff work email under Settings → Team & Access and assigns a preset or custom role before the person signs in. Use that exact invited email. If access is denied, ask the Boss to verify the address and role.",
      },
      {
        title: "Check the active company.",
        detail:
          "Staff who belong to more than one company can switch workspaces. Confirm the company shown in the app before creating or updating any record; business records are company-scoped.",
      },
      {
        title: "Use the company setup checklist.",
        detail:
          "A company manager can review the First-company setup panel in Settings for identity, finance, numbering, and workflow fields, then use its links for team and rate-card setup. A completed check only means required fields are populated; it does not verify company details or provision a new company.",
      },
      {
        title: "Personalize the job workflow.",
        detail:
         "A user with Company Profile permission can set the two division display labels and rename or reorder the standard job stages in Settings → Company Profile. Save Company Settings to apply the labels throughout the workspace and on documents. Division identities, job-stage identities, and workflow rules remain fixed; adding or removing divisions or stages is not supported.",
      },
      {
        title: "Configure the workspace menu and dashboard.",
        detail:
          "A user with Workspace Management permission can use Settings → Workspace Builder to rename and arrange menu sections, move or hide existing modules, and choose and order supported dashboard cards. Hidden navigation items and cards do not delete records, change role access, or grant access to data.",
      },
      {
        title: "Protect your account.",
        detail:
          "Use only your own sign-in. Passkeys are available for supported devices. Sign out on shared devices and never share credentials or a staff session with a customer.",
      },
    ],
  },
  {
    category: "access",
    title: "Roles, permissions, and approvals",
    icon: <KeyRound className="size-5 text-action" aria-hidden />,
    topics: [
      {
        title: "Boss.",
        detail:
          "Broad company oversight, including company profile, team access, custom roles, base pricing, cost changes, and the Admin quotation approval limit.",
      },
      {
        title: "Admin.",
        detail:
          "Can work across operational and finance records and view internal costs. The preset Admin role cannot edit base pricing or costs, manage the team, or edit company settings. Admin approvals are subject to the limit set by the Boss; 0 means no limit.",
      },
      {
        title: "Sales and Operations.",
        detail:
          "Sales focuses on clients, requests, quotations, and commercial pricing. Operations focuses on jobs, job cards, deliveries, and permitted catalog work; operational access does not imply access to financials or costs.",
      },
      {
        title: "Finance and Viewer.",
        detail:
          "Finance works with financial records and reports without general operations access. Viewer is read-only for permitted operational areas and does not receive financial or commercial-price access.",
      },
      {
        title: "Custom roles.",
        detail:
          "The Boss can create named roles and choose their permission set. Custom roles receive only enabled permissions, but elevated permissions can expose sensitive controls; grant only what the job requires. Quotation approval remains limited to Boss and Admin accounts.",
      },
    ],
  },
  {
    category: "sales",
    title: "Requests, walk-ins, and client records",
    icon: <Users className="size-5 text-action" aria-hidden />,
    topics: [
      {
        title: "Website requests arrive in the staff queue.",
        detail:
          "When your company's external website is configured to submit requests, each submission appears in TouchDesk → Requests; it does not create a client or quotation, and this release does not send a staff notification. A designated team member should check the queue as part of the agreed daily handover. Do not direct customers to a staff sign-in or duplicate the website form in TouchDesk.",
      },
      {
        title: "Verify the client before making a quotation.",
        detail:
          "Review the contact, company, phone/email, product, division, quantity, deadline, and message. Contact the customer to confirm missing scope. Search Clients before creating a record; make sure the client name matches the request's company name (or contact name when no company was supplied), because conversion reuses a matching name and otherwise creates a client. Add or correct client contacts before conversion; an existing client's contacts are not automatically updated from the request.",
      },
      {
        title: "Import client records carefully.",
        detail:
          "Use Clients → Import CSV and the provided template for up to 500 new records. Review invalid rows and matches by client name or KRA PIN before confirming. The import creates new clients only; it never updates an existing client. It supports one primary contact but does not migrate sites, linked work, financial history, credit limits, withholding-tax settings, or logos. If a batch stops after a save error, check the Clients register before retrying because earlier rows may already have been created.",
      },
      {
        title: "Convert the request and complete the draft.",
        detail:
          "After confirming the customer and scope, use Make quotation. TouchDesk links the request to a new draft and marks it quoted; the initial line has a zero selling rate. Complete the client, specifications, dimensions, quantities, units, tax, validity, delivery scope, and terms, then follow the internal approval process before sending. If the record is already linked to a quotation, open that quotation rather than converting it again.",
      },
      {
        title: "Record staff-collected leads separately.",
        detail:
          "For a walk-in or street enquiry, use Record a Street / Walk-in Lead in Requests. Record the contact, requirement, division, quantity, and useful follow-up notes. Do not represent a staff-entered lead as a website submission.",
      },
      {
        title: "Follow up and keep the request status accurate.",
        detail:
          "Use Mark contacted after reaching the customer. Conversion updates the request to quoted and retains its quotation link. Close a request when no quotation will proceed; preserve the reason in the appropriate client or business record when needed.",
      },
    ],
  },
  {
    category: "pricing",
    title: "Quotations and customer approval",
    icon: <FileText className="size-5 text-action" aria-hidden />,
    topics: [
      {
        title: "Prepare a complete quotation.",
        detail:
          "Confirm the client, division, specifications, dimensions, quantities, units, options, tax mode, validity date, delivery scope, and agreed payment terms before sending. Use the correct revision and avoid relying on default terms without checking them.",
      },
      {
        title: "Edit drafts and consolidate revisions safely.",
        detail:
          "Edit an unissued draft in place. If the latest quotation revision is still a draft and no version was issued, shared, or linked to jobs, invoices, deliveries, requests, files, or allocations, use Promote as Original to keep its base number and remove earlier versions. Once a quotation has external or operational history, preserve the revision trail and create a new revision for changes.",
      },
      {
        title: "Use the approval chain.",
        detail:
          "Only Boss and Admin roles can approve or reject quotations. The Boss configures the Admin approval limit in Company Profile; Admins must refer higher-value quotations to the Boss. Custom-role permissions do not bypass this approval rule.",
      },
      {
        title: "Share and record acceptance.",
        detail:
          "Share the quotation’s document link with the intended customer contact. The customer must enter their name and draw a signature to accept; they can also add an optional stamp, LPO, or note. Acceptance is recorded against the quotation; an accepted quotation cannot be reclassified—create a revision for changed terms. A submitted name, signature, or stamp is an operational record, not independent identity verification.",
      },
      {
        title: "Migrate open quotations for review.",
        detail:
          "Authorized pricing editors can use Quotations → Import open quotations for up to 100 source quotations and 500 lines. Each client name must match exactly one existing company client; source references are checked for duplicates. Imports create new drafts only; source status is internal context, never approval or acceptance, and no jobs are opened. Compare source and draft totals, then verify tax, dimensions, terms, and validity before sending or starting work. Open jobs and linked documents are not imported.",
      },
      {
        title: "Migrate open jobs without releasing production.",
        detail:
          "Authorized operations and pricing editors can use Jobs → Import open jobs for up to 100 records. Each job must match one existing client and an existing source quotation; each quotation can be used once and must have no linked work or allocations. Included quote quantities are reserved for the job. Every imported job is On Hold; source stage and assignee are notes only, and the importing user is assigned. Review the source and readiness requirements before moving the job out of On Hold. Job cards, deliveries, invoices, payments, files, artwork approvals, and readiness decisions are not imported.",
      },
    ],
  },
  {
    category: "pricing",
    title: "Catalog, rate cards, and internal costs",
    icon: <Tag className="size-5 text-action" aria-hidden />,
    topics: [
      {
        title: "Maintain the source of pricing.",
        detail:
          "Use the catalog and approved master or client rate cards for repeatable work. Check item specifications, units, minimum quantities, validity, and volume tiers before quoting; negotiated client rates should be attached to the right client.",
      },
      {
        title: "Import approved catalog items.",
        detail:
          "Authorized pricing editors can use Catalog → Import CSV for up to 500 new items per batch. Review division/name duplicates and invalid rows before confirming. The import creates items only and never updates existing items. Optional default costs and BOM components (JSON in the BOM column) require cost-edit permission; price breaks, photos, and linked work are not imported. Rows save individually, so check the Catalog before retrying a batch that reports a save failure.",
      },
      {
        title: "Import carefully.",
        detail:
          "Review the import preview, matching existing items, and duplicate-row warnings before saving. Merge updates items with matching category and name; duplicate rows in the file must be corrected. Replace deletes all items and saved internal costs in the target card and requires cost-edit permission and confirmation.",
      },
      {
        title: "Keep private figures private.",
        detail:
          "Floor costs, BOM details, cost notes, and margin data are role-protected. Do not copy internal figures into customer messages or screenshots. Check the customer-facing document or share link before sending.",
      },
    ],
  },
  {
    category: "operations",
    title: "Jobs, readiness, artwork, and quality",
    icon: <Wrench className="size-5 text-action" aria-hidden />,
    topics: [
      {
        title: "Open and update jobs.",
        detail:
          "Start from an approved quotation where available, or use an authorized direct-job flow. Keep the assigned owner, deadline, priority, site details, and stage current. Stages describe progress; use the actual state of work rather than advancing to make a board look complete.",
      },
      {
        title: "Use job readiness checks.",
        detail:
          "Record the items needed to start or dispatch work—such as an LPO, deposit, artwork approval, site access, or materials. Mark each item required or not required, and track required items as pending, missing, or received. Readiness is informational and does not advance or block a job stage.",
      },
      {
        title: "Track artwork revisions.",
        detail:
          "Attach the correct file or reference for each revision and record the internal decision and notes. Make clear which revision is current; a client’s job-card sign-off is not the same as an internal artwork decision.",
      },
      {
        title: "Record quality evidence.",
        detail:
          "Create job-specific quality checkpoints and record pending, pass, fail, or a customer-approved exception with explanatory notes. Attach relevant photos to the job rather than leaving defects or rework only in chat.",
      },
    ],
  },
  {
    category: "operations",
    title: "Reusable forms and requisitions",
    icon: <ClipboardList className="size-5 text-action" aria-hidden />,
    topics: [
      {
        title: "Use the right form.",
        detail:
          "Open Forms & Requisitions and choose New Form. Select the document that matches the action: a purchase requisition requests authorization before buying; a purchase order authorizes a supplier purchase; goods received records and checks delivery; material requisition allocates materials; variation/change order records an approved scope change; and work/service request asks for work. A technical/no-price quotation is not a requisition.",
      },
      {
        title: "Edit, preview, then print.",
        detail:
          "Open a form in its dedicated editor. The sticky action bar keeps Save, Submit, and Live preview available while you work. Preview shows the active company's header, form number, status, details, item lines, total, and authorization lines; it updates as you edit. Print from the preview after checking the company and form details. Returning to the register prompts before discarding unsaved changes.",
      },
      {
        title: "Follow the shared approval lifecycle.",
        detail:
          "A form starts as Draft, may be Submitted for approval, then becomes Approved or Rejected, or may be Cancelled. Approved, submitted, and cancelled forms retain traceability and cannot be silently rewritten. Rejected forms may be corrected and resubmitted.",
      },
      {
        title: "Respect role permissions.",
        detail:
          "View and edit access comes from the Forms and Requisition permissions in the user's role. Staff need both View Forms and Manage Forms to save, submit, or process responses; approval actions should be limited to authorized managers. Viewers may inspect permitted forms but cannot change them.",
      },
      {
        title: "Build and use custom forms.",
        detail:
          "A user with Workspace Management permission can create company-specific templates in Custom Forms using supported text, number, date, checkbox, and choice fields. Staff with Manage Forms can save drafts, submit responses, and process approvals. Archived templates remain recoverable, and each response keeps the template version used when it was created.",
      },
      {
        title: "Attach work to the correct record.",
        detail:
          "Where available, link a form to a supplier, job, quotation, or invoice. Keep quantities, purpose, due date, department, requester, reason, and prepared/approved names accurate. Print the form only after confirming the selected fields and status.",
      },
    ],
  },
  {
    category: "operations",
    title: "Job cards, suppliers, purchases, and expenses",
    icon: <PackageCheck className="size-5 text-action" aria-hidden />,
    topics: [
      {
        title: "Issue the right job card.",
        detail:
          "Use a job-linked card for production work or an authorized standalone card for work that is not linked to a job. Technical/no-price views are intended for delivery to the workshop; confirm the version before sharing it externally.",
      },
      {
        title: "Link costs to the work.",
        detail:
          "Record supplier purchases and expenses against the correct supplier and job where applicable. Use accurate dates, descriptions, amounts, and supporting details; unlinked purchases may not be reflected in a job’s actual cost.",
      },
      {
        title: "Respect cost permissions.",
        detail:
          "Cost entry and editing are permission-controlled. The preset Admin can view costs but cannot edit them; custom-role access depends on its granted permissions. Record actual costs, not estimates, as incurred.",
      },
    ],
  },
  {
    category: "delivery",
    title: "Dispatch, installation, and handover",
    icon: <Truck className="size-5 text-action" aria-hidden />,
    topics: [
      {
        title: "Prepare the delivery record.",
        detail:
          "Create a delivery note from the related job or quotation where possible. Confirm the customer, site, items, ordered and delivered quantities, recipient, and dispatch details. Partial deliveries should reflect only what is being handed over.",
      },
      {
        title: "Update dispatch progress.",
        detail:
          "Record driver and vehicle details when used, then update the delivery or installation status as events occur. Keep return visits and incomplete work visible instead of marking the handover complete prematurely.",
      },
      {
        title: "Capture customer acknowledgment.",
        detail:
          "The recipient can provide a name, signature, title, optional stamp, and goods-condition note on the public delivery link. A stamp image is not independent identity verification. Signed delivery notes are locked; correct mistakes through the approved follow-up process.",
      },
      {
        title: "Remove an unused draft.",
        detail:
          "Delete Draft is available for unsigned, undispatched delivery notes and job cards without attachments or share links. Deleting a draft delivery releases its reserved quotation quantities. Issued, shared, dispatched, or signed records remain protected.",
      },
    ],
  },
  {
    category: "finance",
    title: "Invoices, payments, and receipts",
    icon: <CreditCard className="size-5 text-action" aria-hidden />,
    topics: [
      {
        title: "Invoice from agreed terms.",
        detail:
          "Check the accepted scope, client tax details, invoice date, due date, tax treatment, and payment terms before issuing. Use the correct invoice type for the agreed milestone or balance; do not assume a default deposit or tax setting applies to every client.",
      },
      {
        title: "Edit or remove a draft.",
        detail:
          "Draft invoices remain editable. Delete Draft is allowed only before issue and when there are no payments, receipts, credit notes, attachments, or share links. Issued invoices are corrected with credit notes, never erased.",
      },
      {
        title: "Verify funds before recording settlement.",
        detail:
          "Record the payment method, amount, date, and reference against the correct invoice. The M-Pesa reference check is a mock format check only—it does not contact Safaricom or confirm that funds were received. Verify against the official transaction or bank record.",
      },
      {
        title: "Use current company payment details.",
        detail:
          "Payment instructions are maintained in Company Profile and on approved company documents. Do not rely on account numbers copied into messages or this guide; confirm any change through an authorized company source.",
      },
      {
        title: "Understand the eTIMS limitation.",
        detail:
          "This release has no live KRA eTIMS provider connected. Mock mode creates test control values, Off disables submission, and Live mode cannot issue until a provider is integrated. Never describe a mock code or QR as a KRA-confirmed tax invoice; confirm the approved process with the company accountant.",
      },
    ],
  },
  {
    category: "finance",
    title: "Statements, aging, and financial reports",
    icon: <Activity className="size-5 text-action" aria-hidden />,
    topics: [
      {
        title: "Reconcile client balances.",
        detail:
          "Use client statements and the receivables aging view to review invoices, receipts, credits, and outstanding balances. Check source transactions before contacting a client or promising that an account is settled.",
      },
      {
        title: "Read dashboard alerts as prompts.",
        detail:
          "Overdue invoices, job deadlines, quotation expiry, delivery follow-up, and compliance dates can create attention items. Open the source record and resolve the underlying issue; dismissing an alert does not change the business record.",
      },
      {
        title: "Export with care.",
        detail:
          "Company data export is a Boss-controlled action and may contain confidential customer, staff-access, financial, and attachment data. Store exports only in approved secure locations and do not send them through public channels.",
      },
    ],
  },
  {
    category: "controls",
    title: "Document sign-off and print options",
    icon: <FileText className="size-5 text-action" aria-hidden />,
    topics: [
      {
        title: "Enter internal sign-off names in the document editor.",
        detail:
          "For quotations, invoices, delivery notes, and job cards, use the Document sign-off section to enter Prepared by and Approved by. Enter the actual person's name only when it matches your company's process; these fields are document labels and do not approve the record or verify the person's identity.",
      },
      {
        title: "Choose whether sign-off names print.",
        detail:
          "Use the document's Print options to show or hide Prepared by and Approved by on the output. This controls document presentation only. It does not change the saved approval status or replace the quotation approval chain.",
      },
      {
        title: "Hide unit prices or line totals when appropriate.",
        detail:
          "On supported quotations, invoices, and job cards, use Print options to hide the unit-price/rate column, the line-total column, or both. The saved visibility choice is used in the supported document and shared views and print/export outputs, including quotation Word export. It changes what the document presents; it does not remove the commercial prices from the underlying record or change authorized staff access. Hiding line totals also hides the totals summary; hiding both price columns also removes price/VAT-mode labels and amount-in-words summaries. Review the rendered document before sharing it.",
      },
      {
        title: "Keep customer sign-off separate.",
        detail:
          "Customer acceptance for quotations and eligible rate agreements is captured through the public document flow. Delivery acknowledgment is captured on the delivery flow. Do not use the internal Prepared by or Approved by fields as a customer signature, stamp, or delivery acknowledgment.",
      },
    ],
  },
  {
    category: "controls",
    title: "Public document links and customer privacy",
    icon: <ShieldCheck className="size-5 text-action" aria-hidden />,
    topics: [
      {
        title: "A link opens one document, not the workspace.",
        detail:
          "Customers do not need a staff account to view a shared quotation, invoice, delivery note, receipt, statement, job card, or rate card. The link is a bearer credential: send it only to the intended recipient and do not post it publicly.",
      },
      {
        title: "Links expire and are replaced.",
        detail:
          "New public links expire after 90 days. Creating a replacement link for a document revokes its previous active link, so resend the latest link if an older one stops working.",
      },
      {
        title: "Review before sending.",
        detail:
          "Public document views remove internal cost and staff-only details where applicable, but the document may still contain client, project, pricing, or balance information. Verify the recipient and contents before sharing.",
      },
      {
        title: "Acceptance is recorded, not independently authenticated.",
        detail:
          "A name, note, LPO, drawn signature, or stamp submitted through a public link is an operational record. Follow company policy to verify the person’s authority for high-value commitments or disputed handovers.",
      },
    ],
  },
  {
    category: "controls",
    title: "Compliance, audit, and mobile continuity",
    icon: <BellRing className="size-5 text-action" aria-hidden />,
    topics: [
      {
        title: "Keep compliance records current.",
        detail:
          "Record document owners, validity dates, and expiry details in Compliance. Review upcoming expiry alerts early enough to renew or replace the document.",
      },
      {
        title: "Use the activity log for traceability.",
        detail:
          "Where your role permits, review the activity log to understand who recorded or changed a business item. An audit entry supports investigation; it is not a substitute for approving a transaction.",
      },
      {
        title: "Offline support is limited.",
        detail:
          "Only delivery-signature and expense actions are queued for retry when connectivity returns. Other edits require a connection. After reconnecting, wait for the pending-action banner to clear and verify the saved record before retrying to avoid duplicates.",
      },
      {
        title: "Use the installable app as a convenience.",
        detail:
          "TouchDesk can be installed from a supported browser for easier mobile access, but installation does not make all workflows available offline. Keep the device secured and use a reliable connection for normal work.",
      },
    ],
  },
];

export function OperationsGuide({ workspace }: { workspace: Workspace | null }) {
  const [activeCategory, setActiveCategory] = useState<GuideCategory>("all");
  const [guideSearch, setGuideSearch] = useState("");
  const permissions = workspace?.effectivePermissions ?? workspace?.role;
  const canViewCommercialPricing = hasPermission(permissions, "viewCommercialPricing");
  const canWriteQuotes =
    hasPermission(permissions, "write") && canViewCommercialPricing;
  const canViewRequests = hasPermission(permissions, "viewRequests");
  const canViewOperations = hasPermission(permissions, "viewOperations");
  const query = guideSearch.trim().toLowerCase();
  const visibleSections = GUIDE_SECTIONS.filter((section) => {
    const categoryMatches = activeCategory === "all" || section.category === activeCategory;
    const searchText = `${section.title} ${section.category} ${section.topics
      .map((topic) => `${topic.title} ${topic.detail}`)
      .join(" ")}`.toLowerCase();
    return categoryMatches && (!query || searchText.includes(query));
  });
  const companyName =
    workspace?.company.tradingName || workspace?.company.legalName || "your selected company";
  const etimsMode = workspace?.company.etimsMode;

  return (
    <div className="grid gap-6">
      <PageTitle title="Operations Guide">
        {canViewRequests && (
          <Link to="/requests">
            <Button variant="ghost" className="font-semibold">
              <Users className="size-4 text-action" /> Requests
            </Button>
          </Link>
        )}
        {canViewOperations && (
          <Link to="/jobs">
            <Button variant="ghost" className="font-semibold">
              <Wrench className="size-4 text-action" /> Jobs
            </Button>
          </Link>
        )}
        {canWriteQuotes && (
          <Link to="/quotes/new">
            <Button variant="gold" className="font-bold shadow-xs">
              <FileText className="size-4" /> New quotation
            </Button>
          </Link>
        )}
      </PageTitle>

      <section className="rounded-3xl border border-line bg-gradient-to-r from-card via-card to-paper p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-action">
              TouchDesk operating standard
            </p>
            <h2 className="mt-1 font-display text-xl font-black text-ink">
              One accountable record from enquiry to payment
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
              Use this guide alongside your company procedures. Confirm the active company, the
              customer, the current document revision, and your permission before making changes.
              TouchDesk records work; it does not replace financial, tax, safety, or management
              approval.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 self-start rounded-full border border-line bg-background/70 px-3 py-1.5 text-xs font-semibold text-ink">
            <Building className="size-3.5 text-action" aria-hidden />
            {companyName}
          </span>
        </div>

        <ol className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ["1", "Capture", "Request or lead"],
            ["2", "Quote", "Scope and price"],
            ["3", "Approve", "Internal then client"],
            ["4", "Deliver work", "Plan, produce, check"],
            ["5", "Handover", "Record what was received"],
            ["6", "Reconcile", "Invoice and verify funds"],
          ].map(([number, title, description]) => (
            <li
              key={number}
              className="rounded-2xl border border-line bg-background/70 p-3 text-center"
            >
              <span className="text-[10px] font-black uppercase tracking-wider text-action">
                Step {number}
              </span>
              <strong className="mt-1 block text-sm text-ink">{title}</strong>
              <span className="mt-0.5 block text-[11px] leading-snug text-muted">
                {description}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <Panel
        title="Important system boundaries"
        action={<ShieldCheck className="size-5 text-action" />}
      >
        <ul className="grid gap-2 text-sm leading-relaxed text-muted">
          <li>
            <strong className="text-ink">eTIMS:</strong> Live KRA submission is not connected in
            this release. The active company is configured for{" "}
            <strong className="text-ink">{etimsMode ?? "loading"}</strong> mode. Mock control values
            are test data, not proof of KRA submission.
          </li>
          <li>
            <strong className="text-ink">Offline:</strong> Only delivery-signature and expense
            actions are queued. Most work requires an internet connection; verify pending actions
            have synced before relying on them.
          </li>
          <li>
            <strong className="text-ink">Payments:</strong> The M-Pesa reference check does not
            verify funds. Confirm settlement against an authorized transaction or bank record.
          </li>
        </ul>
      </Panel>

      <Panel title="Find guidance">
        <div className="grid gap-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              value={guideSearch}
              onChange={(event) => setGuideSearch(event.target.value)}
              placeholder="Search roles, quotes, jobs, payments, links…"
              aria-label="Search operations guide"
              className="w-full rounded-xl border border-line bg-paper/70 py-2.5 pl-10 pr-3 text-sm text-ink placeholder:text-muted/70 transition-colors focus:border-gold focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-2" aria-label="Guide categories">
            {GUIDE_CATEGORIES.map((category) => (
              <button
                key={category.key}
                type="button"
                aria-pressed={activeCategory === category.key}
                onClick={() => setActiveCategory(category.key)}
                className={[
                  "rounded-xl px-3 py-2 text-xs font-bold transition-colors",
                  activeCategory === category.key
                    ? "bg-action text-on-action shadow-xs"
                    : "border border-line bg-paper/60 text-muted hover:border-action/40 hover:text-ink",
                ].join(" ")}
              >
                {category.label}
              </button>
            ))}
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        {visibleSections.map((section) => (
          <Panel key={section.title} title={section.title} action={section.icon}>
            <ul className="grid gap-3 text-sm leading-relaxed text-muted">
              {section.topics.map((topic) => (
                <li key={topic.title}>
                  <strong className="text-ink">{topic.title}</strong> <span>{topic.detail}</span>
                </li>
              ))}
            </ul>
          </Panel>
        ))}
        {visibleSections.length === 0 && (
          <div className="lg:col-span-2">
            <Empty text="No guidance matches that search. Try another term or choose All guidance." />
          </div>
        )}
      </div>

      <Panel title="End-of-shift handover" action={<CheckCircle2 className="size-5 text-action" />}>
        <ul className="grid gap-2 text-sm leading-relaxed text-muted sm:grid-cols-2">
          <li>Requests have an owner and an accurate follow-up status.</li>
          <li>Quotations use the correct customer, revision, terms, and approval.</li>
          <li>Job stages, readiness checks, artwork decisions, and quality notes are current.</li>
          <li>Delivery quantities and customer acknowledgments match what was handed over.</li>
          <li>Payments are recorded only after verification; receipts match the right invoice.</li>
          <li>Offline actions have synced and urgent alerts have been checked at the source.</li>
        </ul>
        <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <BellRing className="size-3.5 text-action" aria-hidden />
            Alerts are reminders, not approvals.
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Smartphone className="size-3.5 text-action" aria-hidden />
            Mobile installation does not enable full offline operation.
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ArrowRight className="size-3.5 text-action" aria-hidden />
            Escalate exceptions to an authorized manager.
          </span>
        </div>
      </Panel>

      <Panel title="Support, feedback, and exceptions" action={<BellRing className="size-5 text-action" />}>
        <ul className="grid gap-2 text-sm leading-relaxed text-muted sm:grid-cols-2">
          <li>
            <strong className="text-ink">Operations owner:</strong> escalate missing records,
            customer corrections, delivery exceptions, or quoted work to the designated
            Boss or delegated Admin.
          </li>
          <li>
            <strong className="text-ink">Technical owner:</strong> send sign-in, database,
            deployment, or recovery problems to the authorized IT/release operator.
          </li>
          <li>
            <strong className="text-ink">Feedback channel:</strong> use the company-approved
            internal support channel. State the staff role, page, record type, browser,
            device, and time observed.
          </li>
          <li>
            <strong className="text-ink">Never send:</strong> passwords, recovery codes,
            database URLs, private keys, or backup credentials in support messages.
          </li>
        </ul>
      </Panel>
    </div>
  );
}
