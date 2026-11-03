import { createFileRoute } from "@tanstack/react-router";
import { PublicDoc } from "@/components/desk";

export const Route = createFileRoute("/d/$token")({
  component: function PublicRoute() {
    const { token } = Route.useParams();
    return <PublicDoc token={token} />;
  },
});
