# TouchDesk Ops

**A connected operations platform for managing customers, work, documents, and
payments.**

TouchDesk Ops is the proposed commercial positioning for TouchDesk: a
company-configurable workspace for businesses that quote work, coordinate its
completion, deliver goods or services, and collect payment. It connects
customer records, quotations, jobs, delivery evidence, invoices, and payment
history so staff can follow work through the business instead of relying on
disconnected files and conversations.

The application in this repository has substantial working features, but it
began as a single-company deployment. **It is not yet ready to host unrelated
companies as a commercial multi-tenant SaaS service.** The current limitations
and release blockers are listed below and tracked in
[COMMERCIALIZATION_ANALYSIS.md](./COMMERCIALIZATION_ANALYSIS.md), which
contains the consolidated product, commercial, and feature-by-feature plan.

## What TouchDesk does

### Customers and commercial records

- Keep client profiles, multiple contacts, delivery locations, payment terms,
  credit limits, tax details, and account flags.
- Review a client's quotes, jobs, invoices, payments, outstanding balance, and
  transaction statement from the related records.
- Store suppliers and purchases, including purchases associated with a job.

### Quotations and pricing

- Create detailed quotations with multiple lines, quantities, units,
  measurements, VAT categories, discounts, setup fees, and optional items.
- Use supported pricing modes for piece, area, letter, linear, lump-sum, and
  apparel calculations.
- Create revisions, duplicate quotations, save templates, and track quote
  status and acceptance information.
- Maintain a product/service catalog, price breaks, client-specific rate cards,
  volume tiers, and negotiated pricing.
- Import supported pricing data, then export or print supported company
  documents and reports.
- Turn an accepted quotation into a job or invoice.

### Jobs and work documents

- Create a job from an accepted quotation or directly.
- Track a job's stage, priority, deadline, assignee, internal notes, and
  selected costs and expenses.
- Create job cards linked to jobs or as standalone work documents.
- Create delivery notes from jobs, support partial delivery, record dispatch
  details, and capture recipient signature and goods condition.
- View related job cards, deliveries, invoices, receipts, and costs together
  from job details.

### Invoices and payments

- Create invoices from quotations, jobs, or directly; support deposit and
  progress invoices.
- Apply supported VAT modes, discounts, payment terms, and due dates.
- Record full or partial payments, generate receipts, track balances, and
  identify overpayments.
- Create credit notes and preserve a reason when voiding a receipt or invoice.
- Review invoice aging, customer statements, payment collection, and selected
  financial summaries.

### Reports and administration

- Review revenue, collections, outstanding balances, invoice aging, client
  activity, supplier spend, job profitability, and audit activity.
- Export supported report views as CSV and generate document print/PDF or DOCX
  outputs where available.
- Store compliance documents and expiry dates.
- Configure company details, supported tax and payment settings, default
  terms, deposit percentage, document number prefixes, and logos.
- Manage team access with the current `boss`, `admin`, and `viewer` roles.

## Typical operating flow

1. **Set up a client** with contacts, sites, account details, and payment terms.
2. **Prepare a quotation** using catalog items, agreed prices, and terms.
3. **Record acceptance** and open the work as a job, or create a direct job
   where appropriate.
4. **Coordinate the work** using its stage, deadline, priority, assignee,
   notes, and job card.
5. **Record delivery** with a delivery note and customer sign-off when needed.
6. **Invoice and collect** using invoices, partial payments, receipts, and
   balance tracking.
7. **Review performance** through reports, aging, costs, and the audit log.

## Customer-facing documents

Selected quotations, job cards, delivery notes, invoices, receipts, rate cards,
and statements can be shared through tokenized public links. Depending on the
document, the recipient can view it, download or print it, accept or sign it,
and provide delivery confirmation without creating an application account.
When a supported public action is completed, the related record is updated in
TouchDesk.

Staff can copy a link, open a pre-filled WhatsApp message, or send supported
documents by email. WhatsApp sharing hands the message to WhatsApp; it is not a
payment or delivery integration. Document-link expiry, revocation, and
forwarding behavior should be confirmed as part of the commercial security
review.

The web app includes an install-oriented PWA experience and mobile-friendly
signatures. It is not a native iOS or Android application, and its limited
offline action queue should not be treated as full offline operation.

## Current product boundaries

