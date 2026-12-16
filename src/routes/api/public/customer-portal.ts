import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const requestSchema = z.object({
  email: z.string().trim().email().max(254),
});

export const Route = createFileRoute("/api/public/customer-portal")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json({ ok: false, error: "Request body must be valid JSON." }, { status: 400 });
        }

        const parsed = requestSchema.safeParse(body);
        if (!parsed.success) {
          return Response.json({ ok: false, error: "A valid email address is required." }, { status: 400 });
        }

        try {
          const { getCustomerPortalSnapshot } = await import("@/lib/touchline/data.server");
          const snapshot = await getCustomerPortalSnapshot(
            request.headers.get("x-touchline-token") ?? "",
            request.headers.get("x-touchline-portal-token") ?? "",
            parsed.data.email,
          );
          return Response.json(snapshot, {
            headers: { "Cache-Control": "private, no-store" },
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : "Request failed";
          const status = message === "Unauthorized"
            ? 401
            : message.includes("not configured") || message.includes("routing is blocked")
              ? 503
              : message.endsWith("is required")
                ? 400
                : 500;
          if (status >= 500) {
            console.error("TouchDesk customer portal request failed:", message);
          }
          return Response.json(
            {
              ok: false,
              error: status === 401
                ? "Unauthorized."
                : status === 503
                  ? "Customer tracking is temporarily unavailable."
                  : status === 400
                    ? message
                    : "TouchDesk could not load customer records right now.",
            },
            { status, headers: { "Cache-Control": "private, no-store" } },
          );
        }
      },
    },
  },
});
