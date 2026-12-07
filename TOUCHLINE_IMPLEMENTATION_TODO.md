# TouchDesk: Touchline Implementation TODO

**Audience:** Touchline Branding Limited — internal product and operations
backlog<br>
**Purpose:** Make TouchDesk serve Touchline's day-to-day branding and signage
work first, then turn the proven setup into a reusable product for other
companies.<br>
**Current status:** Phase 0 source review, standalone-flow draft, HCI/market
journey, and product-pattern research are complete. The same logical
end-to-end baseline for branding and signage was selected, the existing job
stages were accepted provisionally, and the user reports that the boss
currently covers all functions. The user confirms that only quotation requests
come from Touchline's external website, the boss decides stage/readiness matters
in practice, and unsatisfactory work may be removed. The safe reject/archive/
delete policy still needs to be defined. The user reports that no approved rate
card has been created; seeded sample prices are not verified Touchline prices.
The user considers the current document previews a suitable visual baseline,
with approved content and terms still to be confirmed later.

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
PGLite storage when the database is missing or unreachable. Backup setup,
restore rehearsal, access decisions, and the remaining operational safeguards
are still open.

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
  [COMMERCIALIZATION_ANALYSIS.md](./COMMERCIALIZATION_ANALYSIS.md).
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
- The default terms (50% deposit and lead time after deposit and artwork
  approval) are a starting point; confirm exceptions by customer or job type.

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
- The automated dev and production smoke checks returned HTTP 200 with no
  console/page errors, but captured only the logo loading screen after one
  second. A manual browser check after waiting reached the sign-in form, so
  these smoke results are not authenticated functional or HCI acceptance.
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

