# TouchDesk Recovery Runbook

**Scope:** Touchline's production TouchDesk deployment.
**Status:** Recovery actions are documented, but production backup settings,
retention, responders, and restore capability have not yet been verified. The
user approved daily encrypted off-site dumps on the Free plan with 30-day
retention, but no destination or schedule has been configured. Do not treat
this runbook as evidence that a recoverable backup exists.

## Recovery objectives

The user selected these planning targets:

- **Maximum data loss (RPO):** 24 hours.
- **Backup retention:** 30 days.
- **Essential service recovery (RTO):** within one business day.

The database operator must confirm that the production Supabase plan and
configured backups meet these targets. They are not verified service
guarantees until a restore rehearsal demonstrates them.

## Current production backup status

The Supabase dashboard was inspected on 2026-12-07. The organization is on the
Free plan, and the scheduled-backups page reports no backups. No plan or backup
setting was changed. On 2026-12-07 the user selected the Free plan with daily
encrypted off-site dumps and 30-day retention. That approves the direction
only: no company-controlled destination, automation, credentials, or restore
process has been configured. The current setup does not meet the selected
recovery targets.

### Options reviewed

Supabase's published [pricing](https://supabase.com/pricing) and
[backup documentation](https://supabase.com/docs/guides/platform/backups) were
reviewed on 2026-12-07:

| Option | Published backup coverage and price | Fit for TouchDesk's targets |
| --- | --- | --- |
| Free | No managed backups; Supabase recommends regular CLI database dumps and off-site storage. | Could meet 24-hour RPO and 30-day retention with a monitored daily backup process and an approved independent destination. Destination, automation, and restore operations have additional costs and owner responsibilities. |
| Pro | From USD 25/month; daily backups retained 7 days. The base plan includes a Micro compute credit; usage beyond included quotas may cost extra. | Does not meet 30-day retention by itself. Could be paired with independent 30-day off-site dumps. |
| Team | From USD 599/month; daily backups retained 14 days. | Does not meet 30-day retention by itself. |
| Enterprise | Custom pricing; daily backups retained up to 30 days. | The published managed-backup tier that matches 30-day retention; obtain a quote and confirm recovery objectives and restore support. |
| PITR add-on | USD 100/month per 7 days of retention; 28 days is approximately USD 400/month, in addition to the plan. Supabase documents an approximately two-minute RPO. | Better RPO, but the published 28-day maximum is short of the 30-day target. It replaces daily backups while enabled. |

Supabase recommends `supabase db dump` with off-site storage for Free projects.
The user-selected path is Free plus automated daily encrypted dumps to a
Touchline-controlled destination. It still requires a monitored schedule,
protected credentials, a 30-day retention policy, and a successful restore
rehearsal. Storage and automation costs depend on database size and the
selected destination; they have not been estimated. Pro plus independent
30-day dumps remains an alternative, but was not selected. For a managed-only
solution, request Enterprise pricing and confirm that the recovery targets
are contractually supported.

## Approved backup model (not configured)

The user approved daily encrypted off-site dumps and 30-day retention while
remaining on Free. Use this operating model once Touchline has selected and
provisioned the destination:

- Store backups in a Touchline-controlled destination that is independent of
  the production Supabase project. Do not transfer a production dump until
  that destination and its access controls are confirmed.
- Create one encrypted database dump every 24 hours, during a low-traffic
  window. Retain the latest 30 daily recovery points and remove older points
  automatically, except while an incident or legal hold requires preservation.
- Encrypt before transfer. Keep encryption keys in the approved secret manager,
  separate from the backup destination; do not put credentials, keys, or dumps
  in this repository, chat, or application logs.
- Limit access to the Boss and one named database operator; require MFA and
  retain access/audit logs. Send daily success/failure status to both
  operational owners, with an explicit alert for a missed or invalid backup.
- Before relying on the process, restore a backup to an isolated environment
  and verify the database and attached files. Repeat the restore rehearsal
  quarterly and securely remove temporary recovery copies afterward.

Recommended accountability (people still need to be named): the Boss owns
business approval, retention, access, and recovery go/no-go; the database
operator owns the schedule, monitoring, encryption workflow, and restore
rehearsals. Do not assume one role is assigned just because the user reports
that the Boss currently covers all functions.

TouchDesk currently stores uploaded file contents in the PostgreSQL `files`
table (`data_base64`), so database backups include those application
attachments. Reassess this if files move to Supabase Storage or another object
store, since Supabase database backups do not include Storage object contents.

The user approved daily encrypted dumps as the backup approach. A specific
provider/account, destination access configuration, and any paid upgrade or
add-on still require Touchline owner approval. No plan, backup setting, or
external destination has been changed.

## Service map

- The application is deployed on Vercel.
- Production application data is stored in Supabase PostgreSQL. The app uses
  `DATABASE_URL` with the transaction pooler; `DIRECT_DATABASE_URL` is reserved
  for maintenance operations.
- Production deployments require `DATABASE_URL`. The app must not be switched
  to local PGLite or reseeded as a database-outage workaround.
- `GET /api/health` checks application-to-database connectivity. A healthy
  response reports `status: healthy` and `database: connected`.
- Vercel builds apply pending SQL migrations before a deployment is considered
  successful. Each migration is recorded in `_migrations`; a migration
  failure must be investigated before retrying or rolling back the app.

## Incident roles

Assign named people in the production operations record before launch:

- **Incident lead:** coordinates the response and communications.
- **Database operator:** authorized Supabase project owner who handles backup
  inspection and restores.
- **Release operator:** authorized Vercel owner who handles deployments and
  production environment variables.

Do not put names, credentials, connection strings, recovery codes, or backup
exports in this repository.

## Database outage

1. The incident lead records the time, affected workflows, and user impact.
2. The release operator checks `GET /api/health` and the Vercel deployment
   logs. The database operator checks Supabase project health and connection
   pooler status.
3. Confirm that the production `DATABASE_URL` refers to the intended Supabase
   project. Inspect or change it only through the approved secret manager;
   never copy its value into logs, tickets, or chat.
4. Do not point production at PGLite, reseed the database, or repeatedly
   redeploy while the cause is unknown.
5. After the database operator restores connectivity, confirm `/api/health`
   returns healthy, then verify sign-in and representative quotations, jobs,
   invoices, payments, and attachments before closing the incident.

## Accidental deletion or data corruption

1. The incident lead records the affected records, discovery time, and
   suspected change. Preserve relevant deployment and database audit records.
2. Restrict further writes using the approved hosting or database controls.
   If a safe write-stop procedure has not been agreed, escalate to the
   database operator rather than improvising a production change.
3. The database operator confirms the last known-good recovery point and
   provider-supported restore method. Restore to an isolated database or
   recovery branch first when the provider supports it; do not overwrite
   production before validating the recovery.
4. Validate record counts and representative business records, including
   attached files and authentication data, against the incident scope.
5. The incident lead approves the recovery plan. The release operator changes
   production database configuration only through the approved secret manager
   and schedules any required user downtime.
6. Confirm database health, sign-in, and core workflows after recovery. Record
   the recovery point, data loss window, validation performed, and follow-up
   actions.

## Suspected account or credential compromise

1. The incident lead records the account, systems, and suspected exposure
   window without copying secret material into the incident record.
2. If the application is available, a Boss removes or disables the affected
   staff member through team management so active sessions are revoked.
   Escalate immediately if the compromised account is the designated owner.
3. The relevant service owners revoke affected sessions and rotate credentials
   through their provider consoles and approved secret manager. Coordinate
   database, authentication, OAuth, email, and deployment credential changes
   to avoid accidental service lockout.
4. Review available access and deployment records, restore the intended owner
   access, and verify sign-in and company data access before closing.

## Failed or faulty release

1. The release operator records the deployment and migration identifiers and
   checks the Vercel build logs.
2. If a database migration fails, the build must remain failed. Investigate
   the migration and database state before retrying; do not mark the release
   successful by bypassing migrations.
3. For an application-only regression, restore the prior Vercel deployment
   only after checking that it is compatible with the database schema already
   applied. Do not run ad hoc or destructive reverse SQL migrations.
4. If the schema is not compatible with the prior app, keep the deployment
   blocked and agree a forward fix or a separately rehearsed database
   recovery with the database operator.
5. Verify `/api/health`, authentication, and representative business
   workflows after the corrective deployment.

## Readiness gaps to close

Before calling recovery operational, the Touchline owner and service owners
must record and verify:

- The production backup method, schedule, retention period, encryption, and
  who can access backups. The user approved the method and retention target;
  destination, automation, and named operators remain to be set up.
- The named incident lead, database operator, and release operator, with an
  escalation route.
- Monitoring and alert ownership for database connectivity and failed
  deployments.
- A restore rehearsal using a production-like backup, with evidence that
  quotations, jobs, invoices, payments, attachments, and authentication data
  were recovered.
- Confirmation that the selected recovery objectives are supported and met,
  and the date of the next rehearsal.

Until these items are recorded and the restore rehearsal succeeds, backups
and recovery remain a production launch blocker.
