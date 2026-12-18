# TouchDesk Operating Procedures

**Scope:** Operational procedures for Touchline's workspace only. TouchDesk
has technical multi-company routing and membership foundations, but this
document is not an onboarding or support procedure for other companies.

These procedures complement the in-app Operations Guide and the recovery
runbook. Named staff owners and private contact details must be maintained in
Touchline's approved internal operations record, not in this public repository.

## New staff

1. The Boss confirms the person's name, work email, role, and start date.
2. Add the work email under Team & Access and assign the lowest role that can
   perform the person's approved duties.
3. Confirm the person's sign-in, active company, permitted screens, and ability
   to view or edit the records assigned to their role.
4. Show the person the Operations Guide and the job/quotation/delivery/payment
   procedures relevant to their role.
5. For someone who is leaving or changing duties, remove or change access
   immediately and revoke active sessions.

## Document sign-off and customer acceptance

1. In a supported quotation, invoice, delivery note, or job card, use the
   shared **Document sign-off** section to enter the prepared-by and
   approved-by display names. Enter names only when the corresponding person
   has actually prepared or approved the document under Touchline's process.
2. In print options, choose whether those sign-off fields appear on the
   output. Print visibility controls presentation; it does not create,
   authorize, or verify an approval.
3. Keep internal sign-off separate from customer acceptance. For quotations
   and eligible client rate agreements, use the customer-facing acceptance
   flow and review any submitted signature or optional stamp on the document.
4. For deliveries, capture the recipient's acknowledgment on the delivery
   workflow when appropriate. Do not treat a prepared-by/approved-by name as
   customer acceptance or delivery evidence.
5. If the wrong signatory or acceptance is recorded, preserve the original
   document history and follow the correction procedure. Do not silently
   replace a signed or accepted record.

## Customer or document correction

1. Stop after identifying the wrong or disputed field.
2. Check the source record, relevant public link, and audit history.
3. Use a revision or correction flow rather than silently changing an approved,
   accepted, issued, signed, or paid record.
4. Preserve the original document and record the reason for the correction.
5. Notify only the contacts who need the corrected document and send the
   latest active public link when a replacement link is issued.

## Quotation revision

1. Confirm whether the customer approved or accepted the existing quotation.
2. Create a revision for changed scope, price, terms, quantity, or validity.
3. Keep the prior revision traceable. Do not downgrade an approved/accepted
   quotation to unlock editing.
4. Obtain internal approval and record customer acceptance for the revised
   terms before opening or changing work.

## Payment correction

1. Verify the amount and source against the bank, M-Pesa, or customer record.
2. Confirm whether the payment was recorded against the correct invoice and
   whether it was independently verified.
3. Use the normal correction or voiding process. Do not edit an invoice or
   receipt merely to make a balance appear correct.
4. Preserve a correction reason and affected receipt/payment references.
5. Reconcile the client balance and retain proof of the independent verification.

## Finance setup and collections

1. The Boss or finance owner defines when each customer or tender uses a
   deposit, milestone, partial delivery, completed-work, proforma, or full
   invoice. TouchDesk supports those document kinds; it does not infer the
   customer agreement.
2. The accountant reviews VAT mode, withholding fields, credit-note limits,
   invoice numbering, client KRA PIN requirements, required invoice fields,
   and accounting export fields before the policy is adopted.
3. Live eTIMS remains disabled until the accountant confirms the current
   KRA/provider requirement and an approved end-to-end test passes. Mock/off
   mode must not be represented as a government submission.
4. Record M-Pesa, bank, cheque, and cash payments with the real received date
   and a traceable reference. “Recorded” does not mean independently
   verified; a finance reviewer adds the verification reference after checking
   the source statement or received message.
5. For a misallocated or duplicate payment, preserve the original record,
   use the documented void/correction workflow, and reconcile the client
   balance. Do not silently edit an issued invoice or payment.
6. Overdue invoice alarms and aging reports are internal prompts, not automated
   customer reminders. Any external reminder requires an approved recipient,
   message, escalation schedule, opt-out process, and audit record.
   Staff may opt in to generic device notifications under Settings >
   Notifications. Existing dashboard reminders are checked only while
   TouchDesk is open; they do not send customer messages. When background push
   is configured and a Boss/Admin has enabled it on a
   device, TouchDesk sends a generic alert for accepted delivery notes,
   recorded or verified payments, purchase orders marked received, completed
   jobs, and accepted quotations. Recipients are restricted to Boss/Admin
   members and subscriptions in the same company; each user controls alert
   categories in Settings.
7. Background push requires stable `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
   `VAPID_SUBJECT`, and `CRON_SECRET` values in the production environment.
   The production dispatcher runs every five minutes through the repository's
   scheduled workflow; add the same `CRON_SECRET` as a GitHub Actions secret.
   It must be at least 32 characters. Generate the VAPID pair once, keep the
   private key and cron secret out of source control, and do not rotate the
   VAPID pair without re-subscribing devices. Local `.env` settings do not
   configure production.
8. Use TouchDesk for operational invoice/payment tracking and exports. It is
   not a complete general ledger; the approved accountant process remains the
   source of financial close and statutory reporting.

## Delivery or installation exception

1. Keep the original delivery record and mark the actual lifecycle state.
2. Record the driver, recipient, goods condition, inaccessible item, damage,
   missing scope, or failed installation in the relevant fields and notes.
3. Schedule a return visit or follow-up and assign a responsible owner.
4. Keep uncompleted quantities visible. Do not close the job or mark the full
   quantity delivered before the remaining work is complete.
5. Capture customer acknowledgment where appropriate and retain supporting
   photos or notes.

## System outage

1. Stop retries that could create duplicate records.
2. Record the discovery time, affected staff, workflows, and whether the
   problem is sign-in, network, application, or database related.
3. Use only the approved recovery runbook and escalation channel.
4. After service returns, verify sign-in, core records, and any queued or
   retried actions before continuing normal work.
5. Reconcile any changes made during the outage and record the final go/no-go
   decision.

## Staff feedback and support

Recommended support routing:

- **Primary support owner:** the designated Boss or delegated Admin.
- **Technical owner:** IT support or the authorized release operator.
- **Feedback channel:** the Touchline-approved internal channel that is
  monitored during working hours.
- **Urgency:** security, suspected account compromise, database outage, wrong
  financial data, or lost public access should be escalated immediately.

The operational owner must record names and private contact details outside
this repository. Feedback should include the staff role, screen, record type,
time observed, and browser/device; never include passwords or private database
credentials.

## Release checklist

Before a production release:

1. Run `npm run release:check`.
2. Review the diff and migration plan.
3. Verify the production database and environment are available.
4. Use real read-only examples to verify client, quotation, job, delivery,
   invoice, payment, and attachment views.
5. Record the deployment and migration identifiers.
6. Do not release if the migration, auth, typecheck, tests, or build is failing.

After a production release:

1. Check `/api/health`.
2. Verify sign-in and representative authorized/denied role paths.
3. Verify one complete quotation-to-job/delivery/invoice workflow.
4. Verify desktop and mobile public/document and staff pages.
5. Record the result and rollback decision. If a compatibility issue appears,
   follow `TOUCHLINE_RECOVERY_RUNBOOK.md` before making ad hoc database changes.
