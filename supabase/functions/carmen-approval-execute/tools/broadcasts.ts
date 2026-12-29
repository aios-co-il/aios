import { inputText } from "./input-text.ts";
import { markApprovalFailed } from "../decision.ts";
import { reply } from "../http.ts";
import {
  recordOutcome,
  refuseInput,
  toolInput,
  type ApprovalRun,
} from "../run.ts";
import {
  BroadcastEnqueueError,
  invokeBroadcastEnqueue,
  sendApprovedBroadcast,
} from "../../_shared/broadcast/start-broadcast.ts";

/** Enqueues the approved broadcast now; a refused enqueue fails the row with 400. */
export async function sendBroadcastNow(run: ApprovalRun): Promise<Response> {
  const { supabase, row } = run;
  const inp = row.tool_input;
  if (
    !inp ||
    typeof inp !== "object" ||
    Array.isArray(inp) ||
    typeof inp.broadcast_id !== "string"
  ) {
    throw new Error("missing_broadcast_id");
  }
  const broadcastId = inp.broadcast_id;
  let result;
  try {
    result = await sendApprovedBroadcast(
      supabase,
      row.tenant_id,
      broadcastId,
      (revision) => invokeBroadcastEnqueue(supabase, broadcastId, revision),
    );
  } catch (error) {
    if (!(error instanceof BroadcastEnqueueError)) {
      throw error;
    }
    await markApprovalFailed(supabase, row, error.detail);
    return reply({
      status: 400,
      body: { error: "enqueue_failed", detail: error.detail },
    });
  }
  return await recordOutcome(run, true, result);
}

/** Sets the broadcast to scheduled at the approved time. */
export async function scheduleBroadcast(run: ApprovalRun): Promise<Response> {
  const inp = toolInput(run);
  const scheduledAt = inputText(inp.scheduled_at);
  if (!inp.broadcast_id || !inp.scheduled_at || scheduledAt === undefined) {
    return await refuseInput(run, "missing_params");
  }
  const { error: upErr } = await run.supabase
    .from("broadcasts")
    .update({ status: "scheduled", scheduled_at: scheduledAt })
    .eq("id", inp.broadcast_id);
  const result = upErr
    ? { error: upErr.message }
    : {
        success: true,
        broadcast_id: inp.broadcast_id,
        scheduled_at: scheduledAt,
      };
  return await recordOutcome(run, !upErr, result);
}

/** Cancels the broadcast. */
export async function cancelBroadcast(run: ApprovalRun): Promise<Response> {
  const inp = toolInput(run);
  if (!inp.broadcast_id) {
    return await refuseInput(run, "missing_broadcast_id");
  }
  const { error: upErr } = await run.supabase
    .from("broadcasts")
    .update({ status: "canceled" })
    .eq("id", inp.broadcast_id);
  const result = upErr
    ? { error: upErr.message }
    : { success: true, broadcast_id: inp.broadcast_id, status: "canceled" };
  return await recordOutcome(run, !upErr, result);
}
