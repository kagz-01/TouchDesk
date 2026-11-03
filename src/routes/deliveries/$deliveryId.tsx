import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { DeliveryPage } from "@/components/desk";

export const Route = createFileRoute("/deliveries/$deliveryId")({
  component: function DeliveryRoute() {
    const { deliveryId } = Route.useParams();
    return (
      <Shell>
        <DeliveryPage deliveryId={deliveryId} />
      </Shell>
    );
  },
});
