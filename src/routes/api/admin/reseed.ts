/**
 * ONE-SHOT admin endpoint: purge all operational data and re-seed
 * one realistic "1-of-each" record per module.
 *
 * Protected by a secret token passed as the `token` query parameter.
 * Remove this file after use.
 *
 * Usage: GET /api/admin/reseed?token=touchline-reseed-2026
 */
import { createFileRoute } from "@tanstack/react-router";

const RESEED_TOKEN = "touchline-reseed-2026";

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-expect-error – route path added to FileRoutesByPath by tsr codegen on build
export const Route = createFileRoute("/api/admin/reseed")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        if (url.searchParams.get("token") !== RESEED_TOKEN) {
          return Response.json({ error: "forbidden" }, { status: 403 });
        }

        let step = "init";
        try {
          const { getSql } = await import("@/lib/db");
          const { seed } = await import("@/lib/touchline/data.server");
          step = "connect";
          const sql = await getSql();

          step = "find-company";
          const companies = await sql<{ id: string }>`SELECT id FROM companies LIMIT 1`;
          if (!companies.length) {
            return Response.json({ error: "No company found — start the app first" }, { status: 404 });
          }
          const companyId = companies[0]!.id;

          const purge = [
            "receipts", "payments", "credit_notes", "invoices",
            "delivery_notes", "job_cards", "jobs", "quotations",
            "purchases", "expenses", "suppliers", "requests",
            "contacts", "sites", "clients", "audit_log", "doc_sequences",
            "catalog_items",
          ];

          const purged: string[] = [];
          for (const t of purge) {
            step = `purge:${t}`;
            await sql.query(`DELETE FROM ${t} WHERE company_id = $1`, [companyId]);
            purged.push(t);
          }

          step = "seed";
          await seed(sql, companyId, "Kenneth");

          return Response.json({
            ok: true,
            companyId,
            purged,
            message: "Database re-seeded with 1-of-each realistic Touchline data.",
          });
        } catch (err) {
          return Response.json(
            {
              ok: false,
              step,
              error: err instanceof Error ? err.message : String(err),
            },
            { status: 500 }
          );
        }
      },
    },
  },
});
