import { requireOriginChatId } from "../../_shared/carmen-session-identity.ts";
import { isEchoOfLastReply, readActiveSession } from "./session-lookup.ts";

export type CarmenSessionCheck =
  { echo: true } | { echo: false; hasActiveCarmenSession: boolean };

async function readSessionTimeoutMinutes(
  supabase: any,
  activeSession: any,
): Promise<number> {
  if (!activeSession.automation_id) {
    return 60;
  }
  const { data: tStep } = await supabase
    .from("automation_flow_steps")
    .select("configuration")
    .eq("automation_id", activeSession.automation_id)
    .eq("step_type", "trigger")
    .limit(1)
    .maybeSingle();
  if (tStep?.configuration?.session_timeout_minutes != null) {
    return tStep.configuration.session_timeout_minutes;
  }
  return 60;
}

function endSession(supabase: any, sessionId: string) {
  return supabase
    .from("carmen_whatsapp_sessions")
    .update({ status: "ended", ended_at: new Date().toISOString() })
    .eq("id", sessionId);
}

/**
 * A live session: the end keyword closes it, any other message joins it and
 * carries its context to the agent. Returns whether it is still active.
 */
async function continueOrEndSession(
  supabase: any,
  activeSession: any,
  payloadData: any,
  logClose: boolean,
): Promise<boolean> {
  const msgText = (payloadData?.message_text || "").toLowerCase();
  const endKw = (activeSession.end_keyword || "סיימנו").toLowerCase();
  if (msgText.includes(endKw)) {
    await endSession(supabase, activeSession.id);
    payloadData._carmen_session_ended = true;
    if (logClose) {
      console.log(`[CARMEN] Session ${activeSession.id} closed by end keyword`);
    }
    return false;
  }
  payloadData._carmen_session_id = activeSession.id;
  payloadData._carmen_agent_id = activeSession.agent_id;
  payloadData._carmen_history = activeSession.conversation_history || [];
  await supabase
    .from("carmen_whatsapp_sessions")
    .update({ last_message_at: new Date().toISOString() })
    .eq("id", activeSession.id);
  return true;
}

async function applySessionTimeout(
  supabase: any,
  activeSession: any,
  payloadData: any,
): Promise<boolean> {
  const timeoutMinutes = await readSessionTimeoutMinutes(
    supabase,
    activeSession,
  );
  if (!(timeoutMinutes > 0 && activeSession.last_message_at)) {
    // No timeout configured: the session stays active.
    return continueOrEndSession(supabase, activeSession, payloadData, false);
  }
  const idleMs = Date.now() - new Date(activeSession.last_message_at).getTime();
  if (idleMs > timeoutMinutes * 60 * 1000) {
    await endSession(supabase, activeSession.id);
    console.log(
      `[CARMEN] Session ${activeSession.id} timed out after ${timeoutMinutes} min`,
    );
    return false;
  }
  return continueOrEndSession(supabase, activeSession, payloadData, true);
}

/**
 * Before keyword matching: an active Carmen session in this chat lets a
 * mid-session message through without the keyword. Writes the session context
 * into `payloadData`. `echo` means the message is Carmen's own reply.
 */
export async function checkCarmenSession(
  supabase: any,
  tenantId: string | undefined,
  payloadData: any,
): Promise<CarmenSessionCheck> {
  const chatId = payloadData?.chat_id || payloadData?.group_chat_id || "";
  const connectionUserId = payloadData?.connection_user_id || "";
  const origin = requireOriginChatId(chatId);
  if (!origin.ok) {
    return { echo: false, hasActiveCarmenSession: false };
  }
  const activeSession = await readActiveSession(
    supabase,
    tenantId as string,
    origin.chatId,
    connectionUserId,
  );
  if (!activeSession) {
    return { echo: false, hasActiveCarmenSession: false };
  }
  if (isEchoOfLastReply(activeSession, payloadData)) {
    console.log(
      "[CARMEN] Dropping echoed assistant reply for session",
      activeSession.id,
    );
    return { echo: true };
  }
  const hasActiveCarmenSession = await applySessionTimeout(
    supabase,
    activeSession,
    payloadData,
  );
  return { echo: false, hasActiveCarmenSession };
}
