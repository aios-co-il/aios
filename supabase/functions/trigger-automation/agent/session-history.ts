import { requireOriginChatId } from "../../_shared/carmen-session-identity.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { AgentPayload, AgentResponse, HistoryTurn } from "./types.ts";

/**
 * The conversation so far, only from THIS chat's session in the last 30
 * minutes. Never restored by speaker phone: the same person is in many
 * groups. A restored history is also kept on the payload.
 */
export async function restoreCarmenHistory(
  supabase: Pick<DbClient, "from">,
  tenantId: string,
  payloadData: AgentPayload,
): Promise<Array<HistoryTurn>> {
  const known: Array<HistoryTurn> = payloadData?._carmen_history || [];
  if (known.length !== 0) {
    return known;
  }
  const originChat = requireOriginChatId(
    payloadData?.chat_id || payloadData?.group_chat_id || "",
  );
  if (!originChat.ok) {
    return known;
  }

  const freshSince = new Date(Date.now() - 30 * 60_000).toISOString();
  let previousSessionQuery = supabase
    .from("carmen_whatsapp_sessions")
    .select("id, conversation_history, last_message_at")
    .eq("tenant_id", tenantId)
    .eq("chat_id", originChat.chatId)
    .gte("last_message_at", freshSince)
    .order("last_message_at", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1);
  if (payloadData?.connection_user_id) {
    previousSessionQuery = previousSessionQuery.eq(
      "connection_user_id",
      payloadData.connection_user_id,
    );
  }
  if (payloadData?._carmen_session_id) {
    previousSessionQuery = previousSessionQuery.neq(
      "id",
      payloadData._carmen_session_id,
    );
  }

  const { data: previousSession } = await previousSessionQuery.maybeSingle();
  const previousHistory = Array.isArray(previousSession?.conversation_history)
    ? previousSession.conversation_history
    : [];
  if (previousHistory.length === 0) {
    return known;
  }
  payloadData._carmen_history = previousHistory;
  console.log(
    `[CARMEN] Restored ${previousHistory.length} history items from recent session ${previousSession?.id}`,
  );
  return previousHistory;
}

/**
 * After the agent answers, the turn joins the history: on the payload for a
 * later whatsapp_session step, and on the Carmen session when there is one.
 */
export async function saveAgentTurn(
  supabase: Pick<DbClient, "from">,
  payloadData: AgentPayload,
  carmenHistory: Array<HistoryTurn>,
  commandText: string,
  agentResponse: AgentResponse | null,
) {
  if (!agentResponse?.output) {
    return;
  }
  const updatedHistory = [
    ...carmenHistory,
    { role: "user", content: commandText, ts: new Date().toISOString() },
    {
      role: "assistant",
      content: agentResponse.output,
      ts: new Date().toISOString(),
    },
  ];
  payloadData._pending_session_history = updatedHistory;
  if (payloadData?._carmen_session_id) {
    await supabase
      .from("carmen_whatsapp_sessions")
      .update({
        conversation_history: updatedHistory,
        last_message_at: new Date().toISOString(),
      })
      .eq("id", payloadData._carmen_session_id);
  }
}
