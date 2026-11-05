import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { getSql } = await import("@/lib/db");
          const sql = await getSql();
          const rows = await sql`SELECT 1 as active`;
          return Response.json({
            status: "healthy",
            database: "connected",
            active: rows[0]?.active === 1,
            timestamp: new Date().toISOString(),
          });
        } catch (error) {
          return Response.json(
            {
              status: "error",
              database: "unreachable",
              error: error instanceof Error ? error.message : "Database ping failed",
            },
            { status: 500 }
          );
        }
      },
    },
  },
});

