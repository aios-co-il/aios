import { runningAgentTaskIdFrom } from "./running-agent-task-id.ts";
import type { RunState } from "./state.ts";

/**
 * Stops task runs (the scheduler, and "run now" in the app) from
 * re-scheduling themselves via create_agent_task. create_agent_task enforces
 * the same rule; this keeps the model from trying.
 */
export function appendScheduledTaskRunGuards(run: RunState): void {
  if (run.input.surface !== "task") {
    return;
  }
  const id = runningAgentTaskIdFrom(run.input);
  run.systemPrompt += `\n\n=== הרצת משימה מתוזמנת (agent_tasks) ===
את מריצה משימה שכבר מוגדרת ומתוזמנת${id ? ` (מזהה ${id})` : ""}.
• בצעי את תוכן הפקודה בלבד.
• אסור ליצור משימת agent חוזרת חדשה עם create_agent_task — גם אם התוכן נראה כמו בקשת "תזכירי לי" או תזכורת יומית. המשימה הזו כבר מתוזמנת.`;
}
