# TouchDesk 📋

**One platform, endless brands.**

TouchDesk is an internal desk‑app for quotations, jobs, invoices, payments, deliveries and client management. Built for Touchline Branding Ltd, it ships as a fully‑featured, white‑label‑ready SaaS that any company can instantly brand and run.

---

## Quick Start (Run in <5 min)

```bash
# 1️⃣ Ensure dependencies (Node 20+, pnpm, etc.) are installed
npm install

# 2️⃣ Start the development server (listens on 0.0.0.0:8080 as required)
npm run dev

# 3️⃣ Open your browser
open http://localhost:8080
```

The app boots with authentication (`VITE_AUTH_ENABLED=true`) and a local **PGLite** database out‑of‑the‑box. Switch to a real Postgres instance by setting `DATABASE_URL`.

---

## Core Features

- **Quotations & Jobs** – Build quotes with live‑price calculations, convert to jobs, track progress.
- **Catalog with Images** – Add products, upload photos, and see thumbnails instantly.
- **Suppliers & Purchases** – Manage supplier orders, receive goods, and link to invoices.
- **Clients & Payments** – Secure client portal, multiple payment methods, automatic receipt generation.
- **Safe‑Deletion UI** – Delete any entity with impact warnings and confirmation dialogs.
- **Multi‑Tenant Branding** – Set `COMPANY_NAME`, `BRAND_COLOR`, and logo per deployment – no code changes required.
- **Auth‑First** – Google, magic‑link, email/password, passkey – all out‑of‑the‑box.
- **Extensible API** – Full REST/GraphQL‑ready endpoints for integration with ERP, CRM or mobile apps.

---

## Configuration (Tailor to Your Business)

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_AUTH_ENABLED` | Turn authentication on/off | `true` |
| `DATABASE_URL` | Connection string for Postgres (fallback to PGLite) | *empty* (uses local file) |
| `COMPANY_NAME` | Displayed brand name in the UI | `TouchDesk` |
| `BRAND_COLOR` | Primary brand colour (hex) | `#c4962c` |
| `PORT` | Server port (overridden by env) | `8080` |

All variables live in the `.env` file (git‑ignored). Changing them takes effect after a server restart (`./startup.sh`).

---

## Architecture Overview

TouchDesk follows a **modular monolith** pattern:

- **Frontend** – Next.js 13 with React, Tailwind v4, and TypeScript.
- **Backend** – Node 20 API layer (Express‑style) with PGLite for local dev and Supabase/Postgres for production.
- **Auth Middleware** – `authMiddleware` scopes all server‑functions by `context.userId`.
- **Deployment** – Works on Vercel, Netlify, Railway or any Docker/Kubernetes host.

For a deeper dive see the (coming soon) `docs/architecture.md`.

---

## API & Extension Points

The public API is documented in `docs/api.md`. Highlights:

- **CRUD** endpoints for clients, suppliers, catalog items, quotes, jobs, invoices.
- **Webhooks** – Hook into quote‑creation, payment‑completion, job‑status change.
- **Plugin System** – Add custom business logic via the built‑in **MCP** server framework.

---

## Security & Compliance

- **Zero‑trust auth** – All routes protected by `authMiddleware`.
- **Data isolation** – Multi‑tenant data lives in separate schemas when using Supabase.
- **HTTPS** – Enforced in production builds.
- **GDPR‑ready** – Easy export/delete of client data via admin UI.

---

## Pricing & Usage Model

TouchDesk is offered under a **per‑company SaaS licence**. The open‑source repo is free to self‑host; commercial hosting packages include:

- Fully managed cloud deployment
- SLA‑backed uptime
- Custom branding and feature extensions

Contact sales@touchlineltd.co.ke for a quote.

---

## Contributing

We welcome community contributions:

1. Fork the repo
2. Create a feature branch (`git checkout -b feat/awesome-feature`)
3. Run the test suite (`npm test`)
4. Open a Pull Request

Please follow the **README template** in `.agent/skills/documentation-templates/SKILL.md` and run `npm run lint` before submitting.

---

## License

MIT © Touchline Branding Ltd. See `LICENSE` for details.

---

*Ready to streamline your quoting, invoicing, and delivery workflow? Try TouchDesk today – `npm run dev` and watch your business run smoother.*
