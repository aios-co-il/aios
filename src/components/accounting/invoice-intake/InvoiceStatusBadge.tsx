import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/** Badge for an invoice's extraction and linking status; unknown statuses show as stored. */
export function InvoiceStatusBadge({ status }: { status: string }) {
  switch (status) {
    case "pending":
      return (
        <Badge variant="secondary">
          <Loader2 className="h-3 w-3 ml-1 animate-spin" />
          בעיבוד
        </Badge>
      );
    case "processed":
      return <Badge>זוהה</Badge>;
    case "linked":
      return (
        <Badge variant="default" className="bg-green-600">
          <CheckCircle2 className="h-3 w-3 ml-1" />
          נשמר
        </Badge>
      );
    case "failed":
      return (
        <Badge variant="destructive">
          <AlertCircle className="h-3 w-3 ml-1" />
          נכשל
        </Badge>
      );
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}
