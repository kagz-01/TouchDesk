# TouchDesk Recovery Runbook

**Scope:** Touchline's production TouchDesk deployment.
**Status snapshot:** The available operational notes are dated through
2026-12-16 and have not been independently refreshed for this documentation
update. Re-verify live provider and repository settings before relying on
them. Recovery actions are documented, but production backup settings,
retention, responders, and restore capability have not yet been verified. The
user selected Google Drive for daily encrypted off-site dumps on the Free plan
with 30-day retention and reports that the dedicated account is secured and
folder access reviewed; this report has not been independently verified.
Automation files are prepared, but the age key pair, OAuth credentials, GitHub
environment secrets, active schedule, notification route, and restore
capability are still outstanding. The
workflow is published but disabled; its GitHub Actions environment is limited
to `main`; only the non-secret Drive alias is configured, with no credentials
or age recipient. As of 2026-12-16, `main` requires a pull request and one
independent approval; stale approvals are dismissed, approval is required after
the last push, administrators are subject to the rule, and force pushes and
branch deletion are disabled. The designated reviewer's write invitation is
pending acceptance. This repository is public, so the account email and
reviewer identity are intentionally kept out of its files. This runbook does
not evidence a successful production backup or restore. Do not treat the
documented plan or prepared workflow as proof that recoverable backups exist.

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
encrypted off-site dumps and 30-day retention. The user now reports that the
dedicated Drive account is secured and folder access reviewed; this has not
been independently verified. The backup workflow remains disabled and
unconfigured, and no restore process has been demonstrated. The current setup
does not meet the selected recovery targets.

On 2026-12-09 the user reported creating and designating a dedicated Google
account for backups. The user now reports that account security and Drive
folder access are complete, but these have not been independently verified.
Keep the account email in private operational records rather than this public
repository. The backup workflow has since been published to GitHub and
disabled pending credentials. The `touchline-backup` environment exists and
is restricted to `main`. Only the non-secret Drive alias is configured; the
database URL and rclone config secrets, age key pair, and age recipient are
still outstanding. GitHub settings checked on 2026-12-22 confirm the workflow
is manually disabled, no environment secrets are set, and only the
`TOUCHLINE_BACKUP_RCLONE_REMOTE=touchline-drive` variable is configured. As of
2026-12-16, `main` requires a pull request and one independent approval; stale
approvals are dismissed, approval is required after the last push,
administrators are subject to the rule, and force pushes and branch deletion
are disabled. The designated reviewer's write invitation is pending
acceptance.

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
The user-selected path is Free plus daily encrypted dumps to a
Touchline-controlled Google Drive account. The prepared workflow targets a
dedicated `TouchDesk-Production-Backups` folder, runs at 05:29 Nairobi time,
and verifies the encrypted upload before applying 30-day retention. This is
not yet an active backup: it still requires protected credentials, an age key
pair, a monitored schedule, a notification route, and a successful restore
rehearsal. Storage and automation costs
depend on database size and the selected destination; they have not been
estimated. Pro plus independent 30-day dumps remains an alternative, but was
not selected. For a managed-only solution, request Enterprise pricing and
confirm that the recovery targets are contractually supported.

## Approved backup model (not configured)

The user approved daily encrypted off-site dumps and 30-day retention while
remaining on Free, and selected Google Drive on 2026-12-09. Use this operating
model once Touchline provisions and secures the destination:

- Store backups in the Touchline-controlled Google Drive account, in the
  dedicated `TouchDesk-Production-Backups` folder, independent of production
  Supabase. The user reports that account security and folder access have been
  set up; record the verification privately before transferring any production
  dump.
