import {
  Bot,
  Code2,
  Repeat,
  Server,
  Target,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { CarmenTaskRow, TaskKind, TaskStatus } from "@/lib/carmenTaskRows";

export const KIND_ICON: Record<TaskKind, LucideIcon> = {
  one_off: Bot,
  recurring: Repeat,
  goal: Target,
  dev: Code2,
  system: Server,
  automation: Zap,
};

export const STATUS_TONE: Record<TaskStatus, string> = {
  running: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  waiting: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  scheduled: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  blocked: "bg-red-500/15 text-red-700 dark:text-red-300",
  failed: "bg-red-500/15 text-red-700 dark:text-red-300",
  paused: "bg-muted text-muted-foreground",
  done: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground",
  draft: "bg-muted text-muted-foreground",
};

/** Open tasks per kind and in all, plus how many run now (done/cancelled skipped). */
export function countTasks(rows: Array<CarmenTaskRow>, running: number) {
  const c: Record<string, number> = { running };
  for (const r of rows) {
    if (r.status === "done" || r.status === "cancelled") {
      continue;
    }
    c[r.kind] = (c[r.kind] ?? 0) + 1;
    c.all = (c.all ?? 0) + 1;
  }
  return c;
}

/** Whether the row has an on/off switch: its source can be paused and it has a state. */
export function canToggle(row: CarmenTaskRow) {
  return (
    row.enabled !== null &&
    (row.source === "agent_tasks" ||
      row.source === "cron_job" ||
      row.source === "automation" ||
      row.source === "goals")
  );
}

/** A time as "in 5 min" / "2 h ago" within a day, else an Israel date and hour. */
export function relativeWhen(iso: string | null) {
  if (!iso) {
    return null;
  }
  const d = new Date(iso);
  const diff = d.getTime() - Date.now();
  const abs = Math.abs(diff);
  const rel =
    abs < 60_000
      ? "עכשיו"
      : abs < 3_600_000
        ? `${Math.round(abs / 60_000)} דק׳`
        : abs < 86_400_000
          ? `${Math.round(abs / 3_600_000)} שע׳`
          : null;
  if (rel) {
    return diff >= 0 ? `בעוד ${rel}` : rel === "עכשיו" ? rel : `לפני ${rel}`;
  }
  return d.toLocaleString("he-IL", {
    timeZone: "Asia/Jerusalem",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