TouchDesk is an operations and job-management application with invoicing and
payment tracking. It is **not currently a full accounting package**: the
repository does not establish a general ledger, bank reconciliation, payroll,
or a complete accounting close process. It also does not yet provide a complete
inventory-control system or subscription billing for SaaS customers.

Important current limitations:

- The database schema enforces a single company. A user can only have one
  company membership. Multi-company isolation and provisioning must be
  implemented and tested before serving unrelated companies.
- Existing company memberships are retained; accounts without an existing
  membership must be on the company's email allow-list before receiving access.
- The designated owner email is required to initialize an empty workspace.
  Bootstrap sample records are limited to non-production environments.
- Company configuration exists, but workflow stages, divisions, document
  fields, currency, and tax assumptions are not yet a general no-code
  customization system.
- KES, Kenyan tax fields, and Nairobi date handling are present. Multi-currency
  and multi-jurisdiction support are not complete.
- The eTIMS adapter is mock-only; live eTIMS submission is not connected.
- M-Pesa reference matching is mock-only and does not verify a payment with
  Safaricom. Payment entry is not equivalent to a confirmed payment.
- Offline behavior is limited to replaying selected queued actions, currently
  delivery signatures and expenses. It is not full offline access or editing.
- Automated overdue-payment reminders and some client sign-back notification
  behavior remain roadmap work.
- Production uses Supabase PostgreSQL through its transaction pooler. Vercel
  deployments require `DATABASE_URL`; a missing or unreachable database now
  fails visibly instead of switching to temporary storage.

Do not represent mock integrations, planned features, or customer-specific
development as currently available standard functionality.

## Commercial direction

The intended product direction is a shared operational core that can be
configured for different companies, with reusable workflow setups where
customers have common needs. Company setup may include supported profile,
document, pricing, team, and workflow options. Requirements beyond the current
configuration should be scoped as product improvements or paid implementation
work rather than promised as self-service features.

Potential commercial model:

- recurring company subscription for platform access;
- one-time onboarding, data migration, configuration, and training;
- separately scoped integrations or customer-specific improvements.

Validate packaging and prices with pilots. The codebase does not establish
market demand, customer savings, or a proven price.

The internal first-customer backlog is in
[TOUCHLINE_IMPLEMENTATION_TODO.md](./TOUCHLINE_IMPLEMENTATION_TODO.md). It
focuses on validating and improving Touchline's branding and signage
operations, then preparing reusable company configuration for later customers.

## Operating documentation

- [TouchDesk Operating Procedures](./TOUCHLINE_OPERATING_PROCEDURES.md) covers
  staff onboarding/offboarding, customer and document corrections, revisions,
  payment and delivery exceptions, outage handling, support routing, and
  release checks.
- [TouchDesk Recovery Runbook](./TOUCHLINE_RECOVERY_RUNBOOK.md) covers production
  recovery, database and account incidents, faulty releases, and rollback.

## Architecture

TouchDesk is a TypeScript modular monolith: one web application with server
functions, a relational data layer, and shared UI/document components.

```text
src/
├── components/             # Application UI, forms, document layouts, sharing
├── lib/                    # Authentication, data access, domain logic, database
└── routes/                 # File-based pages and server routes

migrations/                 # PostgreSQL schema migrations
scripts/                    # Migration, environment, preview, and QA tooling
```

### Main technologies

- React 19, TypeScript, TanStack Router, and TanStack Start.
- Vite and Tailwind CSS.
- Better Auth for sessions and sign-in.
- PostgreSQL for an external database; PGLite for the local embedded fallback.
- Kysely dialect integration for Better Auth on PGLite.
- Node.js server runtime and Vercel/Nitro build configuration.

### Data and application flow

1. The browser renders route components and calls typed TanStack server
   functions.
2. Authenticated server functions use `authMiddleware` to resolve the signed-in
   user from the server-verified session.
3. The data layer resolves that user's company membership and applies
   company-scoped database queries.
4. Database schema changes are defined in `migrations/*.sql`; PGLite applies
   them at startup and the deploy migrator applies pending migrations to an
   external database.

This describes the current single-company implementation. It is not evidence
that independent commercial tenants are isolated; multi-company isolation is
an explicit launch blocker.

## Local development

### Requirements

- Node.js and npm compatible with the project's installed dependencies.
- Git.

### Start the application

```bash
npm install
npm run dev
```

The Vite development server is configured to bind on `0.0.0.0` at port `8080`.
With no external database configured, the application initializes PGLite and
applies migrations. PGLite is in-memory: its data is for local development and
is lost when the server process restarts.

