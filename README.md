# TouchDesk

> **YOUR IMAGE . YOUR SUCCESS** — Touchline Branding Ltd's internal business desk, built for real production work.

TouchDesk is the all-in-one operations platform for Touchline Branding Ltd. It manages the full lifecycle of every job — from the first client enquiry all the way through quotation, production, delivery, invoicing, and payment — with every document traceable in one place.

---

## 🚀 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start development server (listens on 0.0.0.0:8080)
npm run dev

# 3. Open in browser
open http://localhost:8080
```

The app boots with a local **PGLite** (Postgres-in-WASM) database and full authentication out of the box — no external services required.

---

## ✨ Feature Overview

### 📋 Quotations
- Create detailed quotations with live price calculations
- Multi-line items with quantity, unit pricing, VAT, and line discounts
- Pricing modes: per piece, per m², letter pricing, linear metre, lump sum, apparel
- Revision history — revise a quote without losing the original
- Templates — save reusable quote layouts (e.g. standard signage packages)
- Tender flag — mark quotes as tender/government work
- Share via link — clients get a branded, mobile-friendly public page to view, comment, and digitally accept the quote
- 1-Tap "Copy Link" with instant clipboard confirmation and haptic feedback
- WhatsApp share — one-tap share with pre-filled message and link
- Acceptance trail — when client accepts online, their name, LPO, and timestamp are recorded
- Status flow: **Draft → Sent → Accepted → Open (Job created)**
- PDF-ready print layout

### 🏷️ Rate Cards & Framework Agreements
- **Master Tariffs** — company-wide catalog rates across Touchline Branding and Signage divisions
- **Client Framework Agreements (SLAs)** — contract-locked, negotiated price schedules per corporate client
- **Volume Tier Break Matrix** — configure tiered discounts (e.g. 10+ pcs, 50+ pcs, 200+ pcs) per item
- **Interactive Pricing Sandbox** — live estimator where staff or clients simulate batch quantities and see active volume tiers applied
- **1-Click "Draft Quotation from Rate Card"** — converts simulated quantities into an official TouchDesk draft quote with locked rates
- **Public Client Rate Card Portal** (`/d/:token`) — secure shareable link where corporate clients explore contracted tariffs and send instant quote requests via WhatsApp
- **Formal Paper Tariff Layout** (`RateCardPaper`) — branded Touchline letterhead, agreement number, validity periods, volume matrices, terms, and corporate seal

### 🏭 Jobs (Production Management)
- **Instant job creation** — create a job directly without a quotation (direct/walk-in jobs)
- **Quote-linked jobs** — open a job from an accepted quotation with one click
- Production pipeline tracker: **Approved → Artwork → Production/Sourcing → Ready → Delivery/Installation → Completed**
- Stage control — move jobs between stages; On Hold and Cancelled supported
- LPO / order reference, deadline, assignee, priority (Normal / High / 🔥 Urgent)
- **Tender / credit job** flag — marks jobs where the client pays after an agreed date
- **Custom payment due date** — set a specific date per job (e.g. 30/60/90 days after delivery) for tender work
- Job notes (internal production instructions)
- Artwork approval tracking — log when artwork is confirmed by the client
- Measurements field for custom fabrication notes
- Full 360° document panel showing all related Job Cards, Delivery Notes, Invoices, and Receipts in one view
- Boss-only financials panel (revenue vs cost vs profit per job)
- Boss-only expense logger (materials, labour, subcontracting costs)
- File attachments per job

### 🛠 Job Cards
- Digital version of the physical Touchline Job Card (replaces the paper duplicate book)
- **Auto-generated serial numbers** (e.g. `JC-1318`) — no manual numbering
- Two modes: **linked to a job** or **standalone** (for repairs and walk-in work)
- Hybrid creation — choose whether to link to an existing job/quote or create standalone
- Line items with descriptions, quantities, and optional pricing
- Pricing mode: **With Prices** (shows KES amounts) or **Technical — No Prices** (workshop copy only)
- Fields: Date, Division (Branding / Signage), Client, Contact phone, Date Work Ready, Repairs/Works description, Company Representative
- **Client signature & company stamp** — clients can sign directly on-screen or via a shared link, plus photograph/upload their official company rubber stamp or seal (which autofits into the certificate)
- After signing, the job card status moves to **Signed** and displays both the digital signature and company stamp
- Status flow: **Draft → In Progress → Work Ready → Signed**
- Share to WhatsApp — sends a public link where the client can view, sign, and send back
- In-platform sign-back — client signs via public link; signature reflects instantly on the platform under "Signed"
- Send via email or PDF download

### 🚚 Delivery Notes
- Raise a delivery note from a job (remaining undelivered lines are pre-filled)
- Or create a standalone delivery note with custom line items
- Partial deliveries supported — only deliver what's ready
- Fields: LPO reference, Invoice number reference, Recipient name, Delivery address, Driver name, Driver phone, Vehicle registration
- **Dispatch panel** — log driver and vehicle details before dispatch
- **Client signature** — recipient signs on-screen or via public link (mobile-friendly)
- Stamps — official company stamp can be added to signed documents
- Goods condition field (Good / Damaged / Partial)
- Status flow: **Draft → Dispatched → Signed → Accepted**
- WhatsApp share — client receives a link to sign and confirm receipt
- In-platform acceptance — when client signs via link, the delivery note updates to Signed/Accepted in TouchDesk automatically
- PDF export and print layout

### 🧾 Invoices
- Raise invoice from a job, quotation, or standalone
- Full invoice or **deposit invoice** (percentage-based, e.g. 50% upfront)
- LPO reference, project title, payment terms (net days based on client profile)
- **Custom due date** — override the default payment terms per invoice
- VAT modes: **Exclusive** (VAT added on top) or **Inclusive** (VAT extracted from price)
- Discount: none, % off, or fixed KES amount
- Withholding tax support (WHT 5% and VAT WHT 2%)
- eTIMS integration — submit to Kenya Revenue Authority's tax system, get control code and QR
- Status: **Draft → Sent → Paid → Overdue** (auto-flagged)
- Void with reason (audit trail preserved)
- Share / send to client via WhatsApp or email
- PDF-ready print layout with all tax details

### 💰 Payments & Receipts
- Record full or partial payments against invoices
- Payment methods: Cash, M-Pesa, Bank Transfer, Cheque, Credit Note
- Auto-generated receipt numbers
- Receipt PDF with payment details and balance remaining
- Multiple payments per invoice (tracks running balance)
- Overpayment detection

### 👥 Clients
- Full client profiles: name, KRA PIN, town, industry, credit limit, payment terms (days)
- Multiple contacts per client (name, title, phone, WhatsApp, email)
- Multiple sites/delivery addresses per client
- WHT configuration per client (WHT 5% and/or VAT WHT 2%)
- Outstanding balance view — total unpaid invoices per client
- Client statement — PDF statement of all transactions for a date range, shareable via WhatsApp
- Flag clients (VIP, Watch, Blacklisted)

### 📦 Product Catalog
- Internal product/service catalog with categories and pricing
- Item photos — upload and view photos directly on catalog items
- Price breaks (volume discounts)
- Default cost price for profit tracking
- VAT category per item (Standard, Zero-rated, Exempt)
- Catalog items auto-populate into quote lines

### 🏪 Suppliers
- Manage supplier profiles
- Record purchases and goods received
- Link purchases to jobs for cost tracking

### 📊 Reports
- Revenue by period, by client, by division
- Outstanding invoices aging report
- Job profitability summary (boss only)
- Payment collection summary

### ✅ Compliance & Documents Vault
- Track compliance documents: KRA Tax Compliance, Business Permit, CR12, insurance, NSSF, NHIF, etc.
- Expiry alerts — documents nearing expiry are highlighted
- Compliance health score
- Upload and store document copies

### ⚙️ Settings
- Company profile: name, logo, address, contacts
- Division logos (Branding and Signage)
- Document number prefixes (quotes, jobs, job cards, deliveries, invoices, receipts)
- Team management — invite teammates, assign roles (Boss / Staff)
- Audit trail — full log of all actions with actor, timestamp, and entity

---

## 🔐 Authentication

TouchDesk ships with four sign-in methods, all working out of the box:

| Method | Description |
|--------|-------------|
| **Google** | One-tap sign-in with Google account |
| **Magic Link** | Passwordless — receive a login link by email |
| **Email & Password** | Standard credentials |
| **Passkey** | WebAuthn / biometric login (Face ID, fingerprint) |

Authentication is always on (`VITE_AUTH_ENABLED=true`). All server functions that touch data are scoped to the authenticated user's company via `authMiddleware` and `context.userId`.

---

## 🌐 Public / Client-Facing Links

TouchDesk generates secure, single-use share tokens for every shareable document. Clients never need an account.

| Document | What the Client Can Do |
|----------|------------------------|
| **Quotation** | View full quote, comment, accept with digital signature |
| **Delivery Note** | View items, sign with name + signature canvas, upload rubber stamp, confirm condition |
| **Job Card** | View job details, inspect specs, sign off + rubber stamp with instant confirmation |
| **Rate Card** | Explore contracted tariffs, simulate volume discounts in the live sandbox, request quotes via WhatsApp |
| **Invoice** | View invoice, download PDF |
| **Statement** | View full account statement |

After a client signs or accepts via the public link, the status updates **live in TouchDesk** — no manual follow-up needed.

### 🔗 Unified 1-Tap "Copy Link" & Direct Sharing
All documents (Quotes, Job Cards, Deliveries, Invoices, Receipts, Statements, Rate Cards) feature:
1. **1-Tap "Copy Link" Button** — copies the direct public URL to clipboard with haptic feedback and toast notification, eliminating redundant dialogs.
2. **Send Dialog** — options for instant WhatsApp pre-formatted messaging and direct email delivery.
Every shareable document has a **Share via WhatsApp** button that:
1. Formats a professional message with the document summary
2. Appends the public link
3. Opens WhatsApp with the message pre-filled

The client clicks the link, signs on their phone, and TouchDesk reflects the signed status immediately.

---

## 🏗 Architecture

TouchDesk is a **modular monolith** — a single deployable unit with clean internal boundaries.

```
src/
├── components/
│   ├── desk.tsx          # All page components (Jobs, Invoices, Clients, etc.)
│   ├── ui.tsx            # Shared UI primitives (Button, Panel, StickyDetailBar, BottomSheet, …)
│   ├── quote-editor.tsx  # Quotation line-item editor
│   ├── send-dialog.tsx   # WhatsApp / email send sheet
│   ├── paper.tsx         # Print-ready document layouts
│   └── signature-canvas.tsx  # Touch/mouse signature pad
├── lib/
│   ├── touchline/
│   │   ├── api.ts        # Server functions (createServerFn) — the API layer
│   │   ├── data.server.ts # All database queries (server-only)
│   │   ├── types.ts      # Shared TypeScript types
│   │   ├── calc.ts       # Pure pricing / VAT calculations
│   │   └── money.ts      # Currency formatting and parsing
│   ├── auth/             # Better Auth integration (Google, magic link, passkey)
│   └── db.ts             # Neon (production) / PGLite (dev) SQL client
├── routes/               # TanStack Router file-based routes
│   ├── jobs/             # /jobs and /jobs/:jobId
│   ├── job-cards/        # /job-cards and /job-cards/:jobCardId
│   ├── invoices/         # /invoices and /invoices/:invoiceId
│   ├── deliveries/       # /deliveries and /deliveries/:deliveryId
│   ├── payments/         # /payments and /payments/:receiptId
│   ├── quotes/           # /quotes and /quotes/:quoteId
│   ├── clients/          # /clients and /clients/:clientId
│   └── d/$token.tsx      # Public document viewer (no auth required)
└── migrations/           # SQL migration files (applied automatically)
```

**Tech stack:**
- **Frontend** — React 19, TanStack Router, TanStack Start, Tailwind CSS v4
- **Backend** — TanStack Start server functions (Node 20)
- **Database** — PGLite (dev, in-memory Postgres WASM) / Neon Postgres (production)
- **Auth** — Better Auth
- **Build** — Vite + Rolldown, deployed via Vercel / Nitro

---

## ⚙️ Configuration

All config lives in `.env` (git-ignored — never committed).

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_AUTH_ENABLED` | Enable authentication | `true` |
| `DATABASE_URL` | Postgres connection string — omit to use PGLite | *(empty = PGLite)* |
| `PORT` | Listening port | `8080` |
| `VITE_COMPANY_NAME` | Company name shown in the UI | `TouchDesk` |