- Create one encrypted database dump every 24 hours at 05:29 Nairobi time.
  The prepared workflow is designed to use `pg_dump` with a supplied
  maintenance connection (not the app's transaction-pooler URL), encrypt
  with age before upload, verify the uploaded encrypted file, then remove
  backups older than 30 days. Preserve older copies during an incident or
  legal hold.
- Encrypt before transfer. Keep encryption keys in the approved secret manager,
  separate from the backup destination; do not put credentials, keys, or dumps
  in this repository, chat, or application logs.
- The user selected the Boss, Admin, and IT support as the responsible roles.
  Record named individuals and their specific duties; require MFA, separate
  accounts, least privilege, and access/audit logs. Configure the GitHub
  Actions `touchline-backup` environment, which allows `main` only. `main`
requires a pull request and one independent approval; stale approvals are
dismissed, approval is required after the last push, administrators are
subject to the rule, and force pushes and branch deletion are disabled. Wait
for the designated reviewer's write invitation to be accepted before
merging reviewed changes. Do not expose backup credentials as
repository-wide secrets. Then set the
  `TOUCHLINE_BACKUP_DATABASE_URL` and `TOUCHLINE_BACKUP_RCLONE_CONFIG`
  environment secrets, plus the `TOUCHLINE_BACKUP_RCLONE_REMOTE` and
  `TOUCHLINE_BACKUP_AGE_RECIPIENT` environment variables. Use a
  maintenance/session-pooler database URL compatible with the production
  PostgreSQL version; never use the app's transaction-pooler URL.
- Send daily success/failure status and missed-run alerts to all three
  responsible roles. The notification route is not configured.
- Before relying on the process, restore a backup to an isolated environment
  and verify the database and attached files. Repeat the restore rehearsal
  quarterly and securely remove temporary recovery copies afterward.

### First-run credential setup

Complete these steps on company-controlled devices and provider consoles. Never
paste credentials, OAuth tokens, database URLs, or private keys into this
repository, issues, chat, or workflow logs.

1. Generate an age key pair on a trusted operations device. Store the private
   identity in the approved secret manager, separate from Google Drive, and
   arrange a controlled recovery copy. Treat loss of the private identity as
   loss of access to every encrypted backup. Only the public recipient belongs
   in the GitHub environment variable `TOUCHLINE_BACKUP_AGE_RECIPIENT`.
2. Configure the dedicated Google Drive remote with rclone on a trusted
   operations device. Its configuration contains an OAuth refresh token; store
   the complete configuration only as the `TOUCHLINE_BACKUP_RCLONE_CONFIG`
   secret in the `touchline-backup` GitHub environment.
3. Add `TOUCHLINE_BACKUP_DATABASE_URL` as an environment secret using the
   approved maintenance/session-pooler connection compatible with the
   production PostgreSQL version. Do not use the application's transaction
   pooler URL. Keep `TOUCHLINE_BACKUP_RCLONE_REMOTE=touchline-drive` as an
   environment variable; do not make secrets repository-wide.
4. Confirm the environment allows only the intended protected branch and that
   its required reviewers and access restrictions are current. Then enable the
   workflow and manually dispatch one run. Check the workflow result and the
   Drive folder for the expected encrypted `.dump.age` file. Do not treat a
   successful upload/checksum as proof that the backup can be restored.
5. Perform and record an isolated restore rehearsal before relying on the
   backup schedule or calling Phase 1 complete. Keep the age private identity
   available to the authorized recovery operator without storing it beside the
   backups.

Recommended accountability (people still need to be named): the Boss owns
business approval and recovery go/no-go; the Admin coordinates operational
monitoring and incident communications; IT support maintains the workflow,
encryption, and restore rehearsals. Agree backups and recovery decisions
jointly, and do not share accounts or encryption private keys.

TouchDesk currently stores uploaded file contents in the PostgreSQL `files`
table (`data_base64`), so database backups include those application
attachments. Reassess this if files move to Supabase Storage or another object
store, since Supabase database backups do not include Storage object contents.

The user selected Google Drive as the backup provider. A specific
Touchline-owned account, destination access configuration, credentials,
notifications, and any paid upgrade or add-on still require Touchline owner
approval. No plan, backup setting, or external destination has been changed.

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

## Suspected cross-company data exposure

1. Treat any record, attachment, report, public link, or mutation appearing in
   the wrong company as a security incident. Record the time, affected
   companies, user roles, record types, and observed behavior without copying
   customer content or secrets into a public issue or chat.
2. Notify the incident lead and authorized database operator immediately.
   Restrict affected access or public links through approved controls; do not
   improvise database edits or switch tenant database mappings.
3. Preserve relevant audit, application, and deployment evidence. Identify
   whether the issue involves the control-plane company mapping, active
   membership, tenant database routing, a public-link lookup, or a specific
   data operation.
4. The incident lead coordinates investigation, any required customer
   communication, and advice from the appropriate privacy/security
   professionals. Do not resume affected cross-company operations until the
   cause is fixed and the relevant authorized/denied paths are verified.
5. Record affected records, corrective actions, notification decisions, and
   follow-up tests in the approved private incident record.

## Release verification and rollback

Run `npm run release:check` before production deployment. This verifies
TypeScript, ESLint, the complete test suite, and the production build.

Before release, record the commit, Vercel deployment target, migration plan,
and the database schema already available. After release, verify `/api/health`,
staff sign-in and role access, plus representative client, quotation, job,
delivery, invoice, payment, and attachment workflows on desktop and mobile.

Preserve the last known-compatible Vercel deployment and do not reverse SQL
migrations ad hoc. Restore an application deployment only if its database
compatibility is confirmed. Otherwise keep the faulty release blocked and
prepare a forward fix or rehearsed database recovery.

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
  who can access backups. Google Drive and shared responsibility across the
  Boss, Admin, and IT support roles were selected, and the user reports the
  dedicated account has been created. Verify account security, folder access,
  automation credentials, named operators, access restrictions, and alerts.
  The workflow is published but disabled; its environment is `main`-only with
  only the non-secret Drive alias configured; credentials and the age recipient
  remain unset. The reviewer write invitation is pending acceptance. Enter
  credentials only after account security and folder access are verified.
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
