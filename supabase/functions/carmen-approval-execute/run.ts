import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Json, Tables } from "../_shared/database.types.ts";
import { respond } from "./http.ts";

/** A row this call claimed ('executing'), with who approved it. */
export interface ApprovalRun {
  supabase: SupabaseClient;
  row: Tables<"agent_approval_queue">;
  approvalId: string;
  approvedBy: string | null;
}

/** Runs one approved tool and answers the caller. */
export type ToolHandler = (run: ApprovalRun) => Promise<Response>;

/** An approved tool's input fields, as the model wrote them. */
export type ToolInput = Record<string, unknown>;

/** The row's tool_input ({} when empty). */
export function toolInput(run: ApprovalRun): ToolInput {
  return (run.row.tool_input as ToolInput | null) || {};
}

/** A thrown value's message, or the value itself (PostgREST errors are plain objects). */
export function errorText(e: unknown): string {
  return String((e as { message?: unknown } | null)?.message || e);
}

/** Input checks failed before anything ran: the row is failed and the caller gets 400 { error }. */
export async function refuseInput(
  run: ApprovalRun,
  error: string,
): Promise<Response> {
  await run.supabase
    .from("agent_approval_queue")
    .update({
      status: "failed",
      executed_at: new Date().toISOString(),
      execution_result: { error },
    })
    .eq("id", run.approvalId);
  return respond({ error }, 400);
}

/** Records the outcome on the row and answers { success, result, approval_id }. */
export async function recordOutcome(
  run: ApprovalRun,
  ok: boolean,
  result: unknown,
): Promise<Response> {
  const { supabase, row, approvalId, approvedBy } = run;
  await supabase
    .from("agent_approval_queue")
    .update({
      status: ok ? "executed" : "failed",
      approved_by: approvedBy || row.requested_by,
      approved_at: row.approved_at || new Date().toISOString(),
      executed_at: new Date().toISOString(),
      execution_result: result as Json,
    })
    .eq("id", approvalId);
  return respond(
    { success: ok, result, approval_id: approvalId },
    ok ? 200 : 400,
  );
}

/** Runs `attempt`; a throw records { error } as failed instead of escaping. */
export async function recordAttempt(
  run: ApprovalRun,
  attempt: () => Promise<unknown>,
): Promise<Response> {
  let result: unknown = null;
  let failed = false;
  try {
    result = await attempt();
  } catch (e) {
    failed = true;
    result = { error: errorText(e) };
  }
  return await recordOutcome(run, !failed, result);
}
