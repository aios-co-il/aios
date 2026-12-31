import { uploadAddress } from "../../_shared/agent-uploads/path.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { groupTargetFor } from "../chat-scope/send-target.ts";
import { otherFilesGoingOut, sendMessageFiles } from "./send-message-files.ts";

/** A phone typed as digits with the usual separators. */
const PHONE_PATTERN = /^\+?[\d\s\-()]{9,22}$/;

/** What a send with files adds: it is still going out when the tool answers. */
const FILES_NOTE =
  "The text and then the files go out in the background, 5 to 20 seconds apart. Check get_send_status with this log_id before you say they arrived, and never repeat the whole send: if a file is missing, tell the user which.";

/** What a blocked repeat says: the RPC answers it with the first send's log_id. */
const DUPLICATE_NOTE =
  "Nothing was sent now: the same message to this chat was already accepted in the last few minutes. Check get_send_status with this log_id, and do not send it again.";

type SendAsArgs = {
  contact_type: "group" | "phone";
  contact_id: string;
  message_text: string;
  files?: unknown;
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
  const files = await sendMessageFiles(supabase, tenantId, args);
  if ("error" in files) {
    return { success: false, error: files.error };
  }
  const { paths } = files;
  // An approved send is not turned away: its approval would be used up.
  if (paths.length && !context.approval?.approvalId) {
    const wait = await otherFilesGoingOut(supabase, tenantId);
    if (wait) {
      return { success: false, error: wait };
    }
  }
  // The RPC is generated into the types by the migration that adds it (aios#1711).
  const call = supabase.rpc.bind(supabase) as unknown as (
    fn: string,
    params: Record<string, unknown>,
  ) => Promise<{ data: SendAsReply | null; error: { message: string } | null }>;
  const { data, error } = await call("claude_send_as_david", {
    p_recipient: target.recipient,
    p_content: args.message_text,
    ...(paths.length
      ? {
          p_files: paths.map((path) =>
            uploadAddress(context.SUPABASE_URL, path),
          ),
        }
      : {}),
    // An approved queue row is the guard's proof (claude-send-as/approval-stamp.ts).
    p_requested_by: context.approval?.approvalId
      ? `approval:${context.approval.approvalId}`
      : "aios-mcp",
  });
  if (error) {
    console.warn("[send_message] claude_send_as_david refused", error.message);
    return { success: false, error: error.message };
  }
  if (data?.status === "duplicate") {
    return { sent_to: target.name, ...data, note: DUPLICATE_NOTE };
  }
  return {
    sent_to: target.name,
    ...data,
    ...(paths.length ? { files: paths.length, note: FILES_NOTE } : {}),
  };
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
