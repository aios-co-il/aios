// What proves a send in a person's name was approved: the send_message row of
// agent_approval_queue in send_ref, in the sending tenant, that the person
// approved for this very group and that is running or ran moments ago.
// claude-send-as stamps approved_send only when that row's text is the text
// it sends (claude-send-as/approval-stamp.ts).
import type { DbClient } from "../supabase-clients.ts";
import { asUuidOrNull } from "../uuid.ts";
import type { ClientSendRefusal, ClientSendRequest } from "./types.ts";

type ProofDb = Pick<DbClient, "from">;

/** How long after it ran an approval still proves its send. */
export const APPROVED_SEND_WINDOW_MS = 15 * 60 * 1000;

/** Why an approved_send is refused, or null when its approval proves it. */
export async function approvedSendRefusal(
  db: ProofDb,
  request: ClientSendRequest,
  now: () => number = Date.now,
): Promise<ClientSendRefusal | null> {
  const approvalId = asUuidOrNull(request.sendRef);
  if (!approvalId) {
    return "proof_missing";
  }
  const { data, error } = await db
    .from("agent_approval_queue")
    .select("tool_input, approved_at, executed_at")
    .eq("id", approvalId)
    .eq("tenant_id", request.tenantId)
    .eq("action_type", "agent_direct_tool")
    .eq("tool_name", "send_message")
    .in("status", ["executing", "executed"])
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    return "proof_invalid";
  }
  // A row still executing has no executed_at; its approval starts the window.
  const ranAt = Date.parse(data.executed_at ?? data.approved_at ?? "");
  if (!Number.isFinite(ranAt) || now() - ranAt > APPROVED_SEND_WINDOW_MS) {
    return "proof_invalid";
  }
  const input = (data.tool_input ?? {}) as Record<string, unknown>;
  const approvedGroup =
    input.contact_type === "group" ? asUuidOrNull(input.contact_id) : null;
  return approvedGroup && approvedGroup === request.groupId
    ? null
    : "subject_mismatch";
}
