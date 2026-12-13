import { Play, Pencil, History as HistoryIcon, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { CronJob } from "./cronJob";

export interface CronJobActionsProps {
  job: CronJob;
  onToggle: (active: boolean) => void;
  onRunNow: () => void;
  /** Some job is starting; `running` says whether it is this one. */
  runPending: boolean;
  running: boolean;
  onEdit: () => void;
  onHistory: () => void;
}

/** The on/off switch and the run now, edit and history buttons. */
export function CronJobActions({
  job,
  onToggle,
  onRunNow,
  runPending,
  running,
  onEdit,
  onHistory,
}: CronJobActionsProps) {
  return (
    <div className="flex flex-col items-end gap-2 shrink-0">
      <Switch checked={job.active} onCheckedChange={onToggle} />
      <div className="flex gap-1">
        <Button
          size="icon"
          variant="ghost"
          className="h-7 w-7"
          title="הפעל עכשיו"
          disabled={runPending}
          onClick={onRunNow}
        >
          {running ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Play className="h-3.5 w-3.5 text-green-600" />
          )}
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="h-7 w-7"
          title="ערוך"
          onClick={onEdit}
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="h-7 w-7"
          title="היסטוריה"
          onClick={onHistory}
        >
          <HistoryIcon className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
