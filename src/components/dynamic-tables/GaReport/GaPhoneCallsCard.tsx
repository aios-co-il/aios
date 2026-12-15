import { MousePointerClick } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatGaNumber } from "./gaRecord";
import type { PhoneCallEvent } from "./phoneCallEvents";

/** Total phone calls from the site, with a per-event line when there are several. */
export function GaPhoneCallsCard({
  events,
}: {
  events: Array<PhoneCallEvent>;
}) {
  return (
    <Card className="rounded-2xl shadow-elevation-1">
      <CardContent className="pt-6">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-orange-100 dark:bg-orange-950/40">
            <MousePointerClick className="h-6 w-6 text-orange-600 dark:text-orange-400" />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">
              📞 סה״כ שיחות טלפון מהאתר
            </p>
            <p className="text-3xl font-bold">
              {formatGaNumber(events.reduce((sum, e) => sum + e.total, 0))}
            </p>
            {events.length > 1 && (
              <p className="text-xs text-muted-foreground mt-1">
                {events
                  .map((e) => `${e.eventName}: ${formatGaNumber(e.total)}`)
                  .join(" | ")}
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
