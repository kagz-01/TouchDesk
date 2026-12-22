# TouchDesk Customer Onboarding and Pilot Toolkit

**Status:** Internal operating draft; not a customer contract, service
commitment, or evidence of a completed external pilot.

This toolkit is for planning a controlled design-partner pilot. TouchDesk has
not yet completed a repeatable external-company rollout. New-company
provisioning, full tenant-isolation review, verified production recovery, and
approved commercial terms remain release gates.

## 1. Pilot qualification and discovery

Before accepting a pilot:

- Identify the company owner, operational lead, finance contact, and staff who
  will use the workflow.
- Confirm the company is willing to participate in discovery, training,
  feedback, and a measured review.
- Select one representative workflow, such as request → quote → approval →
  job → delivery → invoice → payment.
- Record the current tools, hand-offs, approval rules, required documents,
  exceptions, and the person responsible at each step.
- Capture baseline measures before configuring the workflow. Do not promise
  savings or a delivery date until scope and dependencies are agreed.
- Agree in writing on pilot scope, data handling, support contact and hours,
  duration, fees if any, exit conditions, and ownership of customer records.

Do not use a pilot to bypass security, privacy, tax, payment, or recovery
review.

## 2. Readiness gate before customer data

The release owner records evidence that these controls are ready:

- A controlled company-provisioning process and verified company owner.
- A review of cross-company reads, writes, files, reports, exports, links, and
  background actions.
- Working authentication, invitations, access changes, and session revocation.
- A successful backup and restore rehearsal with record-integrity checks.
- Company export and deletion procedures, including attachments and retention
  handling.
- Monitoring, incident escalation, and rollback ownership.
- Approved pilot scope, privacy/data terms, and customer-facing support
  expectations.

Until this gate is approved, use synthetic or explicitly authorized test data;
do not onboard another company's live records.

## 3. Company configuration and setup

For an approved workspace, capture the setup values before the first live
transaction:

- Legal and trading names, contact details, country, currency, and tax
  treatment reviewed by the company's finance owner.
- Payment details, default terms, validity, and document-number prefixes.
- Company logo and authorized document sign-off names.
- Job-stage labels and order reviewed against the agreed workflow. The current
  configuration supports renaming and reordering standard stages only; it does
  not add stages or change stage permissions and transition rules.
- Staff invitations with the least-privilege roles required for the pilot.
- Customer and catalog/rate-card data sources, owners, and import acceptance
  criteria.

The in-app setup guide covers the existing workspace's populated identity,
finance, numbering, and workflow settings. It is not a new-company
provisioning wizard.

## 4. Data migration and validation

Create a signed-off migration inventory before import:

| Data set | Source owner | Fields to migrate | Validation owner | Approved |
| --- | --- | --- | --- | --- |
| Clients and contacts |  |  |  |  |
| Catalog and rate cards |  |  |  |  |
| Open quotations and jobs |  |  |  |  |
| Suppliers and outstanding documents |  |  |  |  |

For rate-card imports:

1. Select the intended company and target card.
2. Review the parsed preview, existing category/name matches, and duplicate
   row warnings.
3. Correct duplicate source rows before importing. Duplicate category/name
   rows are rejected rather than silently resolved.
4. Choose Merge only when matching items should be updated. Choose Replace
   only when authorized to remove every current item and saved internal cost
   from the target card; verify the target and retain an approved source copy.
5. Reconcile imported row counts, units, categories, rates, and permitted cost
   data with the source owner.

For client CSV imports:

1. Use the Clients CSV template and import no more than 500 clients per batch.
   The supported fields are client/trading names, KRA PIN, type, addresses,
   town, industry, notes, payment terms, and one primary contact.
2. Review invalid rows and matches by client name or normalized KRA PIN.
   Existing clients are skipped; this import is create-only and never merges
   or updates existing records.
3. Reconcile the imported count against the approved source. The import does
   not migrate sites, linked quotations/jobs/invoices/payments, client credit
   limits, withholding-tax settings, or logos.
4. Rows are saved individually. If a save error stops a batch, earlier rows may
   already have been created; review the Clients register before retrying.

Client CSV creation is a limited migration aid, not a complete customer-ready
migration. Catalog and open-work batch migration are not available. Do not
promise these as automated migration capabilities; retain an approved
reconciliation record for every import.

## 5. Training and pilot go-live

Before enabling live work:

- Train each role on sign-in, active-company selection, permissions, and the
  agreed workflow.
- Demonstrate quotation approval and acceptance, job hand-offs, delivery
  acknowledgment, invoice/payment records, and correction/escalation paths
  relevant to the pilot.
- Confirm users can distinguish saved business data from print visibility,
  draft data, mock integrations, and independently verified financial events.
- Walk through one representative test record from start to finish.
- Record open issues, owners, workarounds, and the go/no-go decision.

Use the agreed support route. Record issue time, affected workflow, impact,
record reference, workaround, owner, and resolution. Never place passwords,
payment credentials, or unnecessary personal data in support notes.

## 6. Outcome and cost measurement

Define each measure with the pilot company before the pilot starts. Compare
baseline and pilot periods using the same workflow and definitions.

| Measure | Baseline | Pilot | Evidence/source | Notes |
| --- | --- | --- | --- | --- |
| Time to prepare and approve a quotation |  |  |  |  |
| Time from acceptance to active work |  |  |  |  |
| Administrative hours per completed job |  |  |  |  |
| Incomplete or repeated hand-offs per job |  |  |  |  |
| Work-stage delay and delivery exceptions |  |  |  |  |
| Time from completion to invoice |  |  |  |  |
| Collection cycle and overdue balance |  |  |  |  |
| Active users and completed workflows |  |  |  |  |
| Support requests and support hours |  |  |  |  |
| Onboarding hours, hosting, and integration cost |  |  |  |  |
| Renewal intent and next workflow requested |  |  |  |  |

Record the measurement period, excluded cases, sample size, and data owner.
Separate observed results from estimates and customer opinions. A feature being
used is not, by itself, proof of time saved or financial return.

## 7. Customization decision log

For every request, record the problem, affected role, frequency, risk, and
whether it is:

- A supported company setting or template.
- A reusable product change that benefits more than one company.
- A verified third-party integration with an owner and support plan.
- A separately scoped implementation.
- Not supported or deferred.

Do not create a customer-specific code branch or make one company's
terminology, tax assumptions, approval limits, or data visible to another.

## 8. Review, renewal, and offboarding

At the agreed review date:

- Reconcile the outcome table and support/hosting effort.
- Review unresolved incidents, configuration gaps, and migration corrections.
- Ask the company to confirm whether the workflow is useful, what should
  change, and whether it intends to continue under agreed terms.
- Update product positioning only with verified, permissioned evidence.

If the pilot ends, follow the approved offboarding plan: stop access, revoke
sessions, export records in the agreed format, confirm receipt, handle
attachments and retention/deletion obligations, and record completion. Do not
delete or retain customer data outside the agreed policy.

## Pilot closeout record

- Company and authorized contacts:
- Workflow and pilot dates:
- Configuration and migrated data:
- Baseline and pilot results:
- Open incidents and support effort:
- Customer feedback and renewal intent:
- Hosting/integration/implementation cost:
- Data export/deletion status:
- Next decision, owner, and date:
- Evidence storage location and access owner:

Do not mark Phase 11 complete until a company other than Touchline has
completed a real workflow, data separation and recovery gates are approved,
measured outcomes are recorded, and sustainable support effort is evidenced.
