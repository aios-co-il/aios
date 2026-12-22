/** The card's corner badge: done, or the task's priority. */
import { CheckCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { priorityBadge } from "./taskPriority";

export function TaskStatusBadge(props: {
  isCompleted: boolean;
  priority: number;
  compact?: boolean;
}) {
  const { compact } = props;
  if (props.isCompleted) {
    return (
      <Badge
        variant="outline"
        className={cn(
          "bg-status-active-surface text-status-foreground border-transparent",
          compact && "text-xs",
        )}
      >
        <CheckCheck className="h-3 w-3 mr-1" />
        הושלמה
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className={cn(
        compact
          ? "bg-brand-ink/5 text-foreground border-brand-ink/15 text-xs"
          : undefined,
      )}
    >
      {compact
        ? priorityBadge(props.priority)
        : `דחיפות: ${priorityBadge(props.priority)}`}
    </Badge>
  );
}
