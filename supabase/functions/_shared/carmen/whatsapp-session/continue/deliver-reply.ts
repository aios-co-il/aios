import type { SessionTurn } from "../../../carmen-session-history.ts";
import { syncCarmenToAIConversation } from "../conversation-sync.ts";
import type { CarmenHandleResult, CarmenSessionRow } from "../contracts.ts";
import { DUAL_CARMEN_SKIP } from "../dual-carmen.ts";
import { looksLikeInstructionReport } from "../history-filter.ts";
import { logCarmenAutomationRun } from "../run-log.ts";
import type { RoutedTurn } from "../turn/contracts.ts";
import { touchSession } from "../turn/session-touch.ts";

/** Stores and sends the brain's answer, unless it defers or only reports instructions. */
export async function deliverSessionReply(
  turn: RoutedTurn,
  session: CarmenSessionRow,
  updatedHistory: Array<SessionTurn>,
  carmenResponse: string,
): Promise<CarmenHandleResult> {
  const { ctx, supabase, chatId } = turn;
  // Dual-Carmen groups: the model deferred to the other org's Carmen — stay silent.
  if (carmenResponse.includes(DUAL_CARMEN_SKIP)) {
    console.log("[carmen] dual-carmen skip (continue)", {
      session: session.id,
      chatId,
    });
    await touchSession(supabase, session.id);
    return { handled: true, outcome: "deferred_to_other_carmen" };
  }

  // Output guard: if Carmen is about to "report" instructions, suppress it.
  if (looksLikeInstructionReport(carmenResponse)) {
    console.log("[carmen] Suppressing instruction-report reply", {
      session: session.id,
    });
    await touchSession(supabase, session.id);
    return { handled: true, outcome: "active" };
  }

  updatedHistory.push({
    role: "assistant",
    content: carmenResponse,
    timestamp: new Date().toISOString(),
  });

  await supabase
    .from("carmen_whatsapp_sessions")
    .update({
      conversation_history: updatedHistory,
      last_message_at: new Date().toISOString(),
    })
    .eq("id", session.id);
  await turn.routedSend(chatId, carmenResponse);
  await syncCarmenToAIConversation(supabase, session, updatedHistory);
  await logCarmenAutomationRun(
    supabase,
    session.automation_id || turn.automation?.id,
    true,
    {
      source: "carmen_session",
      mode: "continue",
      chat_id: chatId,
      phone: ctx.phoneNumber,
      sender_name: ctx.senderName,
      message: ctx.messageText,
      is_group: ctx.isGroup,
    },
    carmenResponse,
    null,
    turn.startedAt,
  );
  return { handled: true, outcome: "active" };
}
