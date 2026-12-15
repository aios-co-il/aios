import { Cloud, Users } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SyncButtons } from "./SyncButtons";
import { SyncOptions } from "./SyncOptions";
import { SyncProgressBar, SyncResultsLog } from "./SyncProgressLog";
import { SyncStats } from "./SyncStats";
import { SyncStatusBadge } from "./SyncStatusBadge";
import type { ManyChatSyncState } from "./useManyChatSync";

/** How long the background sync takes. */
function SyncInfo({ count }: { count: number }) {
  return (
    <Card className="bg-muted/50 p-4">
      <p className="text-sm text-muted-foreground">
        <strong className="text-foreground flex items-center gap-1">
          <Cloud className="h-4 w-4" />
          סנכרון ברקע
        </strong>
        <br />
        הסנכרון רץ בשרת ולא דורש להשאיר את הדפדפן פתוח.
        <br />
        זמן משוער ל-{count} לידים: כ-
        {Math.ceil(count / 60)} דקות (ליד לשנייה).
      </p>
    </Card>
  );
}

/** The lead sync tab. */
export function ManyChatSyncTab({ sync }: { sync: ManyChatSyncState }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          סנכרון לידים ל-ManyChat
          {sync.currentJob && (
            <SyncStatusBadge status={sync.currentJob.status} />
          )}
        </CardTitle>
        <CardDescription>
          סנכרן את כל הלידים הקיימים ל-ManyChat והוסף להם טאג
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <SyncStats sync={sync} />
        <SyncOptions sync={sync} />
        <SyncProgressBar sync={sync} />
        <SyncButtons sync={sync} />
        <SyncResultsLog results={sync.progress.results} />
        <SyncInfo count={sync.leadsToSync?.count || 0} />
      </CardContent>
    </Card>
  );
}
