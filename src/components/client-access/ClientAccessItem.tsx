import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDateTime } from "@/lib/formatDateTime";
import type { ClientAccessRequestView } from "./useClientAccessRequests";

/** One request: who asks, for which client, and the two answers. */
export function ClientAccessItem({
  request,
  busy,
  onDecide,
}: {
  request: ClientAccessRequestView;
  busy: boolean;
  onDecide: (approve: boolean) => void;
}) {
  const { client, campaigner } = request;
  return (
    <Card className="space-y-2 p-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="font-medium">
          {client?.name ?? "לקוח"}
          {client?.agency?.name && ` (${client.agency.name})`}
        </span>
        <span className="text-xs text-muted-foreground">
          {formatDateTime(request.created_at)}
        </span>
      </div>
      <p>שיוך עבור: {campaigner?.full_name ?? "איש צוות"}</p>
      {request.requested_name !== client?.name && (
        <p className="text-xs text-muted-foreground">
          השם שהוקלד: {request.requested_name}
        </p>
      )}
      <div className="flex gap-2">
        <Button size="sm" disabled={busy} onClick={() => onDecide(true)}>
          אישור ושיוך
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => onDecide(false)}
        >
          דחייה
        </Button>
      </div>
    </Card>
  );
}
