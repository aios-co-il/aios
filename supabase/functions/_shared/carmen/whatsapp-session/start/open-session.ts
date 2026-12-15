import { findActiveCarmenSession } from "../active-session.ts";
import type { CarmenHandleResult, CarmenSessionRow } from "../contracts.ts";
import type { RoutedTurn } from "../turn/contracts.ts";
import { touchSession } from "../turn/session-touch.ts";

/** Opens the chat's session, or ends the turn when another webhook opened it first. */
export async function openSession(
  turn: RoutedTurn,
  agentId: string,
  endKeyword: string,
): Promise<CarmenHandleResult | CarmenSessionRow> {
  const { ctx, supabase, chatId, automation } = turn;
  // Sessions opened through open-member-groups mode are direct-address-only for
  // their whole lifetime (see the open_group gate in the continuation branch).
  const openGroupStart =
    turn.groupScope?.allowed === true && turn.groupScope.openGroupStart;
  const { data: newSession, error: sessionError } = await supabase
    .from("carmen_whatsapp_sessions")
    .insert({
      tenant_id: ctx.tenantId,
      chat_id: chatId,
      phone: ctx.phoneNumber,
      sender_name: ctx.senderName || null,
      agent_id: agentId,
      connection_user_id: ctx.connectionUserId,
      conversation_history: [],
      status: "active",
      started_by_keyword: ctx.messageText,
      end_keyword: endKeyword,
      automation_id: automation.id,
      // Source identity: which channel opened this session, and whether it runs
      // in open-member-groups (direct-address-only) mode.
      integration_id: ctx.integrationId || null,
      open_group: openGroupStart,
    })
    .select()
    .single();
  if (!sessionError && newSession) {
    return newSession;
  }

  // 23505 = unique_violation on the "one active session per chat" partial index:
  // another concurrent webhook invocation already opened the session for this chat.
  // Treat that as success and let the existing session take this turn — never create
  // a duplicate or surface an error to the user.
  if (sessionError?.code === "23505") {
    const raced = await deferToRacingSession(turn);
    if (raced) {
      return raced;
    }
  }
  console.error("Failed to create Carmen session:", sessionError);
  await turn.routedSend(
    chatId,
    "מצטערת, אירעה שגיאה בהפעלת השיחה. נסה שוב בעוד מספר שניות.",
  );
  return { handled: true, outcome: "error" };
}

/** The result when a concurrent turn's session exists; null to report the failure. */
async function deferToRacingSession(
  turn: RoutedTurn,
): Promise<CarmenHandleResult | null> {
  const { ctx, supabase, chatId, idleMinutes } = turn;
  let existing: CarmenSessionRow | null;
  try {
    existing = await findActiveCarmenSession(
      supabase,
      ctx.tenantId,
      chatId,
      ctx.connectionUserId,
      idleMinutes,
      ctx.integrationId,
    );
  } catch (error) {
    console.error("[carmen] cannot resolve session creation race", error);
    return { handled: true, outcome: "error" };
  }
  if (!existing) {
    return null;
  }
  console.log(
    "[carmen] Lost create race — deferring to existing active session",
    { session: existing.id, chatId },
  );
  await touchSession(supabase, existing.id);
  return { handled: true, outcome: "active" };
}
