import type { ToolExecutionContext } from "../tool-context.ts";
import { groupTargetFor } from "../chat-scope/send-target.ts";

/** A phone typed as digits with the usual separators. */
const PHONE_PATTERN = /^\+?[\d\s\-()]{9,22}$/;

type SendAsArgs = {
  contact_type: "group" | "phone";
  contact_id: string;
  message_text: string;
};

/** The reply of public.claude_send_as_david (aios#1711). */
type SendAsReply = { status: string; log_id?: string; chat_id?: string };

/**
 * send_message to a WhatsApp group or a free phone: a send in David's own
 * name through claude_send_as_david, which holds the rate limit, the
 * duplicate window and the log, and follows his line to the gateway. Only a
 * call from carmen-tools-mcp (surface agent_direct, and after David's
 * approval) may send in his name.
 */
export async function executeSendAsDavid(
  args: SendAsArgs,
  context: ToolExecutionContext,
) {
  const { supabase, tenantId, surface } = context;

  if (surface !== "agent_direct") {
    return {
      success: false,
      error: "שליחה לקבוצה או למספר חופשי בשם דוד אפשרית רק דרך כלי ה-MCP",
    };
  }
  const target = await recipientFor(args, context, tenantId);
  if ("error" in target) {
    return { success: false, error: target.error };
  }
  // The RPC is generated into the types by the migration that adds it (aios#1711).
  const call = supabase.rpc.bind(supabase) as unknown as (
    fn: string,
    params: Record<string, unknown>,
  ) => Promise<{ data: SendAsReply | null; error: { message: string } | null }>;
  const { data, error } = await call("claude_send_as_david", {
    p_recipient: target.recipient,
    p_content: args.message_text,
    // An approved queue row is the guard's proof (claude-send-as/approval-stamp.ts).
    p_requested_by: context.approval?.approvalId
      ? `approval:${context.approval.approvalId}`
      : "aios-mcp",
  });
  if (error) {
    console.warn("[send_message] claude_send_as_david refused", error.message);
    return { success: false, error: error.message };
  }
  return { sent_to: target.name, ...data };
}

/** The chat to send to and its display name, or why there is none. */
async function recipientFor(
  args: SendAsArgs,
  context: ToolExecutionContext,
  tenantId: string,
): Promise<{ recipient: string; name: string } | { error: string }> {
  if (args.contact_type === "phone") {
    const phone = String(args.contact_id || "").trim();
    if (!PHONE_PATTERN.test(phone)) {
      console.warn("[send_message] refused a malformed phone number");
      return { error: "מספר טלפון לא תקין" };
    }
    return { recipient: phone, name: phone };
  }
  const group = await groupTargetFor(
    context.supabase,
    args.contact_id,
    tenantId,
  );
  if (!group) {
    return { error: "הקבוצה לא נמצאה או חסומה. אפשר list_wa_groups" };
  }
  return {
    recipient: group.groupChatId,
    name: group.groupName ?? group.groupId,
  };
}
