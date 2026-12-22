import { sendApprovedMessage } from "../../_shared/lead-agent/approved-message.ts";
import { recordOutcome, type ApprovalRun } from "../run.ts";

/** Sends the sales agent's approved message to the lead; a send that failed is not retried. */
export async function sendLeadMessage(run: ApprovalRun): Promise<Response> {
  const { supabase, row } = run;
  const result = await sendApprovedMessage(
    supabase,
    row.tenant_id,
    row.tool_input,
  );
  return await recordOutcome(run, result.sent, result);
}
