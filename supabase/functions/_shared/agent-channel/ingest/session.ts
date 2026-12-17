import type { CallbackPayload, ChannelProvider } from "../types.ts";
import { getRunningSession, loadSession, serviceClient } from "../store.ts";
import { channelReplyNotFound } from "./errors.ts";

/** The session a callback answers: by its id, else the conversation's running one. */
export async function resolveSession(
  sb: ReturnType<typeof serviceClient>,
  payload: CallbackPayload,
  origin: ChannelProvider,
) {
  if (payload.session_id) {
    const byId = await loadSession(sb, payload.session_id);
    if (byId) {
      return byId;
    }
    throw channelReplyNotFound();
  }
  if (
    !payload.conversation_id ||
    origin === "internal" ||
    origin === "parliament"
  ) {
    return null;
  }
  return await getRunningSession(sb, payload.conversation_id, origin);
}

/** The tenant that owns a conversation, when neither payload nor session names one. */
export async function conversationTenant(
  sb: ReturnType<typeof serviceClient>,
  conversationId: string,
): Promise<string | null> {
  const { data } = await sb
    .from("ai_conversations")
    .select("tenant_id")
    .eq("id", conversationId)
    .maybeSingle();
  return (data as { tenant_id?: string } | null)?.tenant_id || null;
}
