import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/request")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: Record<string, unknown>;
        try {
          const parsed: unknown = await request.json();
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            return Response.json({ ok: false, error: "Request body must be an object." }, { status: 400 });
          }
          body = parsed as Record<string, unknown>;
        } catch {
          return Response.json({ ok: false, error: "Request body must be valid JSON." }, { status: 400 });
        }

        try {
          const { ingestRequest } = await import("@/lib/touchline/data.server");
          const header = request.headers.get("x-touchline-token") ?? "";
          const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
          const result = await ingestRequest(header, body, ip);
          return Response.json(result);
        } catch (error) {
          const message = error instanceof Error ? error.message : "Request failed";
          const status = message === "Unauthorized"
            ? 401
            : message.includes("Too many")
              ? 429
              : message.includes("Request ID conflict")
                ? 409
                : message.includes("routing is blocked")
                  ? 503
                  : message.endsWith("is required") || message.endsWith("is invalid.")
                    ? 400
                    : 500;
          if (status >= 500) {
            console.error("TouchDesk website-request intake failed:", message);
          }
          const publicMessage = status === 401
            ? "Unauthorized."
            : status === 429
              ? "Too many requests. Try again later."
              : status === 409
                ? "This request could not be safely retried. Please submit it again."
                : status === 400
                  ? message
                  : "TouchDesk could not accept this request right now.";
          return Response.json({ ok: false, error: publicMessage }, { status });
        }
      },
    },
  },
});