The repository also includes `startup.sh` for the workspace preview startup
contract. It starts the application using `npm run dev`.

### Environment configuration

Use `.env.example` as a reference for variable names and provider setup. Never
commit `.env`, real credentials, API keys, or database URLs.

| Variable | Purpose | Notes |
|---|---|---|
| `DATABASE_URL` | Supabase PostgreSQL transaction-pooler connection used by the server and migrator | Required on Vercel; omit only for local PGLite development |
| `VITE_AUTH_ENABLED` | Explicit auth switch | Auth is enabled unless set to `false`. Do not disable auth against a real database |
| `BETTER_AUTH_URL` | Public origin used by Better Auth | Set to the deployed app's canonical HTTPS origin |
| `BETTER_AUTH_SECRET` | Session/token signing secret | Generate and keep secret; never commit |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google sign-in | Google sign-in is available only when credentials are configured |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Magic-link, password-reset, and document email delivery | Use a verified sending identity for production |
| `TOUCHDESK_CONTACT_EMAIL` | Default TouchDesk reply-to and document email contact | Configure privately per environment; leave empty to use the Touchline business contact |
| `TOUCHLINE_OWNER_EMAIL` | Designated owner identity | Configure privately per environment; used to bootstrap an empty workspace; new staff accounts still need to be allow-listed by the boss |

Email/password reset, magic-link, and passkey flows are implemented. Google
sign-in requires OAuth credentials; magic links, password recovery, and
document emails require working email delivery. Sessions have a 12-hour
server-enforced maximum; the workspace also signs out after its configured
inactivity period. Verify all intended methods in the target environment.

### Database behavior and migrations

- Without `DATABASE_URL`, the server uses an embedded, in-memory PGLite
  database. This is for local development and disposable preview data only;
  Vercel deployments refuse to start using it.
- With `DATABASE_URL`, the server connects to Supabase PostgreSQL via the Node
  `pg` driver and the Supabase transaction pooler. Connection failure is
  surfaced to the request; it never falls back to PGLite.
- Schema changes belong in `migrations/*.sql`.
- PGLite applies migrations during startup. `npm run db:migrate` applies
  pending migrations to the external database.
- `npm run build` runs the production build and then the migration command.
  The migrator can read `DATABASE_URL` from the process environment or `.env`;
  verify the target database before running a build/migration in a real
  environment.
- `.env.example`, the database module, migrations, and project instructions
  all use Supabase PostgreSQL as the production database. Use the transaction
  pooler URL for the app; reserve the direct connection URL for supported
  maintenance tasks.

## Quality checks

Run the relevant checks before shipping a code change:

```bash
npm run check:auth
npm run typecheck
npx eslint src
npm test
npm run build
```

The test command runs script-level tests and focused tests for pricing/money
calculations and import parsing. Browser smoke tooling is available at
`scripts/browser-smoke.mjs`. For the development smoke check, start the app
with `sh ./startup.sh` and run `node scripts/browser-smoke.mjs`. Current
automated tests do not establish end-to-end commercial tenant isolation or
cover every business workflow; those tests are part of the commercialization
roadmap.

## Commercial-readiness roadmap

The recommended implementation order is:

1. Company isolation and membership model.
2. Safe company creation, invitations, and role permissions.
3. Durable production database behavior, backups, and tested recovery.
4. Reusable company configuration and onboarding.
5. Configurable workflows, roles, and document templates.
6. End-to-end quote-to-work lifecycle quality and notifications.
7. Delivery/mobile/offline reliability.
8. Invoice/payment workflow and accounting boundaries.
9. Verified external tax/payment integrations where required.
10. Customer-validated scheduling, inventory, and reporting improvements.
11. Subscription administration, customer support, and service operations.
12. Regression, accessibility, performance, privacy, and security launch gates.

The product assessment, company value proposition, SaaS strategy, and
feature-by-feature roadmap are maintained together in
[COMMERCIALIZATION_ANALYSIS.md](./COMMERCIALIZATION_ANALYSIS.md).

## Product status

TouchDesk has a strong operational feature base and can support internal
workflow evaluation. It should not yet be represented as a production-ready,
multi-company SaaS product. The first release gate is to support multiple
independent company workspaces safely, with controlled onboarding and durable
data storage. Subsequent improvements should be prioritized through customer
discovery and delivered one feature at a time with tested acceptance criteria.
