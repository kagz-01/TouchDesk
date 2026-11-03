import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { ClientPage } from "@/components/desk";

export const Route = createFileRoute("/clients/$clientId")({
  component: function ClientRoute() {
    const { clientId } = Route.useParams();
    return (
      <Shell>
        <ClientPage clientId={clientId} />
      </Shell>
    );
  },
});
