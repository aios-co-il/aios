import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, Clock } from "lucide-react";

/** A badge for an approval's status: pending, approved, rejected or executed. */
export function ApprovalStatusBadge({ status }: { status: string }) {
  switch (status) {
    case "pending":
      return (
        <Badge variant="outline" className="gap-1">
          <Clock className="h-3 w-3" />
          ממתין
        </Badge>
      );
    case "approved":
      return (
        <Badge className="bg-green-500 gap-1">
          <CheckCircle className="h-3 w-3" />
          אושר
        </Badge>
      );
    case "rejected":
      return (
        <Badge variant="destructive" className="gap-1">
          <XCircle className="h-3 w-3" />
          נדחה
        </Badge>
      );
    case "executed":
      return (
        <Badge className="bg-blue-500 gap-1">
          <CheckCircle className="h-3 w-3" />
          בוצע
        </Badge>
      );
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}