- [Jobber's quote-to-job flow](https://help.getjobber.com/en/articles/converting-a-quote-to-a-job/)
  carries quote line items, discounts, tax, and applicable deposit into a job.
  Its documentation also says a quote can create multiple jobs. TouchDesk can
  use the same low-re-entry principle while preserving the original quote and
  clearly recording what is copied.
- [ERPNext's selling workflows](https://docs.frappe.io/erpnext/selling) describe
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
  current update operation accepts a stage value but does not enforce a
  required sequence or business gates between stages.
- A job stores an artwork-approved flag and approval date. Confirm whether
  Touchline also needs a linked proof file/revision and customer approver
  evidence before work can enter production.
- Job cards, component/BOM detail, suppliers, purchases, job expenses,
  delivery notes, partial delivery quantities, signatures, invoices, and
  payment records already exist in some form. Standalone rate cards and
  direct-delivery creation paths also exist.
- The default terms say a 50% deposit is due on approval and lead time starts
  after deposit and artwork approval. Confirm that these terms match current
  Touchline practice and identify exceptions.
- eTIMS submission and M-Pesa matching are mock-only; they must not be used as
  proof of live tax submission or payment verification.

- [x] Review the existing navigation and source-level standalone entry points
  for quotations, rate cards, direct jobs, and delivery notes.
- [x] Record the product-owner rule that standalone actions remain valid and
  production checks apply only to jobs entering production.
- [x] Use the same logical connected and standalone workflow as the provisional
  baseline for branding and signage, as directed by the user.
- [ ] Walk through one recent branding job and one recent signage job from
  customer hand-off to final payment; the logical baseline is not a substitute
  for validating actual work.
- [x] Record current ownership as reported by the user: the boss presently
  handles all functional responsibilities.
- [x] Confirm the boss is the decision-maker for stage/readiness choices and
  may remove work that does not meet requirements; the detailed policy remains
  open.
- [ ] Confirm who owns each action if responsibilities are split across staff:
  sales, design/artwork, production, procurement, delivery/installation, and
  finance.
- [x] Confirm the high-level prerequisites separately for opening a job and
  starting production: an approved/accepted quote can open the job; apply the
  relevant purchase-order, deposit, and artwork checks before production.
- [x] Draft standalone paths separately: walk-in/informal quotation,
  standalone rate-card sharing, direct jobs, and product delivery without a
  production job. Validate these paths during the team walkthrough.
- [x] Use the existing job-stage names as the provisional baseline, as
  requested.
- [ ] Confirm stage entry/exit conditions, who may change each stage, and
  what happens when work is paused, rejected, or cancelled with the boss.
- [x] Confirm that production checks apply only to jobs entering production;
  they must not prevent legitimate standalone quotations, rate cards, or
  delivery notes.
- [x] Add a duplicate-name guard to client creation and make seed setup
  return if the baseline client already exists. Confirmed by code review;
  browser usability and historical duplicate cleanup remain open.
- [ ] Ask the boss which purchase-order, deposit, and artwork requirements can
  be marked `Not required`, other exceptions by job type or customer, and who
  may make that decision.
- [ ] Define how rejected or unsatisfactory work is excluded from active
  queues, when it may be archived or permanently deleted, and how linked
  records and the audit history are protected.
- [ ] Confirm which job types require site surveys, measurements, installation,
  photographs, health/safety checks, or customer sign-off.
- [x] Confirm the external website sends quotation requests only; do not
  duplicate its intake form in TouchDesk.
- [ ] Document how staff receive each website quotation request and create or
  update its client/quotation in TouchDesk; no automated hand-off was confirmed.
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

- [x] Choose and document Supabase PostgreSQL through the transaction pooler as
  the production database; align application, environment example, migration,
  and deployment guidance.
- [x] Make database connection failure explicit. Vercel requires
  `DATABASE_URL`; a configured database connection failure no longer falls
  back to temporary in-memory storage.
- [ ] Set up scheduled backups, retention, access controls, and a restore
  rehearsal. Planning targets selected: 24-hour maximum data loss, 30-day
  retention, and recovery within one business day. Confirm plan support,
  record who verifies recovery and how often, and rehearse the restore.
  Supabase was checked on 2026-12-07: the production organization is on Free,
  has no backups, and Pro's included scheduled backups cover up to seven days;
  the 30-day target needs a separate approved option.
- [x] Add regression checks that recent schema and session migrations are
  repeatable and preserve existing delivery/session records.
- [x] Make hosted releases fail when the migration database is unreachable;
  keep offline migration skips local-only.
- [ ] Complete a production release and restore rehearsal proving that
  quotations, jobs, documents, payments, and attachments remain intact.
- [x] Review the authentication implementation for available sign-in methods,
  recovery, session expiry, and staff offboarding.
- [x] Confirm intended sign-in methods, account-recovery route, session expiry,
  and staff-offboarding procedure with the Touchline owner.
- [x] Implement the approved 12-hour absolute session limit, password-reset
  email flow, and boss-led offboarding with active-session revocation.
- [x] Define Touchline's approved permission matrix: Boss controls company
  settings, pricing, costs, and team access; Admin can manage financial
  documents and view internal costs but cannot edit pricing or costs; Viewer
  is read-only and receives no prices or financial amounts.
- [x] Enforce the approved role rules on server operations and the matching
  interface, including quote costs, rate cards, catalog data, financial
  documents, and Viewer redaction.
- [ ] Complete authenticated Boss/Admin/Viewer verification for all sensitive
  API routes, team management, data exports, and public-share separation.
  - [x] Add a regression invariant requiring `authMiddleware` on each
    Touchline server function except the four intentional public,
    token-gated document handlers; role behavior and runtime tenant separation
    still need end-to-end verification.
- [x] Remove automatic boss assignment: preserve existing memberships, require
  an allow-listed company email for new staff, and require the configured owner
  identity to bootstrap or recover owner access.
- [ ] Configure the designated owner email in production and verify that the
  existing owner retains access while an unapproved account is denied.
- [ ] Verify password-reset delivery and staff-session revocation in production.
- [x] Remove the public destructive reseed endpoint and require explicit
  company confirmation plus a non-production opt-in for the local reseed tool.
- [ ] Verify production records are sample-free and no other reset path can
  affect live company data.
- [ ] Test company data export and document retention/deletion expectations.
  - [x] Add a Boss-only, company-scoped JSON export with attached files,
    credential redaction, and an explicit attachment-size limit.
  - [ ] Verify export access and tenant isolation end-to-end; define document
    retention and deletion expectations separately.
- [x] Set 90-day expiry for newly created public links; preserve existing
  links without expiry until revoked; allow authorized staff to review and
  revoke links; log access timestamps; scope public document operations to the
  link's company. A forwarded active link remains usable by anyone holding it.
- [x] Record recovery procedures for database outage, account compromise,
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

- [ ] Review client records for accurate names, contacts, sites, tax details,
  payment terms, and credit flags. Decide how duplicate clients are detected
  before importing or editing records.
- [ ] Confirm branding and signage catalogs, units, price breaks, setup fees,
  tax categories, default costs, and client-specific rate cards against
  Touchline's current approved pricing.
- [ ] Validate supported pricing calculations against representative real
  quotes: area, piece, linear, letter, apparel, lump sum, discounts, options,
  and component/BOM breakdowns as applicable.
- [ ] Set a controlled process for who can edit base price, floor cost,
  negotiated customer rates, and quotation discounts.
- [ ] Verify quote numbering, revisions, tender handling, validity dates,
  deposit terms, withholding-tax cases, and required purchase-order references.
- [ ] Test the lifecycle from draft to sent/viewed to approved/rejected/expired
  and then to job creation. Confirm revisions cannot silently alter an
  already-approved quote.
- [x] Fix the quote-save SQL conflict-update error and save/navigation race
  found during isolated local testing; verify an explicit save creates only one
  draft.
- [x] Correct quote-to-delivery behavior: creating a delivery note from a
  draft or sent quote must not silently mark the quote approved. Acceptance
  remains an explicit action.
- [x] Preserve and display the source-quote link on quote-derived delivery
  notes, including delivery notes created from linked jobs or the direct
  delivery form.
- [ ] Confirm whether one accepted quotation may need to create multiple jobs
  or deliveries for Touchline. Add split conversion only if the real workflow
  needs it, keeping each resulting record traceable to the source quote.
- [ ] Review printed and shared quote documents for Touchline's approved logo,
  contact information, terms, tax details, line descriptions, and customer
  visibility of cost/BOM information.
- [ ] Confirm every approved quote can be traced to its resulting job,
  invoices, deliveries, and payments.

**Done when:** Sales staff can prepare and revise representative branding and
signage quotes using verified prices, authorized discounts, accurate
Touchline documents, and a traceable acceptance record.

### Phase 3 — Close the artwork-to-production hand-off

- [ ] Validate the existing artwork-approved flag and stage transitions with
  Touchline's design and production staff.
- [ ] Ensure the approved artwork/proof file or link, revision identifier,
  approval date, approver, and decision are recorded against the correct job.
- [ ] Add a job-specific readiness checklist for applicable items such as
  quote approval, LPO, deposit, approved artwork, measurements, materials, and
  site details. Each item must be recordable as received, missing/pending, or
  not required; only requirements Touchline has designated as mandatory may
  block that job's production transition.
- [ ] Prevent a job from entering the agreed production stage until required
  artwork and commercial approvals are complete; define a controlled override
  with an audit record if needed.
- [ ] Ensure a later artwork change creates a new revision and makes the
  currently approved version unambiguous.
- [ ] Confirm which measurements, materials, finishes, colors, installation
  notes, and customer instructions must appear on the job card.
- [ ] Ensure a job card uses the approved quote and artwork revision and
  clearly distinguishes customer-visible details from internal instructions
  and costs.
- [ ] Agree whether customer approval is captured through the existing
  document-sharing/signature flow or needs a distinct proof-approval step.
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
- [ ] Link each supplier purchase and job expense to the correct job; define
  how shared or overhead costs are handled.
- [ ] Capture estimated versus actual materials, supplier charges, labour,
  transport, installation, and rework where those figures are available.
- [ ] Define who approves purchases, supplier changes, rush costs, and
  cost overruns.
- [ ] Decide whether Touchline needs stock-on-hand, receiving, reservations,
  adjustments, and reorder alerts now. Current purchase records are not a
  complete inventory system.
- [ ] If stock control is required, first define units, locations, receiving,
  wastage, returns, stock counts, and how movements affect job costing.
- [ ] Agree the quality-check points for finished work, including how defects,
  rework, and customer-approved exceptions are recorded.
- [ ] Verify that job profitability reports use the actual costs Touchline
  intends to capture and clearly show missing or estimated costs.

**Done when:** Managers can trace agreed purchases and job expenses to work,
review useful estimated-versus-actual costs, and distinguish real inventory
from simple purchase records.

### Phase 5 — Complete delivery and installation follow-through

- [ ] Confirm when a job is a delivery, an installation, or both, and what
  proof is required to close each.
- [ ] Validate partial delivery quantities and remaining work against the job
  and invoice process.
- [ ] Capture delivery date, recipient, location, driver/vehicle where
  relevant, condition, signature, and supporting evidence.
- [ ] For installation work, confirm whether site access, contact, power,
  measurements, assigned crew, appointment, completion photos, and customer
  sign-off need structured records.
- [ ] Make the difference between dispatched, in transit, delivered, signed,
  installed, and completed clear to staff and managers.
- [ ] Define the process for failed delivery, inaccessible site, customer
  absence, damage, incomplete installation, or a return visit.
- [ ] Test the phone workflow for signing and completing delivery/install
  records, including poor connectivity and safe retry behavior.

**Done when:** Touchline can see what was delivered or installed, what
remains, who confirmed completion, and what follow-up is still required.

### Phase 6 — Verify invoicing, payments, tax, and collections

- [ ] Confirm invoice timing for deposits, milestones, partial deliveries,
  completed work, tenders, and customer-specific terms.
- [ ] Reconcile invoice balances, partial payments, credits, receipts, and
  voids against Touchline's accounting records using representative cases.
- [ ] Define a finance review for tax/VAT, withholding, credit notes, and
  required invoice fields with Touchline's accountant.
- [ ] Decide the appropriate eTIMS path with the accountant and check current
  KRA/provider requirements. Keep the current integration marked mock/off
  until provider-approved end-to-end testing succeeds.
- [ ] Decide whether to integrate M-Pesa/Daraja or continue with finance staff
  recording independently verified payments. Do not treat a receipt code or
  mock match as payment confirmation.
- [ ] Define how bank transfer, cash, card, and mobile payments are verified,
  allocated to invoices, and corrected if posted incorrectly.
- [ ] Add and test overdue follow-up reminders, with clear recipient,
  escalation, opt-out, and audit behavior.
- [ ] Confirm hand-off/export to Touchline's accounting process; do not treat
  TouchDesk's invoice and payment tracking as a complete general ledger.

**Done when:** Finance staff can issue correct documents, distinguish
recorded from verified payments, follow balances, and explain which tax and
accounting responsibilities remain in other systems.

### Phase 7 — Give Touchline managers a trustworthy operational view

- [ ] Agree the definitions for active work, late work, quote conversion,
  completed jobs, outstanding invoices, job cost, and margin.
- [ ] Reconcile dashboard and report totals against source quotes, jobs,
  invoices, purchases, expenses, credits, and posted payments.
- [ ] Add useful filters for branding/signage, job stage, owner, due date,
  customer, and work type where supported by the data.
- [ ] Make key exceptions visible: work awaiting approval, overdue stages,
  missing artwork/specification, late supplier items, unrecorded delivery
  sign-off, cost overrun, and overdue balance.
- [ ] Confirm who can see financial amounts, cost/margin information, and
  audit history.
- [ ] Review CSV/PDF exports for useful fields, accurate totals, and safe
  company/customer information handling.
  - [x] Neutralize spreadsheet-formula text in report CSV exports; complete
    the remaining field, total, PDF, and privacy review separately.
- [ ] Capture a weekly Touchline review routine: who reviews the dashboard,
  what action they take, and how unresolved issues are assigned.

**Done when:** A manager can use the dashboard and reports to decide what
needs attention, and important figures reconcile to source records.

### Phase 8 — Make daily use easy and supportable

- [ ] Test key tasks on the phones and browsers Touchline staff actually use:
  client lookup, quote review, artwork approval, job updates, delivery
  sign-off, and payment lookup.
- [ ] Improve the installable PWA experience and clarify what works offline.
  Do not advertise full offline operation until queued actions, conflicts,
  retries, and device changes are tested.
- [ ] Add only the notifications Touchline needs, with clear ownership,
  delivery failure visibility, and no duplicate messages.
- [ ] Train staff by role using short instructions for the agreed workflows.
- [ ] Write procedures for new staff, customer/document correction, quotation
  revision, payment correction, delivery exception, and system outage.
- [ ] Define a channel and owner for staff feedback, data corrections, and
  support issues.
- [ ] Run complete regression checks on real Touchline examples before each
  release and preserve a safe rollback path.

**Done when:** The team can complete its common tasks without relying on
informal workarounds, and an identified person can handle common exceptions.

## Productize the proven Touchline setup

Do this after Touchline's real workflow and data-handling practices are
validated. These tasks convert a successful internal deployment into a
product that can safely serve other companies.

### Phase 9 — Separate companies safely

- [ ] Replace the single-company database restriction with a tested
  company-workspace and membership model.
- [ ] Decide whether a person can belong to multiple companies and how they
  switch between them.
- [ ] Ensure every company-owned record, report, attachment, public link,
  export, background action, and mutation is scoped to the selected company.
- [ ] Add automated tests with at least two companies and users with different
  memberships; prove cross-company reads and writes are rejected.
- [ ] Add company creation, owner confirmation, invitations, acceptance,
  membership revocation, and offboarding.
- [ ] Make new-company setup explicit; do not assign unknown users to
  Touchline or grant them owner access.
- [ ] Add company-level backup/restore and a tested export/deletion path.

**Release gate:** Do not onboard another company's live records until
cross-company isolation, access controls, and recovery have passed review.

### Phase 10 — Turn Touchline choices into reusable configuration

- [ ] Identify which Touchline settings should be editable per company:
  profile, logo, terminology, document numbering, terms, tax/currency,
  catalogs, pricing, roles, stages, and templates.
- [ ] Keep Touchline's branding/signage divisions and settings as a supported
  company configuration or reusable template—not assumptions applied to every
  company.
- [ ] Separate shared product defaults from each company's data and
  configuration.
- [ ] Provide guided onboarding with clear required fields, sample data
  controls, document setup, team invitations, and import validation.
- [ ] Define a safe import process for clients, catalog/rate cards, and open
  work; preview duplicates and errors before writing data.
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
- [ ] Document discovery, onboarding, migration, training, support,
  configuration, and offboarding as repeatable steps.
- [ ] Record which requests are handled by settings, shared product changes,
  integration work, or not supported.
- [ ] Measure time to onboard, support effort, active use, customer outcomes,
  retention intent, hosting cost, and integration cost.
- [ ] Update the general value proposition and roadmap using verified pilot
  results, not feature promises or assumed savings.

**Done when:** At least one company other than Touchline completes a real
workflow with safe data separation, predictable setup, measurable value, and
support effort the business can sustain.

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
- Onboarding, company configuration, import/export, support, and recovery are
  repeatable.
- Touchline's configuration is not exposed as universal behavior.

### Gate D — Ready for app-store distribution

- Mobile-specific requirements have been validated with users.
- Store packaging, device tests, privacy disclosures, support, and release
  ownership are complete.

Passing one gate does not imply the later gates have passed.

## How to execute this backlog

1. Start at Phase 0; confirm the process map with the people doing the work.
2. Pick one small feature at a time and write its acceptance test before
   implementation.
3. Keep each change tied to a known role, record, workflow stage, and business
   outcome.
4. Test realistic Touchline cases, including partial work, revisions,
   exceptions, corrections, and failed integrations.
5. Finish the feature, review the result with Touchline, and only then check
   it off or start the next dependent item.
6. Keep application changes, configuration, training, and external-provider
   setup distinct so the actual completion state is clear.

**Recommended first task:** Complete Phase 0's two-workflow walkthrough and
approve the Touchline process map. Then begin Phase 1's production data and
access safeguards before relying on TouchDesk for more live work.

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
