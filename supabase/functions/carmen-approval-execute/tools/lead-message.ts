import {
  OUTSIDE_SENDING_HOURS,
  sendApprovedMessage,
} from "../../_shared/lead-agent/approved-message.ts";
import { respond } from "../http.ts";
import { errorText, recordOutcome, type ApprovalRun } from "../run.ts";

/**
 * Sends the sales agent's approved message to the lead; a send that failed is not retried. A timed
 * message approved outside sending hours goes back to the queue, to be approved again in time.
 */
export async function sendLeadMessage(run: ApprovalRun): Promise<Response> {
  const { supabase, row } = run;
  let result: Awaited<ReturnType<typeof sendApprovedMessage>>;
  try {
    result = await sendApprovedMessage(supabase, row.tenant_id, row.tool_input);
  } catch (error) {
    // A check could not be read, so nothing was sent.
    return await recordOutcome(run, false, { error: errorText(error) });
  }
  if (result.error === OUTSIDE_SENDING_HOURS) {
    return await returnToQueue(run);
  }
  return await recordOutcome(run, result.sent, result);
}

async function returnToQueue({
  supabase,
  row,
}: ApprovalRun): Promise<Response> {
  const { error } = await supabase
    .from("agent_approval_queue")
    .update({ status: "pending", approved_by: null, approved_at: null })
    .eq("id", row.id)
    .eq("tenant_id", row.tenant_id)
    .eq("status", "executing");
  if (error) {
    throw error;
  }
  return respond({ error: OUTSIDE_SENDING_HOURS }, 409);
}
