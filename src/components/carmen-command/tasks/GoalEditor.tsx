import { GoalActions } from "./goal/GoalActions";
import { GoalAutonomySwitch } from "./goal/GoalAutonomySwitch";
import { GoalBriefFields } from "./goal/GoalBriefFields";
import { GoalEngineStatus } from "./goal/GoalEngineStatus";
import { GoalStatusSelects } from "./goal/GoalStatusSelects";
import { useGoal } from "./goal/useGoal";
import { useGoalWrites } from "./goal/useGoalWrites";

/** Creates an execution goal, or edits a saved one and runs its engine. */
export function GoalEditor({
  tenantId,
  goalId,
  onDone,
}: {
  tenantId: string | null;
  goalId: string | null;
  onDone: () => void;
}) {
  const isNew = !goalId;
  const { goal, isLoading, form, setField } = useGoal(goalId);
  const { save, iterate } = useGoalWrites({
    tenantId,
    goalId,
    goal,
    onSaved: onDone,
  });

  if (goalId && isLoading) {
    return <p className="text-sm text-muted-foreground">טוען…</p>;
  }
  if (goalId && !goal) {
    return <p className="text-sm text-muted-foreground">היעד לא נמצא.</p>;
  }

  return (
    <div className="space-y-4" dir="rtl">
      <GoalBriefFields form={form} setField={setField} />
      {!isNew && (
        <GoalStatusSelects
          status={form.status}
          onStatusChange={(status) => setField("status", status)}
          priority={form.priority}
          onPriorityChange={(priority) => setField("priority", priority)}
        />
      )}
      <GoalAutonomySwitch
        autonomous={form.autonomous}
        onChange={(autonomous) => setField("autonomous", autonomous)}
      />
      <GoalEngineStatus goal={goal} />
      <GoalActions
        isNew={isNew}
        onSave={() => save.mutate(form)}
        saving={save.isPending}
        canIterate={!isNew && Boolean(goal?.autonomous_mode)}
        onIterate={() => iterate.mutate()}
        iterating={iterate.isPending}
        onCancel={onDone}
      />
    </div>
  );
}
