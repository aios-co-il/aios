import { useState } from "react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { filterTasks } from "./tasks/taskMeta";
import { useAgentTasks } from "./tasks/useAgentTasks";
import { TasksToolbar } from "./tasks/TasksToolbar";
import { AgentTaskCard } from "./tasks/AgentTaskCard";

/** The agent's tasks: filter, run, delete, create, and a test reminder. */
export function TasksTab({
  agent,
  hideFullViewLink,
}: {
  agent: { id: string };
  /** Hide the "full view" button that navigates to /agent-tasks (e.g. when embedded in Carmen's screen). */
  hideFullViewLink?: boolean;
}) {
  const { tenantId } = useCurrentTenant();
  const [filter, setFilter] = useState<string>("all");
  const { tasksQuery, run, remove, testReminder, invalidate } = useAgentTasks(
    agent.id,
    tenantId,
  );
  const { data: tasks = [], isLoading } = tasksQuery;
  const filtered = filterTasks(tasks, filter);

  return (
    <div className="space-y-4">
      <TasksToolbar
        count={tasks.length}
        filter={filter}
        onFilter={setFilter}
        hideFullViewLink={hideFullViewLink}
        onTestReminder={() => testReminder.mutate()}
        testPending={testReminder.isPending}
        agentId={agent.id}
        tenantId={tenantId}
        onCreated={invalidate}
      />

      {isLoading && <p className="text-sm text-muted-foreground">טוען...</p>}

      <div className="grid gap-2">
        {filtered.map((t) => (
          <AgentTaskCard
            key={t.id}
            task={t}
            onRun={() => run.mutate(t.id)}
            runDisabled={run.isPending || t.status === "running"}
            onDelete={() => remove.mutate(t.id)}
          />
        ))}
        {!isLoading && filtered.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">
            {filter === "all"
              ? "אין משימות לסוכן הזה"
              : "אין משימות מתאימות לסינון"}
          </p>
        )}
      </div>
    </div>
  );
}
