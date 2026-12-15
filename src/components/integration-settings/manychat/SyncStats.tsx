import { Cloud } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { ManyChatSyncState } from "./useManyChatSync";

/** One number tile. */
function Stat({
  value,
  label,
  tone = "",
}: {
  value: number;
  label: string;
  tone?: string;
}) {
  return (
    <Card className="p-4">
      <div className={`text-2xl font-bold ${tone}`.trim()}>{value}</div>
      <div className="text-sm text-muted-foreground">{label}</div>
    </Card>
  );
}

/** The running notice and the leads / synced / conflicts tiles. */
export function SyncStats({ sync }: { sync: ManyChatSyncState }) {
  const { leadsToSync, progress } = sync;
  return (
    <>
      {sync.isJobRunning && (
        <div className="flex items-center gap-2 p-4 rounded-lg bg-primary/10 border border-primary/20">
          <Cloud className="h-5 w-5 text-primary animate-pulse" />
          <div>
            <span className="font-medium text-foreground">הסנכרון רץ ברקע</span>
            <p className="text-sm text-muted-foreground">
              אפשר לסגור את הדפדפן - הסנכרון ימשיך לרוץ בשרת
            </p>
          </div>
        </div>
      )}
      <div className="grid grid-cols-3 gap-4">
        <Stat value={leadsToSync?.count || 0} label="לידים לסנכרון" />
        <Stat
          value={progress.processed}
          label="סונכרנו בהצלחה"
          tone="text-primary"
        />
        <Stat
          value={(leadsToSync?.conflicts || 0) + progress.failed}
          label="קונפליקטים"
          tone="text-destructive"
        />
      </div>
    </>
  );
}
