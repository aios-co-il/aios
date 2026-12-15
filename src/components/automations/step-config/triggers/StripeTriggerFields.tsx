import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import type { StepSectionProps } from "../panel/stepSectionProps";

/** Stripe webhook event choice. */
export function StripeTriggerFields({
  node,
  handleConfigChange,
}: Pick<StepSectionProps, "node" | "handleConfigChange">) {
  return (
    <>
      {/* ── Stripe ── */}
      {node.step_type === "trigger" &&
        node.action_type === "stripe_payment" && (
          <div className="space-y-3 bg-violet-500/10 border border-violet-500/30 rounded-lg p-3">
            <p className="text-xs font-semibold text-violet-600">
              הגדרת Stripe Webhook
            </p>
            <div className="space-y-2">
              <Label className="text-right block">סוג אירוע</Label>
              <Select
                value={
                  node.configuration?.stripe_event || "payment_intent.succeeded"
                }
                onValueChange={(v) => handleConfigChange("stripe_event", v)}
              >
                <SelectTrigger className="text-right">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="payment_intent.succeeded">
                    תשלום הצליח
                  </SelectItem>
                  <SelectItem value="payment_intent.payment_failed">
                    תשלום נכשל
                  </SelectItem>
                  <SelectItem value="customer.subscription.created">
                    מנוי נוצר
                  </SelectItem>
                  <SelectItem value="customer.subscription.deleted">
                    מנוי בוטל
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
    </>
  );
}
