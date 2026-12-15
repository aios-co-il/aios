import { Activity, CalendarClock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  KIND_LABELS,
  STATUS_LABELS,
  type CarmenTaskRow,
} from "@/lib/carmenTaskRows";
import {
  KIND_ICON,
  STATUS_TONE,
  canToggle,
  relativeWhen,
} from "./taskListLook";

/** One task row: kind, status, schedule and runs; opens on click, with a switch. */
export function CarmenTaskItem({
  row,
  onOpen,
  onToggle,
  toggleDisabled,
}: {
  row: CarmenTaskRow;
  onOpen: () => void;
  onToggle: () => void;
  toggleDisabled: boolean;
}) {
  const Icon = KIND_ICON[row.kind];

  return (
    <li>
      <div className="flex items-start gap-3 rounded-lg border p-3 hover:bg-muted/60">
        <button
          type="button"
          className="flex min-w-0 flex-1 items-start gap-3 text-right"
          onClick={onOpen}
        >
          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-medium">{row.title}</span>
              <Badge variant="outline" className="h-5 px-1.5 text-[10px]">
                {KIND_LABELS[row.kind]}
              </Badge>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] ${STATUS_TONE[row.status]}`}
              >
                {row.status === "running" && (
                  <Activity className="me-0.5 inline h-3 w-3 animate-pulse" />
                )}
                {STATUS_LABELS[row.status]}
              </span>
            </span>
            <TaskTimes row={row} />
          </span>
        </button>
        {canToggle(row) && (
          <Switch
            checked={Boolean(row.enabled)}
            disabled={toggleDisabled}
            onCheckedChange={onToggle}
            aria-label={row.enabled ? "השהיה" : "הפעלה"}
          />
        )}
      </div>
    </li>
  );
}

/** Schedule, next and last run, and who runs it. */
function TaskTimes({ row }: { row: CarmenTaskRow }) {
  return (
    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1">
        <CalendarClock className="h-3 w-3" />
        {row.scheduleLabel}
      </span>
      {row.nextRunAt && row.status !== "paused" && (
        <span>הבאה: {relativeWhen(row.nextRunAt)}</span>
      )}
      {row.lastRunAt && <span>אחרונה: {relativeWhen(row.lastRunAt)}</span>}
      {row.executorLabel && <span>· {row.executorLabel}</span>}
    </span>
  );
}
