import {
  CheckCircle,
  Clock,
  FileText,
  XCircle,
  type LucideIcon,
} from "lucide-react";

/** Hebrew label and badge colors for each signature document status. */
export const statusLabels: Record<string, { label: string; color: string }> = {
  draft: { label: "טיוטה", color: "bg-muted text-muted-foreground" },
  pending: {
    label: "ממתין לחתימה",
    color:
      "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  },
  partially_signed: {
    label: "חתום חלקית",
    color: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  },
  completed: {
    label: "הושלם",
    color: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  },
  cancelled: { label: "בוטל", color: "bg-destructive/10 text-destructive" },
};

/** The icon shown in each signature document status badge. */
export const statusIcons: Record<string, LucideIcon> = {
  draft: FileText,
  pending: Clock,
  partially_signed: Clock,
  completed: CheckCircle,
  cancelled: XCircle,
};