---

## 🗄 Database Migrations

Schema lives in `migrations/*.sql`. Migrations are applied automatically:
- **PGLite** (dev) — applied on every server start, tracked in `_migrations`
- **Neon** (production) — run `npm run db:migrate` or let the deploy hook apply them

```bash
# Apply migrations to production Neon database
DATABASE_URL=your_connection_string npm run db:migrate
```

---

## 🧪 Quality Gates

Before shipping any change:

```bash
npm run typecheck   # TypeScript — zero errors required
npx eslint src      # Lint
npm test            # Unit tests (pricing calc, money formatting)
npm run build       # Production build
sh ./startup.sh     # Dev server smoke test
```

---

## 🖥 UX Conventions

- **Sticky navigation bars** — every detail page has a sticky top bar with a back button, document title, subtitle, and status badge, so you're never stranded deep in a page
- **Close buttons** — all drawers and bottom sheets have a visible ✕ button; Escape key also closes
- **Dismissible notifications** — the "Draft saved" badge in the quote editor dismisses with ✕
- **Toast notifications** — every save/action gives feedback with auto-dismiss and a manual close button
- **Empty states** — every list panel shows a helpful prompt when no documents exist yet, with a direct "add" action
- **Mobile-first** — built for phone screens; navigation tabs, touch-friendly inputs, mobile signature pads

---

## 🏢 Brand

| Token | Value |
|-------|-------|
| Primary colour | `#c4962c` (Touchline Gold) |
| Background | `#1c1914` (Ink) |
| Company | Touchline Branding Ltd |
| Tagline | *YOUR IMAGE . YOUR SUCCESS* |
| Domain | `desk.touchlineltd.co.ke` |
| Divisions | Touchline Branding · Touchline Signage |

---

## 🗺 Roadmap

- [ ] Offline-first mode (service worker + sync queue)
- [ ] In-app notifications for client sign-backs
- [ ] Webhook / callback when client signs via public link (auto-status update)
- [ ] Multi-currency support
- [ ] Automated payment reminders (overdue invoice emails)
- [ ] Mobile app wrapper (PWA installable, already manifest-ready)

---

*TouchDesk is proprietary software built for Touchline Branding Ltd. All rights reserved.*
