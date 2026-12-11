import { AgentTaskEditor } from "../tasks/AgentTaskEditor";
import { NewTaskChooser } from "../tasks/CarmenTasksView";
import { DevTaskEditor } from "../tasks/DevTaskEditor";
import { GoalEditor } from "../tasks/GoalEditor";

/** The create flow: `new` picks a kind, `new/<kind>[/<template>]` opens its editor. */
export function NewTaskBody({
  kind,
  template,
  tenantId,
  onNavigate,
}: {
  kind: string | undefined;
  template: string | undefined;
  tenantId: string | null;
  onNavigate: (path: string) => void;
}) {
  function done() {
    onNavigate("tasks");
  }
  if (!kind) {
    return <NewTaskChooser onNavigate={onNavigate} />;
  }
  if (kind === "task") {
    return (
      <AgentTaskEditor
        key="new-task"
        tenantId={tenantId}
        taskId={null}
        onDone={done}
      />
    );
  }
  if (kind === "recurring") {
    return (
      <AgentTaskEditor
        key="new-rec"
        tenantId={tenantId}
        taskId={null}
        defaultRecurring
        onDone={done}
      />
    );
  }
  if (kind === "template") {
    return (
      <AgentTaskEditor
        key={`tpl-${template}`}
        tenantId={tenantId}
        taskId={null}
        templateKey={template}
        onDone={done}
      />
    );
  }
  if (kind === "goal") {
    return (
      <GoalEditor
        key="new-goal"
        tenantId={tenantId}
        goalId={null}
        onDone={done}
      />
    );
  }
  if (kind === "dev") {
    return (
      <DevTaskEditor
        key="new-dev"
        tenantId={tenantId}
        devTaskId={null}
        onDone={done}
      />
    );
  }
  return null;
}
