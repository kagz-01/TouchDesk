lets finish phase 1 then

# TouchDesk: Touchline Implementation TODO

**Audience:** Touchline Branding Limited — internal product and operations
backlog
**Purpose:** Make TouchDesk serve Touchline's day-to-day branding and signage
work first, then turn the proven setup into a reusable product for other
companies.
**Current status:** Phase 0 source review, standalone-flow draft, HCI/market
journey, and product-pattern research are complete. The same logical
end-to-end baseline for branding and signage was selected, the existing job
stages were accepted provisionally, and the user reports that admin and boss
mainly manage the work. The user confirms that only quotation requests come
from Touchline's external website. Admin or boss may update stages; the boss
makes final readiness decisions and verifies and records payments. Deposit,
LPO, and artwork-approval requirements are decided case by case by the boss.
The user selected
preserving history for unsatisfactory work: mark issued/accepted work rejected
or cancelled, and hard-delete only unissued, unlinked drafts or confirmed test
duplicates. No approved rate card has been created; seeded sample prices are
not verified Touchline prices. The user considers the current document
previews a suitable visual baseline, with approved content and terms still to
be confirmed later. For the selected new-branch project involving
comprehensive 2D and 3D branding/signage, the user confirmed a provisional path
of quotation, boss approval, artwork/proof approval, production, quality check,
delivery/installation, and invoice/payment. The minimum hand-off is client and
contact, scope/quantity/specifications, and deadline, with site/measurement,
reference artwork, and LPO/budget details included when relevant or available.
Receiver sign-off, photos, installation checklist, and admin/boss confirmation
are the agreed completion evidence when applicable. Full walkthrough details,
stage gates, and role-by-role ownership remain to be captured.

Isolated local testing verified draft quote persistence, standalone delivery
creation, and that creating a delivery from a draft quote does not approve it.
Testing also exposed and fixed quote-save SQL and navigation defects. A new
in-memory test account has two clearly marked synthetic clients and a saved
signage draft quote; its form values and generated preview were checked. This
does not replace real-job examples or staff usability acceptance. Quote-derived
deliveries now retain a traceable source-quote link. Exact stage and
exception rules, baseline measures, approved documents, and staff usability
validation remain outstanding. Phase 0 is not complete. Check an item off only
after the stated acceptance condition is met.

Phase 1 has started. Supabase PostgreSQL via the transaction pooler is now the
documented production backend, and Vercel no longer falls back to temporary
PGLite storage when the database is missing or unreachable. The user selected
daily encrypted off-site dumps on the Free plan with 30-day retention and
selected Google Drive on 2026-12-09. The user now reports that the dedicated
Drive account is secured and its folder access reviewed; this has not been
independently verified. The age key pair and GitHub environment secrets are
still outstanding, so the prepared backup workflow has not been configured or
run. The workflow is published but disabled; the `touchline-backup` environment
is restricted to `main`; its non-secret Drive alias is configured, but the
database URL and rclone config secrets, and the age recipient variable, are
not. Current GitHub settings allow direct pushes to `main` without required
pull requests, reviews, or status checks. Administrator enforcement remains
enabled; force pushes and branch deletion remain disabled. The repository is
public, so keep account and reviewer details in private operations records.
The Boss, Admin, and IT support roles share responsibility; named operators
still need to be assigned. On 2026-12-07,
after a dependency check and explicit approval, production cleanup removed
the three QA-labelled draft quotations,
both QA clients and their contacts, the synthetic client rate card and its
single item, and revoked the clients' active statement link. The revoked link
record and seven audit entries were retained; the separate customer-linked QA
draft was left untouched. Verification confirmed the audit log has RLS enabled.
Account-access verification, backup configuration, restore rehearsal, export
validation, and the remaining operational safeguards are still open.

