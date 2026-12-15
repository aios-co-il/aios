import { Badge } from "@/components/ui/badge";
import type { SyncJob } from "./syncJobTypes";

/** The job status badge in the sync tab title. */
export function SyncStatusBadge({ status }: { status: SyncJob["status"] }) {
  switch (status) {
    case "running":
      return (
        <Badge className="bg-primary text-primary-foreground">רץ ברקע</Badge>
      );
    case "pending":
      return <Badge className="bg-muted text-muted-foreground">ממתין</Badge>;
    case "completed":
      return (
        <Badge className="bg-primary/80 text-primary-foreground">הושלם</Badge>
      );
    case "stopped":
      return <Badge variant="secondary">נעצר</Badge>;
    case "failed":
      return <Badge variant="destructive">נכשל</Badge>;
    default:
      return null;
  }
}
