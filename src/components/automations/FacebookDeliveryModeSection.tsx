import { Webhook } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { PageSubscriptionCard } from "./facebook-delivery/PageSubscriptionCard";
import {
  useDeliveryMode,
  type DeliveryMode,
} from "./facebook-delivery/useDeliveryMode";
import { WebhookCallbackInfo } from "./facebook-delivery/WebhookCallbackInfo";

interface Props {
  integrationId?: string;
  pageId?: string;
  pageName?: string;
  tenantId?: string;
}

/** How a Facebook lead source receives leads: pull or Meta's webhook. */
export function FacebookDeliveryModeSection({
  integrationId,
  pageId,
  pageName,
}: Props) {
  const delivery = useDeliveryMode(integrationId, pageId);

  return (
    <div className="rounded-lg border bg-card p-3 space-y-3">
      <div className="flex items-center justify-between">
        <Webhook className="h-4 w-4 text-primary" />
        <span className="text-sm font-medium">מצב קבלת לידים</span>
      </div>

      <RadioGroup
        dir="rtl"
        value={delivery.mode}
        onValueChange={(v) => delivery.updateMode(v as DeliveryMode)}
        disabled={delivery.loading}
        className="gap-2"
      >
        <label className="flex items-center justify-end gap-2 text-xs cursor-pointer">
          <span>משיכה אוטומטית (כל דקה) — ברירת מחדל</span>
          <RadioGroupItem value="pull" id="dm-pull" />
        </label>
        <label className="flex items-center justify-end gap-2 text-xs cursor-pointer">
          <span>Webhook מיידי מ-Meta</span>
          <RadioGroupItem value="webhook" id="dm-webhook" />
        </label>
      </RadioGroup>

      {delivery.mode === "webhook" && (
        <div className="space-y-3 pt-2 border-t">
          <WebhookCallbackInfo />
          {pageId && (
            <PageSubscriptionCard
              label={pageName || pageId}
              status={delivery.pageStatus}
              subscribing={delivery.subscribing}
              onSubscribe={delivery.subscribePage}
            />
          )}
        </div>
      )}
    </div>
  );
}
