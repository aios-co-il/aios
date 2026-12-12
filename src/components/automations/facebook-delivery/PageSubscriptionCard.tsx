import { CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { PageSubscription } from "./useDeliveryMode";

interface PageSubscriptionCardProps {
  label: string;
  status: PageSubscription | null | undefined;
  subscribing: boolean;
  onSubscribe: () => void;
}

/** One page's webhook subscription: its status and a (re)subscribe button. */
export function PageSubscriptionCard({
  label,
  status,
  subscribing,
  onSubscribe,
}: PageSubscriptionCardProps) {
  const subscribed = status?.status === "subscribed";
  return (
    <div className="space-y-2 pt-2 border-t">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {subscribed ? (
            <Badge variant="default" className="text-[10px] gap-1">
              <CheckCircle2 className="h-3 w-3" /> רשום
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-[10px]">
              לא רשום
            </Badge>
          )}
        </div>
        <span className="text-xs">{label}</span>
      </div>
      <Button
        size="sm"
        variant="outline"
        className="w-full text-xs"
        onClick={onSubscribe}
        disabled={subscribing}
      >
        {subscribing ? (
          <Loader2 className="h-3 w-3 me-1 animate-spin" />
        ) : (
          <RefreshCw className="h-3 w-3 me-1" />
        )}
        {subscribed ? "רשום מחדש את העמוד" : "רשום עמוד ל-Webhook"}
      </Button>
      {status?.subscribed_at && (
        <p className="text-[10px] text-muted-foreground text-right">
          נרשם: {new Date(status.subscribed_at).toLocaleString("he-IL")}
        </p>
      )}
    </div>
  );
}
