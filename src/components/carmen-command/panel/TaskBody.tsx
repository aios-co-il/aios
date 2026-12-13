import { HeartbeatSettingsPanel } from "@/components/agents/HeartbeatSettingsPanel";
import type { TaskFilter } from "@/lib/carmenTaskRows";
import { FILTERS } from "@/lib/carmenTaskRows";
import { AgentTaskEditor } from "../tasks/AgentTaskEditor";
import { AutomationEditor } from "../tasks/AutomationEditor";
import { CarmenTasksView } from "../tasks/CarmenTasksView";
import { DevTaskEditor } from "../tasks/DevTaskEditor";
import { GoalEditor } from "../tasks/GoalEditor";
import { SystemJobEditor } from "../tasks/SystemJobEditor";
import { NewTaskBody } from "./NewTaskBody";

/**
 * The task pages of the panel: the list (`tasks[:<filter>]`), one task's
 * editor (`task/<source>/<id>`) and the create flow (`new[/<kind>]`).
 */
export function TaskBody({
  head,
  parts,
  tenantId,
  onNavigate,
}: {
  head: string;
  parts: Array<string>;
  tenantId: string | null;
  onNavigate: (path: string) => void;
}) {
  const tasksFilter = (head.split(":")[1] as TaskFilter) || "all";

  if (head.startsWith("tasks")) {
    return (
      <CarmenTasksView
        tenantId={tenantId}
        filter={
          FILTERS.some((f) => f.value === tasksFilter) ? tasksFilter : "all"
        }
        onFilterChange={(f) => onNavigate(f === "all" ? "tasks" : `tasks:${f}`)}
        onNavigate={onNavigate}
      />
    );
  }
  if (head === "task") {
    const [, source, id] = parts;
    function done() {
      onNavigate("tasks");
    }
    if (source === "heartbeat") {
      return <HeartbeatSettingsPanel />;
    }
    if (source === "agent_tasks") {
      return (
        <AgentTaskEditor
          key={id}
          tenantId={tenantId}
          taskId={id}
          onDone={done}
        />
      );
    }
    if (source === "goals") {
      return (
        <GoalEditor key={id} tenantId={tenantId} goalId={id} onDone={done} />
      );
    }
    if (source === "dev_tasks") {
      return (
        <DevTaskEditor
          key={id}
          tenantId={tenantId}
          devTaskId={id}
          onDone={done}
        />
      );
    }
    if (source === "automation") {
      return (
        <AutomationEditor
          key={id}
          tenantId={tenantId}
          automationKey={id}
          onDone={done}
          onOpenSettings={() => onNavigate("task/heartbeat")}
        />
      );
    }
    if (source === "cron_job") {
      return (
        <SystemJobEditor
          key={id}
          tenantId={tenantId}
          jobId={id}
          onDone={done}
        />
      );
    }
    return null;
  }
  if (head === "new") {
    return (
      <NewTaskBody
        kind={parts[1]}
        template={parts[2]}
        tenantId={tenantId}
        onNavigate={onNavigate}
      />
    );
  }
  return null;
}
