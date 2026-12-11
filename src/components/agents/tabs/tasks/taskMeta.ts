import {
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  Calendar,
  type LucideIcon,
} from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

export type AgentTaskRow = Database["public"]["Tables"]["agent_tasks"]["Row"];

/** How each task status reads: its label, icon and color. */
export const STATUS_META: Record<
  string,
  { label: string; icon: LucideIcon; color: string }
> = {
  pending: { label: "ממתין", icon: Clock, color: "text-muted-foreground" },
  scheduled: { label: "מתוזמן", icon: Calendar, color: "text-blue-500" },
  running: { label: "רץ", icon: Loader2, color: "text-amber-500" },
  completed: { label: "הושלם", icon: CheckCircle2, color: "text-green-500" },
  failed: { label: "נכשל", icon: XCircle, color: "text-destructive" },
};

export const SCHEDULE_LABELS: Record<string, string> = {
  immediate: "מיידי",
  scheduled: "מתוזמן",
  recurring: "חוזר",
};

/** Keep the tasks the filter names: all, recurring, or one status. */
export function filterTasks(tasks: Array<AgentTaskRow>, filter: string) {
  if (filter === "all") {
    return tasks;
  }
  if (filter === "recurring") {
    return tasks.filter((t) => t.schedule_type === "recurring");
  }
  return tasks.filter((t) => t.status === filter);
}
