import { DevTaskForm } from "./dev-task/DevTaskForm";
import { DevTaskView } from "./dev-task/DevTaskView";

/** Opens a saved dev task, or the form for a new one when no id is given. */
export function DevTaskEditor({
  tenantId,
  devTaskId,
  onDone,
}: {
  tenantId: string | null;
  devTaskId: string | null;
  onDone: () => void;
}) {
  if (devTaskId) {
    return (
      <DevTaskView tenantId={tenantId} devTaskId={devTaskId} onDone={onDone} />
    );
  }
  return <DevTaskForm tenantId={tenantId} onDone={onDone} />;
}
