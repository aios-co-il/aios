import { Badge } from "@/components/ui/badge";

const STATUS_META: Record<string, { cls: string; label: string }> = {
  pending: {
    cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    label: "ממתין",
  },
  approved: {
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    label: "אושר",
  },
  rejected: {
    cls: "bg-red-500/15 text-red-700 dark:text-red-300",
    label: "נדחה",
  },
  executed: {
    cls: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
    label: "בוצע",
  },
  expired: { cls: "bg-muted text-muted-foreground", label: "פג תוקף" },
  executing: {
    cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
    label: "בביצוע",
  },
  failed: {
    cls: "bg-red-500/15 text-red-700 dark:text-red-300",
    label: "נכשל",
  },
};

/** Status of one approval-queue row; an unknown status shows as pending. */
export function QueueStatusBadge({ status }: { status: string }) {
  const m = STATUS_META[status] ?? STATUS_META.pending;
  return <Badge className={m.cls}>{m.label}</Badge>;
}
