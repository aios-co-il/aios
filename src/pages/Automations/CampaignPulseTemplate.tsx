import { Plus, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isAutomationTrigger } from "@/components/automations/automationTriggers";

/** Offer the template only when its schedule can be stored. */
export function CampaignPulseTemplate({
  onCreate,
  pending,
}: {
  onCreate: () => void;
  pending: boolean;
}) {
  if (!isAutomationTrigger("scheduled_daily")) {
    return null;
  }
  return (
    <div className="flex items-center gap-3 p-4 rounded-lg border bg-gradient-to-l from-orange-500/10 to-transparent">
      <div className="p-2 rounded-full bg-orange-500/20">
        <Zap className="h-5 w-5 text-orange-500" />
      </div>
      <div className="flex-1">
        <p className="font-semibold text-sm">תבנית: Campaign Pulse</p>
        <p className="text-xs text-muted-foreground">
          סריקת בוקר יומית עם סקינז — קמפיינרית ← SEO ← אנליסטית ← דוח. נוצרת
          כבויה לעריכה.
        </p>
      </div>
      <Button
        size="sm"
        variant="outline"
        className="shrink-0 border-orange-500 text-orange-600 hover:bg-orange-50"
        onClick={() => onCreate()}
        disabled={pending}
      >
        <Plus className="h-4 w-4 ml-2" />
        צור תבנית
      </Button>
    </div>
  );
}
