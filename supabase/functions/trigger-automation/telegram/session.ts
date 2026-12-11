import { requireOriginChatId } from "../../_shared/carmen-session-identity.ts";

function nextHistory(
  existingSession: any,
  pendingHistory: any,
  userMsg: string,
  agentOutput: string,
): Array<any> {
  const prevHistory: Array<any> = existingSession?.conversation_history || [];
  return (
    pendingHistory || [
      ...prevHistory,
      { role: "user", content: userMsg, ts: new Date().toISOString() },
      { role: "assistant", content: agentOutput, ts: new Date().toISOString() },
    ]
  );
}

async function writeHistory(
  supabase: any,
  tenantId: string,
  chatId: string,
  existingSession: any,
  updatedHistory: Array<any>,
) {
  if (existingSession) {
    await supabase
      .from("whatsapp_sessions")
      .update({
        conversation_history: updatedHistory,
        last_message_at: new Date().toISOString(),
      })
      .eq("id", existingSession.id);
    return;
  }
  await supabase.from("whatsapp_sessions").insert({
    tenant_id: tenantId,
    chat_id: chatId,
    conversation_history: updatedHistory,
    status: "active",
    last_message_at: new Date().toISOString(),
  });
}

/**
 * After a Telegram step: saves the chat's conversation history, keyed by chat
 * id (never the speaker's phone, which would merge the groups they are in),
 * and shares it with later steps through `payloadData._session_history`.
 * Returns the step's new response, or null when nothing was saved.
 */
export async function saveTelegramStepSession(
  supabase: any,
  tenantId: string,
  payloadData: any,
  previousStepOutput: any,
) {
  const originSession = requireOriginChatId(
    payloadData?.chat_id || payloadData?.group_chat_id,
  );
  const chatId = originSession.ok ? originSession.chatId : "";
  const agentOutput = previousStepOutput?.output || "";
  const userMsg = payloadData?.message_text || payloadData?.text || "";
  const pendingHistory = payloadData?._pending_session_history;
  if (!chatId || !(agentOutput || pendingHistory)) {
    return null;
  }
  const { data: existingSession } = await supabase
    .from("whatsapp_sessions")
    .select("id, conversation_history")
    .eq("tenant_id", tenantId)
    .eq("chat_id", chatId)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const updatedHistory = nextHistory(
    existingSession,
    pendingHistory,
    userMsg,
    agentOutput,
  );
  await writeHistory(
    supabase,
    tenantId,
    chatId,
    existingSession,
    updatedHistory,
  );
  payloadData._session_history = updatedHistory;
  return { saved: true, turns: updatedHistory.length / 2 };
}
