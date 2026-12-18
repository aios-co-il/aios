import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  countRunning,
  selectRows,
  type TaskFilter,
} from "@/lib/carmenTaskRows";
import { useCarmenTasks } from "../useCarmenTasks";
import { countTasks } from "./list/taskListLook";
import { useCarmenTaskList } from "./list/useCarmenTaskList";
import { TaskFilterChips } from "./list/TaskFilterChips";
import { HeartbeatLink } from "./list/HeartbeatLink";
import { CarmenTaskItem } from "./list/CarmenTaskItem";
import { MaxParallelSelect } from "./list/MaxParallelSelect";

/** Every Carmen task in one list: search, filter, pause/resume and open. */
export function CarmenTasksView({
  tenantId,
  filter,
  onFilterChange,
  onNavigate,
}: {
  tenantId: string | null;
  filter: TaskFilter;
  onFilterChange: (f: TaskFilter) => void;
  onNavigate: (path: string) => void;
}) {
  const { data, isLoading, error } = useCarmenTasks(tenantId);
  const { toggle, maxParallel, setMaxParallel } = useCarmenTaskList(tenantId);
  const [search, setSearch] = useState("");
  const [showFinished, setShowFinished] = useState(false);
  const rows = useMemo(() => data?.rows ?? [], [data]);
  const visible = useMemo(
    () => selectRows(rows, filter, { showFinished, search }),
    [rows, filter, showFinished, search],
  );
  const counts = useMemo(() => countTasks(rows, countRunning(rows)), [rows]);
  const showHeartbeat = filter === "all" || filter === "system";

  return (
    <div className="space-y-3" dir="rtl">
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={() => onNavigate("new")}>
          <Plus className="h-4 w-4" /> משימה חדשה
        </Button>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="חיפוש"
            className="h-9 pr-8"
          />
        </div>
      </div>

      <TaskFilterChips
        filter={filter}
        onFilterChange={onFilterChange}
        counts={counts}
        systemJobsVisible={data?.systemJobsVisible}
      />

      {showHeartbeat && !search && (
        <HeartbeatLink onOpen={() => onNavigate("task/heartbeat")} />
      )}

      {isLoading && (
        <p className="text-sm text-muted-foreground">טוען משימות…</p>
      )}
      {error && (
        <p className="text-sm text-destructive">
          שגיאה בטעינת משימות: {(error as Error).message}
        </p>
      )}
      {!isLoading && visible.length === 0 && (
        <p className="py-6 text-center text-sm text-muted-foreground">
          אין משימות בתצוגה הזו.
        </p>
      )}

      <ul className="space-y-1.5">
        {visible.map((row) => (
          <CarmenTaskItem
            key={row.key}
            row={row}
            onOpen={() => onNavigate(`task/${row.source}/${row.id}`)}
            onToggle={() => toggle.mutate(row)}
            toggleDisabled={toggle.isPending}
          />
        ))}
      </ul>

      <MaxParallelSelect
        value={maxParallel}
        onChange={(n) => setMaxParallel.mutate(n)}
        disabled={setMaxParallel.isPending}
        running={counts.running ?? 0}
      />

      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        <Switch checked={showFinished} onCheckedChange={setShowFinished} />
        הצגת משימות שהסתיימו
      </label>
    </div>
  );
}
