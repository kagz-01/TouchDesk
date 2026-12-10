import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/cron/push-dispatch")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const secret = process.env.CRON_SECRET?.trim();
        if (!secret || secret.length < 32) {
          return Response.json({ ok: false, error: "Push scheduler is not configured." }, { status: 503 });
        }
        if (request.headers.get("authorization") !== `Bearer ${secret}`) {
          return Response.json({ ok: false, error: "Unauthorized." }, { status: 401 });
        }

        try {
          const { dispatchPushNotifications } = await import("@/lib/touchline/push.server");
          const result = await dispatchPushNotifications();
          return Response.json({ ok: true, ...result });
        } catch (error) {
          console.error(
            "Push notification dispatch failed:",
            error instanceof Error ? error.message : "Unknown push dispatch error.",
          );
          return Response.json({ ok: false, error: "Push notification dispatch failed." }, { status: 500 });
        }
      },
    },
  },
});
