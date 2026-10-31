import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/request")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { ingestRequest } = await import("@/lib/touchline/data.server");
          const body = (await request.json()) as Record<string, unknown>;
          const header = request.headers.get("x-touchline-token") ?? "";
          const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
          const result = await ingestRequest(header, body, ip);
          return Response.json(result);
        } catch (error) {
          const message = error instanceof Error ? error.message : "Request failed";
          const status = message === "Unauthorized" ? 401 : message.includes("Too many") ? 429 : 400;
          return Response.json({ ok: false, error: message }, { status });
        }
      },
    },
  },
});
