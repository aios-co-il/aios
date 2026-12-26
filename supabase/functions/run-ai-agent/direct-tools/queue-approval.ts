import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Json } from "../../_shared/database.types.ts";
import { pinFiles } from "../approvals/pin-files.ts";
import { json } from "./response.ts";

/** One queued direct-tool call, as David is told about it. */
export type QueuedApproval = {
  tenantId: string;
  approvalId: string;
  /** Who asked: the user whose key or session made the call. */
  userId: string;
  caller: string;
  name: string;
  args: Record<string, unknown>;
};

/**
 * Tells the requester a call waits for them; best effort, never throws.
 * True only when the WhatsApp was sent.
 */
export type ApprovalNotifier = (
  db: DbClient,
  queued: QueuedApproval,
) => Promise<boolean>;

/**
 * Queues a direct-tool call for David's approval and tells him on WhatsApp,
 * so he can answer Carmen "מאשר" instead of finding it in the app. Its files are
 * copied first, so the ones he sees are the ones that go out.
 */
export async function queueDirectToolApproval(
  supabase: DbClient,
  input: {
    tenantId: string;
    agentId: string;
    userId: string;
    caller: string;
    callerRole: string | null;
    name: string;
    args: Record<string, unknown>;
  },
  notify?: ApprovalNotifier,
): Promise<Response> {
  const { tenantId, caller, name } = input;
  const pinned = await pinFiles(supabase, tenantId, name, input.args);
  if ("error" in pinned) {
    return json({ result: { error: pinned.error } });
  }
  const { args } = pinned;
  const { data: aq, error: aqErr } = await supabase
    .from("agent_approval_queue")
    .insert({
      tenant_id: tenantId,
      agent_id: input.agentId,
      requested_by: input.userId,
      action_type: "agent_direct_tool",
      title: `${caller} → ${name}`,
      description: `${caller} ביקש להפעיל את ${name} ישירות — דורש אישור`,
      tool_name: name,
      tool_input: args as Json,
      context: { caller, caller_role: input.callerRole },
      status: "pending",
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    })
    .select("id")
    .single();

  if (aqErr) {
    return json({ error: aqErr.message }, 500);
  }

  const notified = notify
    ? await notify(supabase, {
        tenantId,
        approvalId: aq.id,
        userId: input.userId,
        caller,
        name,
        args,
      })
    : false;

  return json({
    result: {
      pending_approval: true,
      approval_id: aq.id,
      notified_on_whatsapp: notified,
      message: notified
        ? "Queued for approval (AIOS approvals). The requester, who may approve it, was sent the request on WhatsApp and approves it by answering Carmen with its code. Do not retry or work around it; tell them what you queued."
        : "Queued for approval in the AIOS approvals bell. No WhatsApp notice was confirmed sent (it may have failed or timed out), so tell the approver what you queued. Do not retry or work around it.",
    },
  });
}