**Productization status snapshot (22 December 2026):** The tenant-routing,
multi-company membership, active-company selection, existing-company
invitation/removal, and selected cross-company isolation work is implemented
on the current main line (PR #7). This is a technical foundation, not approval
to onboard another company's live data. Controlled new-company provisioning,
full tenant-path review, export/deletion, production backup and restore, and a
repeatable customer rollout remain open. The merged document-signoff work adds
prepared-by/approved-by fields to supported internal documents and customer
signature/optional stamp capture for quotations and eligible rate agreements;
these capabilities do not replace role authorization or an approval workflow.
The accompanying commercial documents are internal drafts. No price, pilot
commitment, legal terms, privacy promise, support hours, or service level has
been approved.

The reusable Forms & Requisitions foundation is now available for purchase
requisitions, purchase orders, goods received/inspection, material
requisitions, variation/change orders, and work/service requests. It uses one
draft/submitted/approved/rejected/cancelled lifecycle and role permissions.
The Workspace Builder also supports reusable company-authored forms with
supported field types, up to 12 named sections, field-to-section assignment,
preview, draft/publish lifecycle, and immutable version history. Stage-specific
approval thresholds, required evidence, notifications, signatures, and
advanced approval configuration remain product work.
The current worktree adds per-company rename/reorder settings for the fixed job
stages, an existing-company setup checklist, safer rate-card import previews,
and a create-only client CSV import with duplicate review. New-company
provisioning, arbitrary stages, complete client/catalog/open-work migration,
and a validated external rollout remain incomplete.

---

## The plan in one sentence

**Make TouchDesk dependable for Touchline's real work, prove the complete
customer-to-payment flow, separate reusable product features from
Touchline-specific configuration, then offer safe company onboarding and
consider app-store distribution.**

Touchline is the first reference customer and operating environment. The goal
is not to create a permanent Touchline-only software fork. Company-specific
details should become settings, templates, permissions, and workflow
configuration wherever that is practical. A change that only benefits
Touchline should be identified honestly as a Touchline setting or separately
scoped implementation—not advertised as standard for every future customer.

## Scope and guardrails

- This is the **Touchline operating backlog**, not the general company pitch.
  The broad commercial proposition remains in
  [TOUCHDESK_COMMERCIALIZATION_ANALYSIS.md](./TOUCHDESK_COMMERCIALIZATION_ANALYSIS.md).
- TouchDesk already has separate branding and signage divisions, quoting and
  pricing, jobs, artwork approval fields, job cards, suppliers and purchases,
  expenses, delivery notes, invoices, payments, receipts, and reports. The
  work below improves and validates those connected flows; it is not a plan to
  rebuild every existing screen.
- The website/request intake belongs to Touchline's external site. Keep that
  intake there. Agree only how an already-qualified request or customer is
  handed into TouchDesk; do not duplicate the external site's request form.
- Do not force every customer interaction through one sequence. A quote,
  rate card, direct job, or delivery note can be useful on its own. Link records
  when the work naturally connects, and apply production checks to a job that
  is actually entering production—not to unrelated or standalone documents.
- Do not describe a mock, planned, or manually recorded action as an automated
  integration. In particular, live eTIMS submission and M-Pesa verification
  are not connected today.
- TouchDesk is currently a web app with installable-PWA behavior. It is not
  yet a published Android Play Store app or a native mobile app.
- Confirm actual Touchline roles, approval limits, production stages, taxes,
  and document rules with the people who do the work before configuring or
  changing them.

## The Touchline workflow to validate

Use this as a connected set of possible paths, not a mandatory linear
pipeline. Confirm the exact hand-offs, exceptions, and responsible people
during a walkthrough:

1. A qualified customer and requirement is handed over from the existing
   external channel.
2. Staff maintain the client, contact, delivery/site details, and applicable
   account terms.
3. Staff prepare, revise, price, and send a branding or signage quotation.
4. The customer approves the quotation and provides the required purchase
   order, deposit, or other agreed confirmation.
5. Touchline prepares the artwork/proof and records the customer's approval
   of the correct version before production.
6. The team plans work, materials, supplier purchases, costs, and any
   production or installation requirements.
7. Work moves through the agreed stages; a job card carries the approved
   specifications to the people completing it.
8. The team checks completed work, records any partial delivery, and captures
   customer sign-off or installation completion where applicable.
9. Staff issue the appropriate invoice, record confirmed payments, follow
   balances, and complete any required tax workflow.
10. Managers review workload, deadlines, job costs, margins, receivables, and
    unresolved issues.

Some interactions stop before or skip parts of that flow. For example, staff
may prepare a quotation during a walk-in or informal conversation without
creating a job; share a rate card on its own; create a direct job when there
is no formal quote; or prepare a delivery note for a product delivery without
forcing it through a production job. Preserve these legitimate standalone
paths. Connect records when useful, but do not require a job, invoice, or
website request record just to create an independent business document.

The app already represents parts of this path, including the job stages
**Approved → Artwork → Production / Sourcing → Ready → Delivery / Installation
→ Completed**, and has an artwork-approved flag. The backlog should make this
path reliable and auditable, not assume all of it is missing. Touchline must
confirm whether these stage names and rules reflect current practice.

### Decisions confirmed so far

These are product-owner directions from this planning conversation; validate
them with the relevant Touchline staff during the walkthrough:

- Work is dynamic: a customer may start by asking for a quote or rate card, or
  may buy a product and need a delivery note. Branding and signage work must
  not be forced into one mandatory sequence.
- Use the same logical customer-to-payment baseline for branding and signage
  for now; no separate process was provided. Treat it as provisional until
  actual examples are reviewed.
- The existing job-stage names are accepted as a provisional baseline; the
  boss still needs to confirm their sequence, entry/exit conditions, and
  pause, rejection, or cancellation behavior.
- The user reports that the boss currently handles all functional
  responsibilities. Confirm this with the boss; functional areas in the
  workflow do not imply separate staff roles.
- Only quotation requests come from the external Touchline website. Other
  client and work records are handled inside TouchDesk; do not rebuild the
  website's request form or assume an automated integration.
- The boss is the decision-maker for stage and job-readiness choices in actual
  work and may remove work that does not meet requirements. Define how rejected
  work is kept out of active queues without losing useful history or breaking
  linked records; do not silently hard-delete rejected work.
- Keep quotations, rate cards, direct jobs, and delivery notes usable as
  standalone records where that makes business sense. Do not enforce a
  universal quote → job → delivery → invoice chain.
- An approved/accepted quotation can open a job. Apply applicable purchase
  order, deposit, and artwork checks when that job is about to enter
  production; do not block unrelated standalone work.
- For a job's production readiness, show a checklist for the requirements
  that apply to that job. Staff need to be able to record each as received,
  still missing, or not required; do not make every item mandatory for every
  order.
- The boss must confirm when a purchase order, deposit, or artwork approval
  may be marked `Not required`; do not infer those exceptions.
- The user says these readiness decisions are made by the boss case by case at
  the ground level. Document the real decision rules before making them system
  gates.
- The user says the existing quotation document previews look acceptable as a
  visual starting point. This does not yet approve the printed company details,
  financial/tax terms, numbering, or customer-facing content.
- Staff across Touchline need quick create/convert actions that carry forward
  the relevant details and link records without requiring re-entry.
- Retain the current job-stage names as the starting point, but confirm
  sequence and stage meaning with staff before adding any transition gates.
- Where artwork approval applies, keep a record of the approved proof/version,
  approver, and approval date.
- Keep the combined Delivery / Installation job stage for now, while recording
  delivery and installation evidence separately when each applies.
- The shipped 50% deposit and lead-time terms were not approved as a fixed
  Touchline policy. The owner confirmed deposit, LPO, and artwork requirements
  are set by the boss case by case. New workspace terms now state that neutrally;
  a repeatable migration changes only the exact shipped default in existing
  companies and preserves customized terms.

## HCI and customer journeys

The interface should follow the work people need to do, not force every person
through the same lifecycle. Keep two journeys distinct: Touchline staff
handling customer orders, and a future company evaluating TouchDesk as
software.

### Current HCI baseline

- The desktop navigation groups the application into Sales & Commercial,
  Operations & Workshop, Finance & Accounts, and Company & Admin.
- The dashboard highlights a new quotation and the rate-card estimator.
- Staff can create direct jobs from Jobs. Delivery creation can start with
  standalone items or optionally prefill from a quote or job.
- Creating a delivery note from a quotation now leaves the quotation's
  approval status unchanged. The source quote remains the record of customer
  acceptance; delivery creation alone does not imply acceptance.
- A direct preview check on 2026-12-05 reached the TouchDesk sign-in page.
  Authenticated staff workflows were not verified in that session, so this
  does not satisfy the HCI acceptance walkthrough.
- In a separate local-only PGLite check with synthetic data, standalone
  delivery creation worked and a delivery created from a draft quote copied
- A live preview check found repeated seeded client names in the Clients and
  quotation selectors. Client seeding and manual client creation now guard
  exact case-insensitive duplicate names, and client listing hides duplicate
  names defensively. This prevents display and creation confusion but does not
  yet merge or clean historical duplicate records or provide a client
  bulk-import flow.
- A fresh authenticated local-only check reconfirmed that a standalone delivery
  can be created without a quote or job, and that saving a draft quote then
  creating a delivery copies its client, LPO, and line items without changing
  the quote from Draft. The app now stores the source quote for quote-derived
  flows and displays a link back to it. Job-derived deliveries inherit their
  job's quote, and the direct-delivery form validates that a selected source
  quote belongs to the chosen client. Existing delivery notes remain unchanged
  and may have no source quote. Browser verification of the new link is pending.
- The local account contains seeded sample rate-card references in the quote
  editor, while rate-card lists show no configured items. The user confirms no
  approved rate card has been created yet. Treat all seeded prices as demo data,
  not approved Touchline pricing; test any rate-card flow only with clearly
  marked synthetic values until an authoritative tariff is supplied.
- A new in-memory test account was used to create `QA ONLY` branding/signage
  client records and draft quotes `TSG-Q-2026-0003` and `TBR-Q-2026-0001`.
  Client, contact, town, address, quote line, and totals were verified; the
  signage quote preview rendered the synthetic values. Neither quote was sent
  or accepted and no production work was started. This is form/preview
  verification, not a real-job walkthrough. Clients can be added through the
  UI; no client bulk-import entry point was found during this check.
- The initial app boot now displays the accessible status “Preparing your
  TouchDesk workspace…” while the session and workspace resolve. Dev and
  built-preview desktop/mobile smoke checks on 2026-12-07 matched with no
  console/page errors or horizontal overflow. The smoke captures the loading
  state; authenticated workflow and HCI acceptance remain unverified.
- On small screens, the fixed navigation shows Home, Clients, Quotes, Jobs,
  and Invoices. Rate cards and deliveries are available through the menu but
  are less prominent for common standalone tasks.
- The current workflow therefore supports independent actions, but usability
  should be tested to ensure staff discover them quickly and do not assume a
  job record is always required.

### Proposed interaction model

1. **Start from the user's task.** Provide clearly named choices such as
   `New quotation`, `Open rate card/estimator`, `New direct job`, and
   `New delivery note`. Keep the choices available on mobile without hiding
   all standalone operations in a deep menu.
2. **Convert quickly, without losing the source.** Offer a clear action to
   convert or link a quote to a job, or prefill a delivery note from a quote
   or job. Carry over relevant customer, item, price, term, and reference
   details; show what will be copied; keep the source record traceable; and
   never silently mark a quotation accepted as a side effect.
3. **Make linking optional and helpful.** From a new delivery note, let staff
   optionally select a quote or job to prefill the customer and items. Allow
   them to continue with a client and delivery items alone. Apply the same
   principle to standalone quotations, rate cards, and direct jobs.
4. **Use a job workspace only when work needs coordination.** Once staff
   choose to open a job, show its quote, artwork proof, production stage,
   purchases/costs, delivery/installation evidence, invoices, and next
   actions together.
5. **Gate the relevant job transition, not every document.** Show an
   applicable production-readiness checklist with `Received`, `Missing`, and
   `Not required` states. Explain missing prerequisites when a job is about
   to enter production. Do not block a walk-in quote, rate-card view, direct
   job, or standalone delivery note because another record is absent.
6. **Keep labels and outcomes clear.** Distinguish quote approval from job
   creation, production readiness from job completion, delivery from
   installation, and payment recorded from payment independently verified.
7. **Show role-appropriate next actions.** Sales, artwork/production, finance,
   and delivery users should see the actions and information relevant to
   their responsibility without exposing restricted costs or financial data.
8. **Make recovery obvious.** Use inline validation, explicit save/draft
   states, understandable errors, and safe retries rather than losing entered
   information or relying on browser alerts for routine workflow feedback.

### Patterns from other platforms

The research supports flexible workflow design, not a claim that quotations,
jobs, or delivery software are new categories:

- [Jobber&#39;s quote-to-job flow](https://help.getjobber.com/en/articles/converting-a-quote-to-a-job/)
  carries quote line items, discounts, tax, and applicable deposit into a job.
  Its documentation also says a quote can create multiple jobs. TouchDesk can
  use the same low-re-entry principle while preserving the original quote and
  clearly recording what is copied.
- [ERPNext&#39;s selling workflows](https://docs.frappe.io/erpnext/selling) describe
  different paths for stocked goods, immediate sales, and services, with some
  documents optional depending on the selected process. Its
  [Sales Order documentation](https://docs.frappe.io/erpnext/sales-order)
  also describes partial deliveries and billing. The lesson for TouchDesk is
  to make links useful without making every step compulsory.
- [Microsoft Dynamics 365 Field Service](https://learn.microsoft.com/en-us/dynamics365/field-service/create-work-order)
  supports creating a work order manually for an ad-hoc job or from related
  records. This is a useful pattern for Touchline's direct jobs and walk-in
  work.
- [Zoho FSM field mapping](https://help.zoho.com/portal/en/kb/fsm/customize-field-services/articles/module-mapping)
  documents configurable field mapping when converting estimates to work
  orders. TouchDesk should prefill the relevant data and make the conversion
  fast, but keep the mapping safe and understandable.

**Product implication:** TouchDesk should combine direct creation,
optional/linked records, clear one-step conversion, and job-specific
readiness checks. These are established design patterns; TouchDesk's
differentiation must come from how clearly and reliably they fit the
customer's real work.

### Touchline customer journey

1. **Customer contact:** a website hand-off, referral, walk-in, phone call, or
   other conversation reaches the right Touchline staff member. Website
   request intake remains external to TouchDesk.
2. **Choose the smallest useful record:** create/update a client if needed;
   prepare a standalone quotation or share an appropriate rate card when the
   customer is only asking for price or information.
3. **Confirm the order:** if the customer accepts work, record the accepted
   quote or create a direct job for work that did not start as a quote.
4. **Prepare the work only where applicable:** collect the required LPO,
   deposit, approved artwork version, measurements, and site details before
   the job enters the relevant production step.
5. **Complete and hand over:** record production, quality checks, delivery,
   installation evidence, and customer sign-off as relevant to that job.
6. **Close the commercial record:** issue the relevant invoice, record
   confirmed payments, follow outstanding balances, and review job outcomes.

**Alternative paths remain valid:** a quote can end without a job; a rate card
can be shared without a quote; a delivery note can be created for a product
delivery without a production job; and a direct job can exist without a quote.
The interface may offer to link related records, but must not silently create
extra records or demand a full chain.

### Future TouchDesk customer journey

1. Identify a company whose work fits the quote/work/delivery/payment core.
2. Discover its current process, roles, systems, pain points, and
   integration requirements.
3. Demonstrate the closest existing workflow, including standalone cases.
4. Agree a limited pilot, measurable outcomes, data handling, fees, and
   support expectations.
5. Configure the company, import approved data, train its team, and run the
   pilot in an isolated workspace.
6. Review actual outcomes and support effort; agree subscription/rollout or
   record the gaps before any wider commitment.
7. Support adoption, collect feedback, and promote only reusable needs into
   the shared product.

This market journey is separate from the features TouchDesk provides to
Touchline's own customers. Do not turn the external Touchline website request
form into a required TouchDesk module.

### HCI acceptance walkthrough

- [ ] Ask a sales user to create a walk-in quotation without creating a job.
- [ ] Ask a user to open/share a rate card without creating a quote or job.
- [ ] Ask a delivery user to create a delivery note without selecting a quote
  or job, then repeat with optional prefill from a linked record.
- [ ] Ask a user to open a quote-backed job and identify exactly what is
  required before production.
- [ ] Convert a draft/sent quote to a delivery note and verify the source quote
  is not silently marked accepted; acceptance must be explicit.
- [ ] Verify a job's readiness checklist can mark items received, missing, or
  not required without blocking standalone records.
  - [X] Add an explicit “missing” progress state to required readiness items;
    keep real-job walkthrough open.
- [ ] Verify quick conversion carries forward the right details and leaves a
  traceable link to the source record.
- [ ] Ask a production user to find the approved artwork/specification and
  current next action.
- [ ] Ask a delivery/installation user to capture the appropriate completion
  evidence on a phone.
- [ ] Ask a finance user to distinguish a manually recorded payment from a
  verified provider payment.
- [ ] Observe each task on a phone and desktop; record completion, confusion,
  unnecessary steps, errors, and whether the user knew how to recover.

**HCI is accepted when:** staff can complete each standalone and linked task
without coaching, understand when a record is optional, and can identify the
next action and completion state for their role.

## Work sequence

### Phase 0 — Confirm the real Touchline workflow

**Initial code baseline (repository review; not yet confirmed as Touchline
policy):**

- Quotations already have draft, sent, viewed, approved/accepted, rejected,
  expired, and revised states. A job can be opened from an approved/accepted
  quote, but a direct-job path also exists.
- Jobs already have the stages Approved, Artwork, Production / Sourcing,
  Ready, Delivery / Installation, Completed, On Hold, and Cancelled. The
  update operation preserves the current stage when other fields are changed,
  rejects unsupported stage values, and does not enforce a required sequence
  or business gates between stages. The UI presents stages as choices rather
  than implying earlier stages were completed.
- A job stores an artwork-approved flag and approval date. Confirm whether
  Touchline also needs a linked proof file/revision and customer approver
  evidence before work can enter production.
- Job cards, component/BOM detail, suppliers, purchases, job expenses,
  delivery notes, partial delivery quantities, signatures, invoices, and
  payment records already exist in some form. Standalone rate cards and
  direct-delivery creation paths also exist.
- The shipped default terms previously asserted a fixed 50% deposit and lead
  time after deposit/artwork approval; the owner confirmed these requirements
  are set case by case. New defaults are neutral, but exact customer-facing
  terms and the live production update still require review.
- eTIMS submission and M-Pesa matching are mock-only; they must not be used as
  proof of live tax submission or payment verification.

- [X] Review the existing navigation and source-level standalone entry points
  for quotations, rate cards, direct jobs, and delivery notes.
- [X] Record the product-owner rule that standalone actions remain valid and
  production checks apply only to jobs entering production.
- [X] Use the same logical connected and standalone workflow as the provisional
  baseline for branding and signage, as directed by the user.
- [X] Confirm the current workflow rules as the user's baseline.
- [X] Select a new-branch project requiring comprehensive 2D and 3D branding
  and signage as the combined real-world walkthrough example.
- [X] Confirm the provisional connected path: quotation, boss approval,
  artwork/proof approval, production, quality check, delivery/installation,
  then invoice/payment.

- The user reiterated on 2026-12-09 that this is an ideal reference path only:
  actual steps vary by order, and the boss decides requirements on the ground.
  The specific mixed-job walkthrough remains open; do not enforce this as a
  fixed sequence.

- [X] Confirm minimum work hand-off information: client/contact,
  scope/quantity/specifications, and deadline; add site/measurement,
  reference-artwork, and LPO/budget information when relevant or available.
- [X] Confirm that completion evidence is selected by job need: receiver
  sign-off, delivery/installation photos, installation checklist, and
  admin/boss confirmation.
- [X] Confirm financial close-out: the boss verifies and records payments;
  treat the job as settled at zero balance unless the boss records an approved
  credit/write-off exception.
- [X] Confirm admin or boss may update stages, with the boss making final
  readiness decisions.
- [X] Confirm deposit, LPO, and artwork-approval requirements are decided case
  by case by the boss.
- [ ] Walk through that project from customer hand-off to final payment; its
  actual stage-by-stage execution, approval evidence, exceptions, and role
  hand-offs have not yet been captured.
- [X] Record current ownership as reported by the user: admin and boss mainly
  manage the work; the boss verifies and records payments.
- [X] Confirm the boss is the decision-maker for stage/readiness choices and
  may remove work that does not meet requirements; the detailed policy remains
  open.
- [ ] Confirm who owns each action if responsibilities are split across staff:
  sales, design/artwork, production, procurement, delivery/installation, and
  finance.
- [X] Confirm the high-level prerequisites separately for opening a job and
  starting production: an approved/accepted quote can open the job; apply the
  relevant purchase-order, deposit, and artwork checks before production.
- [X] Draft standalone paths separately: walk-in/informal quotation,
  standalone rate-card sharing, direct jobs, and product delivery without a
  production job. Validate these paths during the team walkthrough.
- [X] Use the existing job-stage names as the provisional baseline, as
  requested.
- [X] Keep stage updates non-linear: preserve the current stage on partial
  updates, reject unsupported stage values, and avoid inferring that earlier
  stages were completed.
- [ ] Confirm stage entry/exit conditions, who may change each stage, and
  what happens when work is paused, rejected, or cancelled with the boss.
- [X] Confirm that production checks apply only to jobs entering production;
  they must not prevent legitimate standalone quotations, rate cards, or
  delivery notes.
- [X] Add a duplicate-name guard to client creation and make seed setup
  return if the baseline client already exists. Confirmed by code review;
  browser usability and historical duplicate cleanup remain open.
- [X] Record that the boss decides deposit, LPO, and artwork requirements
  case by case; record each decision and any evidence before production.
- [X] Remove the unsupported fixed 50% deposit from newly seeded company terms
  and require an explicit percentage when creating a deposit invoice. A
  repeatable migration updates only the exact shipped default; it preserves
  company-customized terms. Production changes remain unapplied until an
  authorized release runs migrations.
  - [X] Newly created company workspaces use neutral payment/readiness wording.
  - [X] Existing workspaces migrate only when their terms start with the exact
    shipped 50% deposit and lead-time sentences; custom terms are preserved.
  - [X] Deposit invoices require the user to enter the boss-agreed percentage
    from 1 to 100; the server rejects missing, fractional, and out-of-range
    values.
  - [X] New invoice creation requires an agreed due date instead of silently
    preselecting a 30-day term.
  - [X] Regression tests verify percentage validation and that the migration
    is repeatable without changing custom terms.
  - [ ] Review the final customer-facing payment wording and apply the migration
    through an authorized production release.
- [X] Define how rejected or unsatisfactory work is excluded from active
  queues: preserve issued/accepted history as rejected or cancelled; hard-delete
  only unissued, unlinked drafts or confirmed test duplicates.
- [X] Enforce the agreed status and dependency rules in quotation/client
  deletion paths: quotations can be hard-deleted only while unissued, with no
  revision family or linked jobs, invoices, deliveries, job cards, requests,
  files, or share links; clients are blocked while linked business, finance,
  rate-card, file, or share-link records exist. Focused deletion-guard tests
  cover the allow and block cases.
- [ ] Confirm which job types require site surveys, measurements, installation,
  photographs, health/safety checks, or customer sign-off.
- [X] Confirm the external website sends quotation requests only; do not
  duplicate its intake form in TouchDesk.
- [X] Document how staff receive each website quotation request and create or
  update its client/quotation in TouchDesk; no automated hand-off is confirmed.
  - [X] The public endpoint ingests website requests into the authenticated
    Requests queue and records public source attribution.
  - [X] The Operations Guide now defines the daily queue check, client/contact
    verification, conversion, quotation completion, and follow-up procedure.
  - [X] Server conversion fails closed when a request is already linked to a
    quotation, preventing duplicate quotations from repeated actions.
- [ ] Capture baseline measures: quote turnaround, time to find job
  information, on-time completion, rework, job-cost completeness, invoice
  aging, and time spent on administration.
- [ ] Write down Touchline's approved document samples, numbering rules,
  payment terms, and customer communication expectations.

**Done when:** Touchline representatives approve a process map with both
connected and standalone paths, role handoffs, exception paths, baseline
measures, and a list of what is in and out of scope.

### Phase 1 — Protect Touchline's data and daily operations (P0)

These are foundational even for a single-company deployment. They also block
onboarding any unrelated company.

- [X] Choose and document Supabase PostgreSQL through the transaction pooler as
  the production database; align application, environment example, migration,
  and deployment guidance.
- [X] Make database connection failure explicit. Vercel requires
  `DATABASE_URL`; a configured database connection failure no longer falls
  back to temporary in-memory storage.
- [ ] Set up scheduled backups, retention, access controls, and a restore
  rehearsal. Planning targets selected: 24-hour maximum data loss, 30-day
  retention, and recovery within one business day. Confirm plan support,
  record who verifies recovery and how often, and rehearse the restore.
  Supabase was checked on 2026-12-07: the production organization is on Free,
  has no backups, and Pro's included scheduled backups cover up to seven days.
  The user approved staying on Free and using encrypted daily off-site dumps
  with 30-day retention, and selected Google Drive on 2026-12-09. The backup
  account has been created, but its security and Drive access are unverified.
  The script and 05:29 Nairobi-time workflow are published, but the workflow
  is disabled; only its non-secret Drive alias is configured, with no
  credentials or age recipient. Its `touchline-backup` environment is
  restricted to `main`. Current GitHub settings allow direct pushes to `main`
  without required pull requests, reviews, or status checks. Administrator
  enforcement remains enabled; force pushes and branch deletion remain
  disabled. Use a maintenance/session-pooler
  database connection, age recipient, and rclone config held only in its
  environment secrets and variables. Assign named people from the Boss, Admin,
  and IT support roles, configure alerts, and complete an isolated restore
  rehearsal. Until then this is an approved direction and prepared automation,
  not an installed or proven backup.
  - [x] Add a daily schedule and manual trigger with read-only repository
    permissions and a dedicated GitHub Actions environment; keep the workflow
    paused until setup is complete.
  - [X] Validate required backup settings, PostgreSQL URL format, age
    recipient, and rclone remote name before running tools.
  - [X] Reject Supabase transaction-pooler URLs while allowing session-pooler
    connections for database dumps.
  - [X] Reject rclone configurations whose selected remote is not Google
    Drive.
  - [X] Create a custom-format `pg_dump` without source ownership or ACLs.
  - [X] Encrypt the dump with age and remove the plaintext before upload.
  - [X] Upload the encrypted snapshot to the dedicated Drive backup folder.
  - [X] Verify the uploaded snapshot before retention, ignoring older remote
    snapshots during the one-way comparison.
  - [X] Apply 30-day retention only after the new upload verifies successfully.
  - [X] Test encrypted upload, absence of secret values in output, and
    verification-before-retention order.
  - [X] Test that failed verification prevents retention and non-Drive remotes
    are rejected.
- [X] Add regression checks that recent schema and session migrations are
  repeatable and preserve existing delivery/session records.
- [X] Make hosted releases fail when the migration database is unreachable;
  keep offline migration skips local-only.
- [ ] Complete a production release and restore rehearsal proving that
  quotations, jobs, documents, payments, and attachments remain intact.
  The production release at `76afa73` was live on 2026-12-07, and
  `/api/health` returned `healthy` with the database connected. This confirms
  service connectivity only; it does not verify record integrity or recovery,
  so the rehearsal remains open.
- [X] Review the authentication implementation for available sign-in methods,
  recovery, session expiry, and staff offboarding.
- [X] Confirm intended sign-in methods, account-recovery route, session expiry,
  and staff-offboarding procedure with the Touchline owner.
- [X] Implement the approved 12-hour absolute session limit, password-reset
  email flow, and boss-led offboarding with active-session revocation.
- [X] Define Touchline's approved permission matrix: Boss controls company
  settings, pricing, costs, and team access; Admin can manage financial
  documents and view internal costs but cannot edit pricing or costs; Viewer
  is read-only and receives no prices or financial amounts.
- [X] Enforce the approved role rules on server operations and the matching
  interface, including quote costs, rate cards, catalog data, financial
  documents, and Viewer redaction.
  - [X] Require client and catalog endpoints to check the relevant module
    grants; preserve client lookup for Operations and Finance workflows.
  - [X] Require commercial module access for quote mutations, and redact quote
    amounts from operational reads while preserving permitted internal costs.
  - [X] Require write, commercial-access, and pricing-edit grants before catalog
    or rate-card pricing mutations.
  - [X] Use effective custom-role permissions for catalog and document cost
    visibility rather than relying on preset role names.
  - [X] Route catalog writes and active client rate cards through commercial
    access while keeping read-only catalog access available to Operations.
- [ ] Complete authenticated Boss/Admin/Viewer verification for all sensitive
  API routes, team management, data exports, and public-share separation.
  - [X] Add a regression invariant requiring `authMiddleware` on each
    Touchline server function except the four intentional public,
    token-gated document handlers; role behavior and runtime tenant separation
    still need end-to-end verification.
- [X] Remove automatic boss assignment: preserve existing memberships, require
  an allow-listed company email for new staff, and require the configured owner
  identity to bootstrap or recover owner access.
- [ ] Configure the designated owner email in production and verify that the
  existing owner retains access while an unapproved account is denied.
  - [X] Configure the designated address as the Boss account and verify
    authenticated production access (2026-12-07).
  - [ ] Verify that an unapproved account is denied workspace access.

- The user supplied a dedicated test mailbox for authentication checks. No
  password was requested, and no account, team membership, role, or production
  authentication setting was changed during this review.

- [ ] Verify password-reset delivery and staff-session revocation in production.
- [X] Remove the public destructive reseed endpoint and require explicit
  company confirmation plus a non-production opt-in for the local reseed tool.
- [ ] Verify production records are sample-free and no other reset path can
  affect live company data.
  - [X] Harden the local reseed utility to reject non-loopback database URLs;
    the public reset endpoint was already removed (2026-12-07).
  - [ ] Verify production records are sample-free.
    A read-only aggregate audit in the Supabase Dashboard on 2026-12-07
    matched exactly one Touchline company and counted 4 clients, 5 quotations,
    1 job, 2 invoices, 1 file, and 27 audit rows. Known reseed markers matched
    1 client, 1 contact, 2 quotations, 1 job, 1 invoice, 1 payment, 1 request,
    and 9 catalog items; no reseed audit marker matched. Generic
    test/sample/demo/example/dummy terms matched 2 clients and 2 quotations,
    with no matches in jobs, invoices, requests, catalog items, or files.
    Only aggregate counts were read; no row contents or records were changed.
    A read-only live Boss view on 2026-12-07 showed two clearly QA-labelled
    clients and three QA-labelled draft quotations. It also showed one
    customer-linked draft titled "QA Authenticated Save Check". This differs
    from the earlier generic-term quotation count. That initial review was
    preview-only; no records were changed at that point. A subsequent
    dependency audit verified the three QA-labelled drafts were single-revision
    drafts with no linked jobs, invoices, deliveries, job cards, requests,
    files, or quote share links. It also found one active, one-item synthetic
    rate card and one unused active statement link on the QA branding client.
    After the user's explicit approval, a guarded production cleanup removed
    the three drafts, both QA clients and their contacts, and the synthetic rate
    card and item; it revoked but retained the statement-link record. Seven
    audit entries were retained under the `system_cleanup` actor. Post-cleanup
    verification confirmed those records are absent or revoked. The separate
    customer-linked "QA Authenticated Save Check" draft remains untouched
    pending confirmation that it is disposable. This cleanup does not prove all
    production data is authentic. Application deletion guards now restrict hard
    deletion to unissued, unlinked drafts and block client deletion while
    business, finance, pricing, file, or share-link history remains. Regression
    tests cover these guard conditions. The dependency audit is complete for
    these specific candidates, not a whole-database sample-free audit.
- [ ] Test company data export and document retention/deletion expectations.
  - [X] Add a Boss-only, company-scoped JSON export with attached files,
    credential redaction, and an explicit attachment-size limit.
  - [X] Trigger the archive download through a DOM-attached link and defer
    object-URL cleanup using the existing document-download pattern.
  - [ ] The user authorized one metadata-only production export check. On
    2026-12-07 the confirmation was accepted, but no completed-download event,
    filename, or file metadata was available. No archive was available to
    validate or retain; JSON validation and retention/deletion expectations
    remain open. Do not repeat the production export without renewed approval.
  - [ ] Verify export access and tenant isolation end-to-end; define document
    retention and deletion expectations separately.
- [X] Set 90-day expiry for newly created public links; preserve existing
  links without expiry until revoked; allow authorized staff to review and
  revoke links; log access timestamps; scope public document operations to the
  link's company. A forwarded active link remains usable by anyone holding it.
- [X] Record recovery procedures for database outage, account compromise,
  accidental deletion, and failed release in
  [TOUCHLINE_RECOVERY_RUNBOOK.md](./TOUCHLINE_RECOVERY_RUNBOOK.md). Production
  responders, backup settings, and a restore rehearsal remain blockers.

**Done when:** Touchline can sign in with appropriate access, use a persistent
database, recover a tested backup, and continue operating without silent
fallback, demo data, or cross-role exposure.

**Authentication review findings (code-reviewed; production configuration
still needs verification):**

- Local email/password, magic-link sign-in, and passkeys are implemented;
  Google sign-in appears only when OAuth credentials are configured.
- The login page exposes account creation with a note to ask the boss to add
  the address first. Unapproved accounts can create an auth identity but get no
  company membership or workspace data; the configured owner identity can
  bootstrap an empty workspace or recover owner access.
- The initial review found no password-reset flow or team-member
  removal/offboarding action; both are now implemented.
- The company idle timeout defaults to 60 minutes and is enforced by a
  browser-side timer. The server now enforces a 12-hour absolute maximum and
  checks persisted sessions on requests so removal/recovery revocations take
  effect immediately. Automatic and manual sign-out errors are visible.
- Owner-approved settings: 12-hour absolute server session limit, password
  reset through email, and boss-led offboarding that revokes active sessions.
- Email reset links, password-reset UI, session expiry, and session revocation
  are implemented. Confirm provider email delivery and the configured owner
  address in production before treating these controls as operational.
- The session migration shortens existing sessions beyond 12 hours; the
  deployment still needs a migration/release review and restore rehearsal.

### Phase 2 — Make client, quote, and pricing work dependable for Touchline

**Owner clarifications:** Prices and costs can vary by customer and job; add
approved catalog entries incrementally and keep per-quotation pricing
available. Real quote examples will be captured once staff use the ready
platform. Matching KRA PINs are blocked. Boss, Admin, and Sales may edit
negotiated quote prices and discounts; Boss remains the only role that can
edit internal costs. An accepted quote may result in multiple linked jobs;
delivery conversion now validates and limits quantities against previously
dispatched quote lines.

- [ ] Review client records for accurate names, contacts, sites, tax details,
  payment terms, and credit flags. Decide how duplicate clients are detected
  before importing or editing records.
  - [X] Block client creation or update when another company-scoped client has
    the same normalized KRA PIN. This does not merge or clean up existing
    duplicate records.
- [ ] Confirm branding and signage catalogs, units, price breaks, setup fees,
  tax categories, default costs, and client-specific rate cards against
  Touchline's current approved pricing.
- [ ] Validate supported pricing calculations against representative real
  quotes: area, piece, linear, letter, apparel, lump sum, discounts, options,
  and component/BOM breakdowns as applicable.
  - [X] Add calculator regression tests for all six pricing types, selected
    alternatives, optional lines, line/document discounts, setup fees, and VAT
    ordering. Verification against real Touchline quote examples is still
    outstanding.
- [ ] Set a controlled process for who can edit base price, floor cost,
  negotiated customer rates, and quotation discounts.
  - [X] Reject quote-level and line-level percentage discounts outside 0–100%
    at calculation/save time; show an inline validation message and block
    exports while the editor contains an invalid percentage. This is a
    mathematical safety check, not approval of any Touchline discount policy.
  - [X] Allow Boss, Admin, and Sales to edit negotiated prices and discounts.
    Keep internal floor costs and cost breakdowns restricted to the Boss.
- [ ] Verify quote numbering, revisions, tender handling, validity dates,
  deposit terms, withholding-tax cases, and required purchase-order references.
- [ ] Test the lifecycle from draft to sent/viewed to approved/rejected/expired
  and then to job creation. Confirm revisions cannot silently alter an
  already-approved quote.
  - [X] Prevent approved/accepted quotations from being downgraded to draft or
    another status to unlock editing; use a new revision for changes.
- [X] Fix the quote-save SQL conflict-update error and save/navigation race
  found during isolated local testing; verify an explicit save creates only one
  draft.
- [X] Correct quote-to-delivery behavior: creating a delivery note from a
  draft or sent quote must not silently mark the quote approved. Acceptance
  remains an explicit action.
- [X] Preserve and display the source-quote link on quote-derived delivery
  notes, including delivery notes created from linked jobs or the direct
  delivery form.
- [X] Confirm one accepted quotation may need multiple linked jobs or
  deliveries. Quote-to-job now creates a distinct linked job instead of
  returning the existing job, and accepts explicit line quantities for each
  split job. Quote-to-delivery validates explicit or remaining quantities
  against all non-void delivery notes so a split delivery cannot exceed its
  accepted quote line. A quote allocation ledger records job and delivery
  quantity splits and validates repeated allocations against the quote.
- [ ] Review printed and shared quote documents for Touchline's approved logo,
  contact information, terms, tax details, line descriptions, and customer
  visibility of cost/BOM information.
  - [X] Remove internal BOM unit costs and totals from detailed customer-facing
    print and Word quote exports. Word exports now use the configured VAT rate
    and omit fabricated Touchline tax, payment, and default-term details when
    those company settings are empty.
  - [X] Embed the configured branding or signage company logo in Word quote
    exports, normalize it to PNG, and preserve its aspect ratio.
  - [ ] Visually review Word and print quote variants against Touchline's
    approved logo and real production examples.
- [ ] Confirm every approved quote can be traced to its resulting job,
  invoices, deliveries, and payments.
  - [X] Add company-scoped links from the quote to linked jobs, deliveries,
    invoices, and invoice-linked receipts, gated by operations/financial
    permissions. Verify against real role-specific records before closing this
    item.

**Done when:** Sales staff can prepare and revise representative branding and
signage quotes using verified prices, authorized discounts, accurate
Touchline documents, and a traceable acceptance record.

### Phase 3 — Close the artwork-to-production hand-off

- [ ] Validate the existing artwork-approved flag and stage transitions with
  Touchline's design and production staff.
- [X] Add per-job artwork revision records linked to a job attachment or
  HTTP(S) URL. Boss-only internal decisions retain decision notes, actor and
  audit attribution; superseded revisions remain traceable. Staff validation
  on a real job is still open.
- [X] Add a job-specific, record-only readiness checklist with suggested and
  custom items. The boss decides whether each item applies; admin or boss can
  record required items as pending, missing, or received. Decisions and progress retain
  actor IDs and audit entries.
- [X] Keep readiness informational: it does not automatically block or change
  a job stage. Revisit enforcement only after a real workflow walkthrough and
  explicit approval.
- [ ] Apply the readiness, artwork-revision, and job-card measurement
  migrations in an authorized release; none was run against production.
- [ ] Walk through the checklist on a real job to confirm item wording,
  supporting evidence practices, and who records each hand-off.
- [X] Ensure a later artwork change creates a new current revision and clears
  the legacy approval flag until the boss records a new internal decision.
- [X] Carry quote specifications and dimensions, apparel size/color
  allocations, and site assignments onto job cards where provided. Capture
  optional per-job measurements and workshop instructions; cost visibility
  remains controlled by the existing technical no-price mode.
- [X] Link new job cards to the selected quote and current artwork revision.
  Internal job-card views retain the revision decision; printable/shared
  documents expose only the proof reference, not the boss's internal decision.
  This is informational, not a production gate; real-job verification remains
  open.
- [X] Keep boss-recorded internal artwork decisions separate from customer
  approval. Customer proof sign-off remains optional per job; no separate
  customer proof-signing flow is implied by the internal decision record.
- [ ] Define responsibility and escalation for jobs waiting on customer
  artwork approval or missing specifications.

**Done when:** A production user can identify the exact approved quote,
specification, and artwork version for every active job, and unauthorized or
outdated versions cannot be mistaken for production-ready instructions.
These checks apply to jobs entering production; they must not make standalone
quotes, rate cards, direct jobs, or independent delivery notes unusable.

### Phase 4 — Track materials, purchasing, costs, and quality

- [ ] Confirm how Touchline estimates material/component needs for common
  products and whether catalog BOMs match real use.
- [X] Validate supplier and job references on job-linked purchases and
  expenses. Shared or unlinked purchases are excluded from direct job
  profitability; a staff policy for overhead allocation remains open.
- [X] Separate quote/BOM estimated cost from actual job-linked expenses and
  purchases in job profitability. Missing or late actual costs are visible
  only by comparison and still require operational review.
- [ ] Define who approves purchases, supplier changes, rush costs, and cost
  overruns. Cost changes remain Boss-only; the existing purchase UI records
  issued purchase records rather than approval decisions.
- [ ] Decide whether Touchline needs stock-on-hand, receiving, reservations,
  adjustments, and reorder alerts now. Current purchase records are not a
  complete inventory system.
- [ ] If stock control is required, first define units, locations, receiving,
  wastage, returns, stock counts, and how movements affect job costing.
- [X] Add per-job quality checkpoints with pending, pass, fail/defect, and
  customer-approved exception outcomes, plus notes and actor attribution.
- [X] Job profitability now labels estimated quote/BOM cost and actual
  job-linked expense/purchase cost separately, and excludes void purchases.
  Final staff validation of invoice revenue and missing cost capture remains
  open.

**Done when:** Managers can trace agreed purchases and job expenses to work,
review useful estimated-versus-actual costs, and distinguish real inventory
from simple purchase records.

### Phase 5 — Complete delivery and installation follow-through

- [X] Delivery and installation now use separate lifecycle states: draft,
  dispatched, in transit, delivered, signed, installed, completed, failed,
  return visit, and void. Staff can mark installation/completion or return
  follow-up from the delivery workflow.
- [ ] Validate partial delivery quantities and remaining work against the job
  and invoice process.
  - [X] Enforce quote-line quantities across split jobs and standalone
    quote-derived deliveries. Job-based direct deliveries retain their job and
    source-quote links, prefill only that job's remaining quantities, and reject
    quantities above the remaining allocation.
  - [ ] Walk through partial delivery, void/reissue, and resulting invoice
    quantities using representative company records.
- [X] Existing delivery records capture recipient, address, driver/vehicle,
  dispatched and signed timestamps, signature, and goods-condition notes.
  Job attachments provide supporting evidence, including site and completion
  photos.
- [ ] For installation work, confirm whether site access, contact, power,
  measurements, assigned crew, appointment, completion photos, and customer
  sign-off need structured records.
- [X] Lifecycle options distinguish dispatch, transit, delivered handoff,
  signed receipt, installed work, completed closure, failed work, and return
  visits. The status remains visible in delivery headers and filters.
- [X] Failed, inaccessible, damaged, incomplete, and return-visit work can be
  recorded through explicit delivery statuses plus condition or job notes.
  Detailed per-event follow-up dates and escalation ownership remain an
  operational policy decision.
- [ ] Test the phone workflow for signing and completing delivery/install
  records, including poor connectivity and safe retry behavior.

**Done when:** Touchline can see what was delivered or installed, what
remains, who confirmed completion, and what follow-up is still required.

### Phase 6 — Verify invoicing, payments, tax, and collections

- [ ] Confirm invoice timing for deposits, milestones, partial deliveries,
  completed work, tenders, and customer-specific terms.
  - [X] Deposit, progress, proforma, and full invoices are represented; partial
    delivery quantities and due dates remain visible for finance follow-up.
  - [ ] Record Touchline/owner-approved timing rules for real customer and
    tender scenarios before marking this policy complete.
- [X] Add invoice-balance overpayment guards and a recorded-versus-verified
  payment state with independent reference/audit attribution. Voiding a receipt
  voids its linked payment; representative accounting reconciliation remains
  open.
- [ ] Define a finance review for tax/VAT, withholding, credit notes, and
  required invoice fields with Touchline's accountant.
  - [X] VAT modes, withholding calculations, credit notes, invoice fields,
    payment terms, and KRA PIN warnings are implemented for review.
- [ ] Decide the appropriate eTIMS path with the accountant and check current
  KRA/provider requirements. Keep the current integration marked mock/off
  until provider-approved end-to-end testing succeeds.
  - [X] The live path is fail-closed and mock mode is clearly identified.
- [X] Keep M-Pesa/Daraja integration unconnected. The app records payment
  references as recorded data and requires a separate independent verification
  action before marking a payment verified.
- [ ] Define how bank transfer, cash, card, and mobile payments are verified,
  allocated to invoices, and corrected if posted incorrectly.
  - [X] Bank, cheque, cash, and M-Pesa payment methods, invoice allocation,
    direct unallocated payments, independent verification, and receipt voiding
    are available.
- [ ] Add and test overdue follow-up reminders, with clear recipient,
  escalation, opt-out, and audit behavior.
  - [X] Overdue invoice status, aging report, alarm center, and invoice-level
    follow-up links are available. External automated reminders remain unbuilt.
  - [X] Add opt-in device notifications for selected internal company events.
    Background Web Push is limited to Boss/Admin subscriptions in the same
    company; notification copy is generic. This does not send customer
    reminders or automatic overdue-invoice push alerts.
- [ ] Confirm hand-off/export to Touchline's accounting process; do not treat
  TouchDesk's invoice and payment tracking as a complete general ledger.
  - [X] Company export and report CSV/PDF views provide operational data; final
    accountant-approved field mappings and reconciliation remain open.

**Done when:** Finance staff can issue correct documents, distinguish
recorded from verified payments, follow balances, and explain which tax and
accounting responsibilities remain in other systems.

### Phase 7 — Give Touchline managers a trustworthy operational view

- [ ] Agree the definitions for active work, late work, quote conversion,
  completed jobs, outstanding invoices, job cost, and margin.
- [ ] Reconcile dashboard and report totals against source quotes, jobs,
  invoices, purchases, expenses, credits, and posted payments.
- [X] Keep branding/signage division, recent-job, stage, and dashboard search
  filters available where supported by the data.
  The selected division now scopes KPI metrics, division-linked alarms,
  sign-offs, and recent queues; company-wide compliance alerts remain visible
  in either division. Focused tests cover the division metrics and alert filter.
- [X] Surface overdue work and balances, pending artwork/readiness,
  missing signage measurements, and delivered/failed/return-visit delivery
  exceptions in the alarm center. Late supplier follow-up and cost-overrun
  policies remain outside the current purchase data model.
- [ ] Confirm who can see financial amounts, cost/margin information, and
  audit history.
  - [X] Remove outstanding balances from the Clients directory response and
    both directory layouts. Individual client-profile balances remain gated by
    `viewFinancials`; cross-role visibility verification remains open.
- [ ] Review CSV/PDF exports for useful fields, accurate totals, and safe
  company/customer information handling.
  - [X] Neutralize spreadsheet-formula text in report CSV exports; complete
    the remaining field, total, PDF, and privacy review separately.
- [ ] Capture a weekly Touchline review routine: who reviews the dashboard,
  what action they take, and how unresolved issues are assigned.

**Done when:** A manager can use the dashboard and reports to decide what
needs attention, and important figures reconcile to source records.

### Phase 8 — Make daily use easy and supportable

- [X] Test key tasks on the phones and browsers Touchline staff actually use:
  client lookup, quote review, artwork approval, job updates, delivery
  sign-off, and payment lookup.
  - [X] The in-app operations guide includes role-aware entry points and
    end-to-end workflow guidance for all key task areas.
  - [X] Closed by the owner on 2026-12-09 after desktop/mobile browser smoke,
    guide review, and the agreed operating-procedure release gate. Record any
    later named-device observations in Touchline's private operations record.
- [X] Keep the PWA install shell and service-worker offline fallback, but
  explicitly limit offline replay to queued delivery signatures and expense
  entries. Regular records and untested generic actions require connectivity.
- [X] Use in-app dashboard alarms and the persistent header bell for live
  overdue, approval, compliance, cost, and delivery exceptions. Dashboard
  reminders still refresh while the app is open.
- [X] Add opt-in foreground and background device notifications for selected
  internal events. Boss/Admin subscriptions are company-scoped, use generic
  lock-screen content, and respect per-device categories. Production was
  deployed on 2026-12-10; the protected GitHub Actions retry dispatcher was
  manually verified.
  - [X] Cover purchase-receipt idempotency and company scoping, plus
    Boss/Admin recipient role, company, and category filtering. Focused
    regression tests passed on 2026-12-16.
  - [ ] Verify an opted-in Boss/Admin phone receives a test notification and
    one representative company event while TouchDesk is closed.
- [X] Train staff by role using short instructions for the agreed workflows.
  - [X] The Operations Guide now provides role, workflow, permission, handover,
    support, and mobile boundaries for short role-based staff sessions.
- [X] Write procedures for new staff, customer/document correction, quotation
  revision, payment correction, delivery exception, and system outage.
  - [X] Add
    `TOUCHLINE_OPERATING_PROCEDURES.md` with the six procedures and release
    responsibilities.
- [X] Define a channel and owner for staff feedback, data corrections, and
  support issues.
  - [X] Define operational and technical ownership plus a feedback format in
    the guide and operating procedures. Assign private names and channel details
    in the approved internal operations record.
- [X] Run complete regression checks on real Touchline examples before each
  release and preserve a safe rollback path.
  - [X] Add `npm run release:check` for typecheck, lint, tests, and build.
    Document deployment verification and rollback constraints in the recovery
    runbook and operating procedures.

**Done when:** The team can complete its common tasks without relying on
informal workarounds, and an identified person can handle common exceptions.

## Productize the proven Touchline setup

Do this after Touchline's real workflow and data-handling practices are
validated. These tasks convert a successful internal deployment into a
product that can safely serve other companies.

### Phase 9 — Separate companies safely

- [X] Record the SaaS pilot target: separate PostgreSQL databases, with a
  central control-plane registry mapping each company to a database secret
  reference. Database URLs are not stored in company records.
- [X] Replace the company singleton with separate tenant database routing.
  - [X] Staff bootstrap no longer assigns an account to an arbitrary first
    company. Existing accounts require an allowed-email or membership match,
    while the configured owner initializes only an empty workspace.
  - [X] Public request intake resolves the company by public token and routes
    writes to that company's tenant database or rejects an inactive mapping.
  - [X] Public share links route document reads and acceptance/signing mutations
    through the linked company database; the bearer-link index remains
    company-scoped in the control plane.
- [X] Allow membership records to reference more than one company and add an
  explicit active-company selection table. The runtime company switcher and
  server-side active-company resolver are implemented.
- [X] Validate active-company membership on the server and add a shell
  company switcher. Tenant routing is fail-closed when the registry status is
  not active or a credential reference is unavailable.
- [X] Replace the single-company database restriction with a tested
  company-workspace and membership model.
- [X] Decide whether a person can belong to multiple companies and how they
  switch between them.
  - [X] Multiple memberships and an explicit active-company selection are
    implemented. A requested company is accepted only when the server verifies
    the current account's membership.
- [ ] Ensure every company-owned record, report, attachment, public link,
  export, background action, and mutation is scoped to the selected company.
  - [X] Compliance document mutations now reject supplied IDs that belong to
    another company instead of allowing an insert conflict to overwrite tenant
    data.
  - [X] Contact, site, catalog-item, and supplier saves reject foreign-company
    IDs and update only records owned by the selected company. Contact and site
    saves also verify that their parent client belongs to that company.
  - [X] Quotation saves validate the selected contact against the same company
    and client. Quote revisions, invoice status refresh, receipt voiding,
    request conversion, and quotation-send updates now constrain writes to the
    selected company; invoice client lookups are scoped as well.
  - [X] Direct deliveries and job cards validate that the selected client
    belongs to the selected company. Client-linked rate cards and duplicated
    rate cards reject foreign client IDs.
  - [X] File uploads validate that the target catalog item, job, delivery, or
    job card belongs to the selected company before creating the attachment.
    Direct job cards and invoices validate quotation/job/client relationships
    within the selected company.
  - [X] Direct job-card writes use only a verified quotation ID. Client
    statement payment and credit joins now require matching company ownership
    so report rows cannot combine records across tenants.
- [X] Add automated tests with at least two companies and users with different
  memberships; prove cross-company reads and writes are rejected.
- [ ] Add company creation, owner confirmation, invitations, acceptance,
  membership revocation, and offboarding.
  - [X] Existing teammates added to another company's Team & Access receive
    that company membership immediately. New accounts accept every explicit
    company invitation at their first authenticated workspace resolution.
  - [X] Company-specific access removal deletes only that company membership
    and invitation; active sessions are revoked so stale authorization cannot
    continue.
  - [ ] Create a new company with verified owner confirmation and tenant
    database provisioning; this still requires a controlled provisioning flow.
- [ ] Make new-company setup explicit; do not assign unknown users to
  Touchline or grant them owner access.
- [ ] Add company-level backup/restore and a tested export/deletion path.

**Release gate:** Do not onboard another company's live records until
cross-company isolation, access controls, and recovery have passed review.

### Phase 10 — Turn Touchline choices into reusable configuration

- [X] Keep supported company profile, logo, terms, tax/currency, document
  numbering, catalogs, pricing, and custom roles company-scoped.
- [X] Allow company-specific labels and order for the standard job stages.
  Stable stage identities and workflow rules remain fixed; arbitrary stages
  are not supported.
- [ ] Keep Touchline's branding/signage divisions and settings as a supported
  company configuration or reusable template—not assumptions applied to every
  company.
  - [X] Allow each company to rename the display labels of the two stable
    divisions; stored division identities and workflow rules remain unchanged.
- [ ] Separate shared product defaults from each company's data and
  configuration.
- [X] Add an existing-company setup checklist for identity, finance, document
  numbering, and workflow configuration, with routes to team and rate-card
  setup.
- [ ] Provide a complete guided onboarding flow with sample-data controls,
  owner-confirmed provisioning, invitations, document setup, and validation.
- [ ] Define a safe import process for clients, catalog/rate cards, and open
  work; preview duplicates and errors before writing data.
  - [X] Add create-only client CSV import with validation, name/KRA PIN
    duplicate review, a 500-row cap, and explicit partial-failure reporting.
  - [X] Add create-only catalog CSV import with division/name duplicate review,
    a 500-row cap, server-side rechecks, and explicit partial-failure reporting;
    price breaks, photos, and linked work remain out of scope.
  - [X] Extend create-only catalog imports to reconcile optional internal
    default costs and BOM components, requiring cost-edit permission for rows
    that contain cost data.
  - [X] Rate-card imports now preview target matches, block duplicate rows, and
    confirm destructive Replace behavior.
  - [X] Add draft-only open quotation CSV import with existing-client matching,
    duplicate source-reference checks, source-total comparison, and no automatic
    approval or job creation.
  - [X] Add open-job CSV import linked to one existing quotation per job,
    reserve its included line quantities, and create jobs On Hold with source
    metadata for review; do not import job cards or financial/delivery records.
  - [ ] Complete linked-document migration and remaining catalog source
    reconciliation; invoices, payments, delivery records, price breaks, and
    product photos remain outside the supported imports.
- [ ] Decide which requested customizations are standard settings, reusable
  product features, integrations, or separately scoped services.
- [ ] Promote a Touchline-only change into the shared product only when it is
  reusable, supported, and valuable beyond one deployment.
- [ ] Keep plan/feature limits and subscription billing out of Touchline's
  current workflow until packaging and service costs have been validated.

**Done when:** A second pilot company can use its own company information,
terms, catalog, documents, roles, and agreed workflow without seeing
Touchline's data or requiring a separate code branch.

### Phase 11 — Prove the repeatable company rollout

- [ ] Select a second design partner whose workflow is close enough to test
  the configurable core, but different enough to reveal hidden Touchline-only
  assumptions.
- [X] Draft a customer onboarding and pilot toolkit covering discovery,
  readiness, setup, migration validation, training, measurement, support,
  customization triage, and offboarding.
- [ ] Validate that toolkit with a real pilot and record which requests are
  handled by settings, shared product changes, integration work, or not
  supported.
- [ ] Measure time to onboard, support effort, active use, customer outcomes,
  retention intent, hosting cost, and integration cost.
- [ ] Update the general value proposition and roadmap using verified pilot
  results, not feature promises or assumed savings.

**Done when:** At least one company other than Touchline completes a real
workflow with safe data separation, predictable setup, measurable value, and
support effort the business can sustain.

The onboarding and pilot toolkit is a draft, not proof of an external pilot or
a customer-ready service.

## Later: Android Play Store distribution

Store distribution is a later release channel, not the next feature. First
prove that Touchline staff use the mobile experience and identify what a store
app must do that the installable web app cannot. Then:

- [ ] Decide whether a PWA, an Android web-app wrapper, or a native app is
  justified by offline needs, push notifications, camera/file access, and
  support cost.
- [ ] Keep business rules and company data access in the secured backend;
  avoid embedding company secrets or relying on a mobile client for
  authorization.
- [ ] Define sign-in, company switching, session expiry, lost-device handling,
  data protection, and supported Android versions.
- [ ] Test poor connectivity, offline queueing, retries, duplicate prevention,
  document upload/download, signatures, and app upgrades on real devices.
- [ ] Prepare store listing, privacy disclosures, terms, support contact,
  screenshots, account deletion/data export path, and a release/rollback
  process that meet current store requirements.
- [ ] Release to a limited internal test group, resolve crashes and workflow
  failures, then decide whether a public Play Store release is worthwhile.

**Done when:** The store app offers a demonstrated benefit over the web
experience, passes real-device workflow testing, and has an owner for ongoing
updates and support. Do not advertise a Play Store download before publication.

### Phase 12 — Role-specific staff and public interfaces

- [X] Add company-created custom role definitions with role names and
  server-authoritative permission maps. Preset roles remain available as
  starting templates; custom roles fail closed for unknown permissions.
- [X] Allow the Boss to assign preset or custom roles from Team & Access.
- [X] Centralize preset-role permissions so workspace resolution and permission
  checks share one matrix; test every preset role against every permission.
- [X] Require operations access for job, delivery, and job-card reads and for
  their staff mutations, in addition to general write access.
- [X] Define the boss, admin, sales, operations, finance, and viewer role
  matrix across staff screens and mutation categories:| Role                                                                                 | Screens and read access                                                                                          | Permitted staff changes                                                                                                                                 |
  | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Boss                                                                                 | All staff screens and company records                                                                            | All actions, including company/team administration, pricing, costs, approvals, operations, and finance                                                  |
  | Admin                                                                                | All staff screens and company records                                                                            | General sales/operations changes, finance, audit, and approvals within the Boss-set limit; no company/team administration or pricing/cost edits         |
  | Sales                                                                                | Clients, requests, quotations, and rate cards; catalog/pricing lookup for quote preparation                      | Client/request maintenance, field leads, draft quotations, and submission for approval; no operations, finance, approval, or base-pricing edits         |
  | Operations                                                                           | Jobs, job cards, deliveries, catalog, suppliers, compliance, and guide                                           | Operational records and files; client/quote lookups only for hand-offs, with quote amounts redacted; no client maintenance, finance, or pricing changes |
  | Finance                                                                              | Invoices, payments, reports, and audit-only Settings; client, quote, and commercial-price reads for finance work | Finance documents, payments, credits, receipts, and finance-document sharing; no operations, team, company, cost, or pricing changes                    |
  | Viewer                                                                               | Read-only jobs, job cards, deliveries, catalog, compliance, and guide                                            | No mutations, financial amounts, commercial prices, or costs                                                                                            |
  |                                                                                      |                                                                                                                  |                                                                                                                                                         |
  | Mutations are enforced server-side: client/request writes require `write` +        |                                                                                                                  |                                                                                                                                                         |
  | `viewRequests`; quotation writes require `write` + `viewCommercialPricing`;    |                                                                                                                  |                                                                                                                                                         |
  | operational writes require `write` + `viewOperations`; finance mutations         |                                                                                                                  |                                                                                                                                                         |
  | require `manageFinance`; pricing edits additionally require `editPricing`;       |                                                                                                                  |                                                                                                                                                         |
  | internal cost edits require `editCosts`; company/team changes require              |                                                                                                                  |                                                                                                                                                         |
  | `manageCompany`/`manageTeam`; audit reads require `viewAudit`. Sharing follows |                                                                                                                  |                                                                                                                                                         |
  | the target document's module. Custom roles use the same explicit grants and          |                                                                                                                  |                                                                                                                                                         |
  | fail closed when a grant is absent. The client mirrors effective grants:             |                                                                                                                  |                                                                                                                                                         |
  | company/team controls follow `manageCompany`/`manageTeam` grants while           |                                                                                                                  |                                                                                                                                                         |
  | company export and admin approval-limit changes remain Boss-only;                    |                                                                                                                  |                                                                                                                                                         |
  | quotation mutation controls are hidden for read-only roles while permitted           |                                                                                                                  |                                                                                                                                                         |
  | operational/finance follow-ups remain available; the quote editor uses               |                                                                                                                  |                                                                                                                                                         |
  | effective grants for cost controls and mirrors server-authorized status              |                                                                                                                  |                                                                                                                                                         |
  | changes; client maintenance requires request-module write access; job and            |                                                                                                                  |                                                                                                                                                         |
  | job-card changes and supplier maintenance require operations-module write            |                                                                                                                  |                                                                                                                                                         |
  | access; purchase entry additionally requires `editCosts`; invoice, payment,        |                                                                                                                  |                                                                                                                                                         |
  | receipt, and finance-document sharing controls require `manageFinance`;            |                                                                                                                  |                                                                                                                                                         |
  | audit controls use `viewAudit`; catalog and rate-card controls do not infer        |                                                                                                                  |                                                                                                                                                         |
  | access from preset role names. Cost writes preserve                                  |                                                                                                                  |                                                                                                                                                         |
  | existing values or zero new costs without `editCosts`; replacing rate-card         |                                                                                                                  |                                                                                                                                                         |
  | items requires cost-edit access because it removes existing cost data. The           |                                                                                                                  |                                                                                                                                                         |
  | preset screen matrix is regression-tested in                                         |                                                                                                                  |                                                                                                                                                         |
  | `src/lib/touchline/navigation.test.ts`, and cost-preservation helpers in           |                                                                                                                  |                                                                                                                                                         |
  | `src/lib/touchline/permissions.test.ts`; live user-by-user checks remain open      |                                                                                                                  |                                                                                                                                                         |
  | below.                                                                               |                                                                                                                  |                                                                                                                                                         |
- [X] Add sales, operations, and finance roles to the tenant role catalog and
  server permission map. Boss/Admin/Viewer compatibility remains.
- [X] Add role-aware navigation so field sales sees clients, requests,
  quotations, and rate cards; operations sees jobs and hand-offs; finance sees
  invoices, payments, and reports. Custom roles see only modules enabled in
  their permission map.
- [X] Add server-side create/edit rules for field quotations: sales staff can
  create drafts and submit for approval, but cannot edit approved quotations,
  costs, margins, or internal pricing.
- [X] Record quotation creator, submitter, approver, revision, and public
  acceptance attribution. Preserve audit history across revisions.
- [X] Define quotation approval delegation: Sales submits but cannot approve;
  Admin may approve up to the Boss-configured value limit; the Boss may approve
  any value. A limit of 0 means no Admin cap.
- [X] Add an invite-only staff field-lead flow: Sales, Admin, Boss, and custom
  roles granted write and request access can record walk-in/street leads with
  contact, requirement, quantity, division, and notes, with creator attribution.
- [X] Keep the external company website as the public quotation-request intake;
  invite-only staff use the authenticated field-lead flow for leads collected
  in person. Do not duplicate the website form or expose internal records.
- [X] Keep public customer interfaces account-free and scoped by active share
  link to one company document. Public quotes, invoices, statements, job cards,
  and rate cards omit internal staff notes, cost/margin data, and BOM details;
  customer-facing prices and their own finance records remain visible.
- [X] Add public acceptance attribution and optional LPO capture; validate
  active invitation links, quote status, and quote expiry before accepting.
- [ ] Test role access with at least one user per role, including cross-role
  attempts to edit costs, approvals, finance, and team settings.

**Done when:** Each invited staff role sees only its agreed workspace and
cannot perform actions outside it, while public customers receive only a
scoped, shareable document without an account or staff privileges.

## Readiness gates

### Gate A — Safe Touchline use

- Touchline data is persistent, backed up, and recoverable.
- Staff access matches agreed responsibilities.
- Sample records and mock integrations are clearly separated from live
  business records.

### Gate B — Touchline workflow proven

- A representative branding job and signage job complete from quote through
  production, delivery/installation, invoicing, and payment tracking, while
  standalone quote, rate-card, and delivery paths still work.
- Approved price, artwork/specification, hand-offs, and exceptions are
  traceable.
- The team measures results against the baseline and accepts the workflow.

### Gate C — Ready for a second company

- Independent workspaces and memberships pass isolation tests.
- Controlled tenant provisioning and owner confirmation are reviewed.
- Onboarding, company configuration, import/export/deletion, support, and
  recovery are repeatable.
- Touchline's configuration is not exposed as universal behavior.
- Pilot scope, data handling, commercial terms, and service expectations are
  approved before any live customer rollout.

### Gate D — Ready for app-store distribution

- Mobile-specific requirements have been validated with users.
- Store packaging, device tests, privacy disclosures, support, and release
  ownership are complete.

Passing one gate does not imply the later gates have passed.

## How to execute this backlog

1. Keep Phase 0 open until the real-work walkthrough, process map, and
   representative workflow acceptance are complete.
2. Finish Phase 1's production data, backup, access, and recovery safeguards
   before increasing reliance on live Touchline records.
3. Pick one small feature at a time and write its acceptance test before
   implementation.
4. Keep each change tied to a known role, record, workflow stage, and business
   outcome.
5. Test realistic Touchline cases, including partial work, revisions,
   exceptions, corrections, and failed integrations.
6. Finish the feature, review the result with Touchline, and only then check
   it off or start the next dependent item.
7. Keep application changes, configuration, training, and external-provider
   setup distinct so the actual completion state is clear.

**Immediate priority:** Complete the configured backup path and a successful
isolated restore rehearsal in Phase 1. In parallel, finish the outstanding
Phase 0 workflow walkthrough and staff acceptance. Do not treat completed
tenant-routing work as permission to onboard another company.

## Repository evidence

- [README.md](./README.md) — current product behavior and stated limits.
- [src/lib/touchline/types.ts](./src/lib/touchline/types.ts) — branding and
  signage divisions, quotations, jobs, artwork approval, job cards, delivery,
  invoice, payment, supplier, purchase, and expense types.
- [src/lib/touchline/data.server.ts](./src/lib/touchline/data.server.ts) —
  workflow stages, quote acceptance, job conversion, seeded Touchline
  examples, and current business rules.
- [src/lib/touchline/etims.ts](./src/lib/touchline/etims.ts) — mock/off eTIMS
  behavior and mock M-Pesa matching.
- [src/lib/offline-outbox.ts](./src/lib/offline-outbox.ts) — currently queued
  offline actions.
- [migrations/schema.sql](./migrations/schema.sql) — current company,
  workflow, delivery, invoice, payment, purchase, and expense data model.
