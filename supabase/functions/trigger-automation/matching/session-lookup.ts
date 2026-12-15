/** The latest active session in this chat; the speaker's phone is not used. */
export async function readActiveSession(
  supabase: any,
  tenantId: string,
  chatId: string,
  connectionUserId: string,
) {
  // Lookup by chat JID only. Phone is the last speaker — filtering on it
  // dropped the same group when a different member spoke, and matching
  // phone across chats would steal another group's session.
  const sessionQuery = supabase
    .from("carmen_whatsapp_sessions")
    .select(
      "id, agent_id, conversation_history, end_keyword, last_message_at, automation_id",
    )
    .eq("tenant_id", tenantId)
    .eq("status", "active")
    .eq("chat_id", chatId);
  if (connectionUserId) {
    sessionQuery.eq("connection_user_id", connectionUserId);
  }
  const { data: activeSession } = await sessionQuery
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return activeSession;
}

/** The provider echoing Carmen's own last reply back as an incoming message. */
export function isEchoOfLastReply(
  activeSession: any,
  payloadData: any,
): boolean {
  const hist = activeSession.conversation_history || [];
  const lastAssistant = [...hist]
    .reverse()
    .find((m: any) => m?.role === "assistant");
  const incomingText = String(payloadData?.message_text || "").trim();
  const lastText = String(lastAssistant?.content || "").trim();
  return Boolean(
    incomingText &&
    lastText &&
    (incomingText === lastText ||
      lastText.startsWith(incomingText) ||
      incomingText.startsWith(lastText)),
  );
}
