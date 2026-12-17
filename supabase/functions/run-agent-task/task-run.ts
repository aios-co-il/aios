import type { DbClient } from "../_shared/supabase-clients.ts";
import type { CampaignShutdownJob } from "../_shared/client-campaign-shutdown.ts";
import type { Tables, Json } from "../_shared/database.types.ts";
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
};

/** What earlier runs left on the task's result row. */
export type TaskCheckpoint = {
  conversation_history?: Array<Json>;
  total_tool_calls?: number;
  tool_log?: Array<Json>;
  notify?: TaskNotify;
  reminder_delivery?: { message?: Json };
  final_output?: string;
  last_output?: string;
  error?: string;
  last_error?: string;
  run_count?: number;
  execution_time_ms?: number;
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

/** Puts the task back to pending with `error` noted, and answers 502 retrying. */
export async function requeueForRetry(
  run: TaskRun,
  error: string,
  extra: { campaign_shutdown_job?: CampaignShutdownJob } = {},
): Promise<Response> {
  await run.supabase
    .from("agent_tasks")
    .update({
      status: "pending",
      last_run: null,
      result: {
        ...run.checkpoint,
        last_error: error,
        run_count: run.runCount,
        ...extra,
      },
    })
    .eq("id", run.taskId);
  return respond({ success: false, error, retrying: true }, 502);
}

/**
 * The notify target set by spawnSubagent on the initial result row, kept so the
 * final output can go back to the originating WhatsApp chat.
 */
export function preservedNotify(run: TaskRun): TaskNotify | null {
  return (
    run.checkpoint?.notify ||
    (run.task.result as { notify?: TaskNotify } | null)?.notify ||
    null
  );
}
