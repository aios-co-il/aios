import {
  SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_URL,
  UI_TASK_MODES,
} from "../config.ts";
import type { TaskRun } from "../task-run.ts";

/** The command for this run: the task itself, or a "continue where you stopped" note. */
export function commandTextFor(run: TaskRun): string {
  const { task, runCount } = run;
  const history = run.checkpoint.conversation_history || [];
  let commandText = task.description || task.title;
  if (history.length > 0) {
    commandText = `המשך את המשימה שהתחלת. הנה ההקשר: ${task.description || task.title}\n\nאתה ממשיך ריצה קודמת (ריצה מספר ${runCount}). המשך מהנקודה שהפסקת — אל תתחיל מחדש.`;
  } else if (task.schedule_type === "recurring" || task.cron_expression) {
    commandText =
      `הרצת משימה מתוזמנת קיימת — בצעי את התוכן הבא בלבד. ` +
      `אסור לקרוא ל-create_agent_task כדי ליצור תזכורת חוזרת נוספת; המשימה כבר קיימת במערכת.\n\n` +
      commandText;
  }
  return commandText;
}

/** Runs the task's command through run-ai-agent as the service. */
export async function callRunAiAgent(
  run: TaskRun,
  commandText: string,
): Promise<Response> {
  const { task, taskId, runCount } = run;
  const previousHistory = run.checkpoint.conversation_history || [];
  // Get user context for the task
  const userId = task.created_by || "system";

  console.log(
    `[run-agent-task] Starting task ${taskId}, run #${runCount}, history: ${previousHistory.length} msgs`,
  );

  return await fetch(`${SUPABASE_URL}/functions/v1/run-ai-agent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      // Internal service-to-service call: run-ai-agent's requireAuth accepts
      // the service-role key (or a user JWT) — the anon key is neither and 401s.
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    },
    body: JSON.stringify({
      tenant_id: task.tenant_id,
      agent_id: task.agent_id,
      command_text: commandText,
      user_id: userId,
      conversation_history: previousHistory,
      surface: "task",
      agent_task_id: taskId,
      // Per-task executor engine chosen in Carmen's tasks panel.
      ...(task.engine_model ? { model_override: task.engine_model } : {}),
      ...(Array.isArray(task.task_skills) && task.task_skills.length
        ? { task_skills: task.task_skills }
        : {}),
      // Only the specialist modes chosen in the tasks UI; internal markers
      // such as "agent" / "background" / "anomaly_alert" stay server-side.
      ...(UI_TASK_MODES.has(task.task_mode ?? "")
        ? { task_mode: task.task_mode }
        : {}),
    }),
  });
}
