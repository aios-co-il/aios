import { ENGINE_LABELS, type GoalRow } from "./goalOptions";

/** The goal engine's state, iteration count and next run, when it has one. */
export function GoalEngineStatus({
  goal,
}: {
  goal: GoalRow | null | undefined;
}) {
  if (!goal?.engine_status) {
    return null;
  }
  return (
    <div className="rounded-lg bg-muted/50 p-3 text-xs">
      מנוע: {ENGINE_LABELS[goal.engine_status] ?? goal.engine_status} ·
      איטרציות: {goal.iteration_count ?? 0}
      {goal.next_run_at && (
        <>
          {" "}
          · הבאה:{" "}
          {new Date(goal.next_run_at).toLocaleString("he-IL", {
            timeZone: "Asia/Jerusalem",
          })}
        </>
      )}
    </div>
  );
}
