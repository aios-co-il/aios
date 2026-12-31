import type { DbClient } from "../_shared/supabase-clients.ts";
import type { CampaignShutdownJob } from "../_shared/client-campaign-shutdown.ts";
import type { Tables, TablesUpdate } from "../_shared/database.types.ts";
import type { readTaskCheckpoint } from "./checkpoint-fields.ts";
import { corsHeaders } from "./config.ts";

/** Where a task's output goes back to, as Carmen stored it: the WhatsApp chat it was started from. */
export type TaskNotify = {
  surface?: string;
  chat_id: string;
  is_group?: boolean;
  tenant_id: string;
  automation_id?: string | null;
  connection_user_id: string | null;
  phone_number?: string | null;
  /** Set on an own_claude reminder: AIOS itself saved it (_shared/claude-byo/reminder-proof.ts). */
  proof?: string;
};

/** What earlier runs left on the task's result row. */
export type TaskCheckpoint = Omit<
  Partial<ReturnType<typeof readTaskCheckpoint>>,
  "notify"
> & {
  notify?: TaskNotify;
  completed?: boolean;
};

/** One run of an agent_tasks row, after it was marked running. */
export interface TaskRun {
  supabase: DbClient;
  task: Tables<"agent_tasks">;
  taskId: string;
  checkpoint: TaskCheckpoint;
  runCount: number;
  startTime: number;
}

/** `body` as JSON with this function's CORS headers. */
export function respond(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/**
 * Puts the task back to pending with `error` noted, and answers 502 retrying. A recurring task runs
 * again at `nextRun` when one is given, else at its next slot.
 */
export async function requeueForRetry(
  run: TaskRun,
  error: string,
  extra: { campaign_shutdown_job?: CampaignShutdownJob } = {},
  nextRun?: string,
): Promise<Response> {
  const { error: updateError } = await run.supabase
    .from("agent_tasks")
    .update({
      status: "pending",
      last_run: null,
      ...(nextRun && { next_run: nextRun }),
      result: {
        ...run.checkpoint,
        last_error: error,
        run_count: run.runCount,
        ...extra,
      },
    } satisfies TablesUpdate<"agent_tasks">)
    .eq("id", run.taskId);
  if (updateError) {
    console.error(
      `[run-agent-task] ${run.taskId} not requeued: ${updateError.message}`,
    );
  }
  return respond({ success: false, error, retrying: true }, 502);
}

/**
 * The notify target set by spawnSubagent on the initial result row, kept so the
 * final output can go back to the originating WhatsApp chat.
 */
export function preservedNotify(run: TaskRun): TaskNotify | null {
  return run.checkpoint.notify || null;
}
