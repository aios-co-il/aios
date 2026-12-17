import type { RunState } from "./state.ts";

/** Stops scheduled runs from re-scheduling themselves via create_agent_task. */
export function appendScheduledTaskRunGuards(run: RunState): void {
  if (run.input.surface !== "task") {
    return;
  }
  const id =
    typeof run.input.bodyJson.agent_task_id === "string"
      ? run.input.bodyJson.agent_task_id.trim()
      : "";
  if (!id) {
    return;
  }
  run.systemPrompt += `\n\n=== הרצת משימה מתוזמנת (agent_tasks) ===
את מריצה משימה שכבר מוגדרת ומתוזמנת (מזהה ${id}).
• בצעי את תוכן הפקודה בלבד.
• אסור ליצור משימת agent חוזרת חדשה עם create_agent_task — גם אם התוכן נראה כמו בקשת "תזכירי לי" או תזכורת יומית.
• אם צריך לעדכן זמן או תוכן — השתמשי בכלי עדכון המשימה, לא ביצירה מחדש.`;
}
