import type { DbClient } from "../_shared/supabase-clients.ts";
import { getErrorMessage } from "../_shared/errors/error-message.ts";
import { normalizeCheckpoint } from "./checkpoint.ts";
import type { Database, TablesUpdate } from "../_shared/database.types.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { extractCampaignShutdownJob } from "../_shared/client-campaign-shutdown.ts";
import { OWN_PHONE } from "../_shared/claude-byo/reminder-proof.ts";
import { requireAuth } from "../_shared/security.ts";
import { taskCallerDenied } from "./task-caller.ts";
import {
  cancelledBeforeStart,
  releaseCancelledTask,
} from "./cancelled-task.ts";
import {
  corsHeaders,
  SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_URL,
} from "./config.ts";
import { agentRunDone } from "./steps/agent-done.ts";
import { agentRunFailed } from "./steps/agent-failed.ts";
import { callRunAiAgent, commandTextFor } from "./steps/call-agent.ts";
import { runCampaignShutdown } from "./steps/campaign-shutdown.ts";
import { requireTaskAgent } from "./steps/find-agent.ts";
import { deliverOwnClaudeReminder } from "./steps/own-claude-reminder.ts";
import { deliverOwnPhoneReminder } from "./steps/own-phone-reminder.ts";
import { deliverPulseReport } from "./steps/pulse-report.ts";
import { deliverReminder } from "./steps/reminder.ts";
import { respond, type TaskRun } from "./task-run.ts";

/** Runs one agent_tasks row for an authorised caller: a reminder, a pulse report, a shutdown job, or an AI run. */
export async function handleTask(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const auth = await requireAuth(req);
  if (!auth) {
    return respond({ error: "Unauthorized" }, 401);
  }

  const startTime = Date.now();

  try {
    const { task_id } = await req.json();
    if (!task_id) {
      throw new Error("task_id is required");
    }

    const supabase: DbClient = createClient<Database>(
      SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY,
    );

    // Load the task
    const { data: task, error: taskError } = await supabase
      .from("agent_tasks")
      .select("*")
      .eq("id", task_id)
      .maybeSingle();

    if (taskError || !task) {
      throw new Error(`Task not found: ${task_id}`);
    }

    // A user must belong to the task's tenant (and may need Carmen's main
    // brain); this function calls run-ai-agent as the service.
    const denied = await taskCallerDenied(supabase, auth, task);
    if (denied) {
      return denied;
    }

    if (task.status === "completed" || task.status === "failed") {
      return respond({ success: true, message: "Task already finished" });
    }

    if (cancelledBeforeStart(auth.kind, task)) {
      await releaseCancelledTask(supabase, task.id);
      return respond({ success: true, message: "Task was cancelled" });
    }

    const run = await startRun(supabase, task, task_id, startTime);
    return await runTask(run);
  } catch (error) {
    console.error("[run-agent-task] Error:", error);
    return respond({ success: false, error: getErrorMessage(error) }, 500);
  }
}

/** Marks the task running and counts this run; resumes from the result row's checkpoint. */
async function startRun(
  supabase: TaskRun["supabase"],
  task: TaskRun["task"],
  taskId: string,
  startTime: number,
): Promise<TaskRun> {
  await supabase
    .from("agent_tasks")
    .update({
      status: "running",
      started_at: task.started_at || new Date().toISOString(),
    } satisfies TablesUpdate<"agent_tasks">)
    .eq("id", taskId);

  const checkpoint = normalizeCheckpoint(task.result);
  const runCount = (task.run_count || 0) + 1;

  await supabase
    .from("agent_tasks")
    .update({
      run_count: runCount,
      last_run: new Date().toISOString(),
    } satisfies TablesUpdate<"agent_tasks">)
    .eq("id", taskId);
  return { supabase, task, taskId, checkpoint, runCount, startTime };
}

/** The run's job: deliver a WhatsApp reminder, send a pulse report, run a campaign shutdown, or run the AI agent. */
async function runTask(run: TaskRun): Promise<Response> {
  const reminderDelivery = run.checkpoint?.reminder_delivery;
  const reminderNotify = run.checkpoint?.notify;
  if (reminderDelivery?.message && reminderNotify?.surface === "whatsapp") {
    return await deliverReminder(run, reminderDelivery.message, reminderNotify);
  }

  // Also with its text missing: that reminder is refused, never run as AI work.
  if (reminderNotify?.surface === "own_claude") {
    return await deliverOwnClaudeReminder(
      run,
      String(reminderDelivery?.message ?? ""),
      reminderNotify,
    );
  }

  if (reminderNotify?.surface === OWN_PHONE) {
    return await deliverOwnPhoneReminder(
      run,
      String(reminderDelivery?.message ?? ""),
      reminderNotify,
    );
  }

  const pulseReport = run.checkpoint?.pulse_report;
  if (pulseReport) {
    return await deliverPulseReport(run, pulseReport);
  }

  const shutdownJob = extractCampaignShutdownJob(run.task);
  if (shutdownJob) {
    return await runCampaignShutdown(run, shutdownJob);
  }

  await requireTaskAgent(run);
  const commandText = commandTextFor(run);
  const response = await callRunAiAgent(run, commandText);
  const elapsed = Date.now() - run.startTime;
  if (!response.ok) {
    return await agentRunFailed(run, response);
  }
  return await agentRunDone(run, response, commandText, elapsed);
}
