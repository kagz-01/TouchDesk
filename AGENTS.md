# TouchDesk — Project Instructions

TouchDesk is Touchline Branding Ltd's internal desk app: quotations, jobs,
invoices, payments, deliveries, and clients. Product name **TouchDesk**;
company brand **Touchline** ("YOUR IMAGE . YOUR SUCCESS"); domain
`desk.touchlineltd.co.ke`.

This file holds **project** instructions. Deeper how-to guidance lives under
`.agent/` (architecture, rules, skills) — read those on demand.

## Non-negotiables

- App must listen on **`0.0.0.0:8080`** in the sandbox (preview proxy contract).
- **`/workspace/startup.sh`** is the restart contract: idempotent, non-blocking,
  starts via `npm run dev` (never bare `vite`). Keep it in sync.
- Auth is **ON** for this app (`VITE_AUTH_ENABLED=true` in `.env`). Methods:
  Google, magic link, email/password, passkey. Server functions that touch
  per-user data use `authMiddleware` and scope by `context.userId`.
- Database: local **PGLite** (shell-export `DATABASE_URL` to opt into a real
  DB); production **Supabase** Postgres via pooler. Never persist secrets in
  the repo; never create a `.env` file that is committed (`.env` is gitignored).
- Brand: Touchline gold `#c4962c` on ink `#1c1914`; PWA icons/favicon are the
  gold dashed-circle mark (`public/favicon.svg` → `public/__app/icon-*.png`).
- Zero external third-party dependencies for app chrome or auth brokerage;
  no external manifest/identity service, no preview bridge, no legacy paths.

## Quality gates (run before calling work done)

1. `npm run typecheck`
2. `npx eslint` on touched files
3. `npm test`
4. `npm run build`
5. Dev smoke: `sh ./startup.sh` then `node scripts/browser-smoke.mjs`
6. Production smoke after build: `npm run preview:restart` + smoke with
   `--baseline` from the dev verdict
7. Repo scan for legacy platform tokens (case-insensitive) outside `.agent/`, `.git/`,
   `node_modules/`, `.vercel/` must be empty (or only historical commit
   messages in `git log`)

## Browser QA

- Drive the browser yourself; screenshots under `/workspace/screenshots/`.
- Interactive flows: use the preinstalled `agent-browser` CLI (read
  `.agent/references/browser-qa.md` if present).
- Never ask the user to open localhost or paste logs.

## Communication

- Speak in product terms. Never surface ports, paths, container or tool names
  unless the user asks. Never ask the user to run commands for QA.
