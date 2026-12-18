import {
  buildCarmenMergedHistory,
  sessionHistoryEntries,
  type SessionTurn,
} from "../../../carmen-session-history.ts";
import {
  whatsappPictureBucket,
  withInboundPicture,
} from "../../whatsapp-picture/turn.ts";
import { fetchRecentChatContext } from "../chat-context.ts";
import type { CarmenHandleResult, CarmenSessionRow } from "../contracts.ts";
import { runCarmenAI } from "../run-ai.ts";
import { buildGroupNotes, isolationNote } from "../turn/brain-notes.ts";
import type { CallerFacts, RoutedTurn } from "../turn/contracts.ts";
import { touchSession } from "../turn/session-touch.ts";
import { settleUnaddressedTurn } from "../../voice-retry.ts";
import { isVoiceTranscriptionFailure } from "../../../wa-voice-resolve.ts";
import { settleWithoutReply } from "./guards.ts";
import { deliverSessionReply } from "./deliver-reply.ts";

/** Answers a turn inside the chat's live session. */
export async function continueSession(
  turn: RoutedTurn,
  caller: CallerFacts,
  session: CarmenSessionRow,
): Promise<CarmenHandleResult> {
  const history = sessionHistoryEntries(session.conversation_history);
  const settled = await settleWithoutReply(turn, session, history);
  if (settled) {
    return settled;
  }

  // Ask for a resend directly rather than calling the brain (which also fails
  // silently if OpenAI credit ran out).
  if (
    turn.ctx.isIncoming &&
    !turn.ctx.isGroup &&
    isVoiceTranscriptionFailure(turn.ctx.messageText)
  ) {
    await touchSession(turn.supabase, session.id);
    return settleUnaddressedTurn(turn.ctx, (reply) =>
      turn.routedSend(turn.chatId, reply),
    );
  }

  const updatedHistory: Array<SessionTurn> = [
    ...history,
    {
      role: "user",
      content: turn.ctx.messageText,
      timestamp: new Date().toISOString(),
    },
  ];

  let carmenResponse: string;
  try {
    carmenResponse = await askBrain(turn, caller, session, history);
  } catch (err) {
    // AI failed twice (with retry). Stay silent — don't send "מצטערת..." to the user.
    // Keep the session warm so the next inbound message gets a fresh attempt.
    console.error("[carmen] AI call failed after retry, staying silent", {
      session: session.id,
      err: String(err),
    });
    await touchSession(turn.supabase, session.id);
    return { handled: true, outcome: "error" };
  }

  return await deliverSessionReply(
    turn,
    session,
    updatedHistory,
    carmenResponse,
  );
}

/** Runs Carmen's brain on this turn with the session's history and the turn's notes. */
async function askBrain(
  turn: RoutedTurn,
  caller: CallerFacts,
  session: CarmenSessionRow,
  history: Array<SessionTurn>,
): Promise<string> {
  const { ctx, supabase, chatId } = turn;
  const { tenantId, isGroup, messageText } = ctx;
  // IMPORTANT: in groups, every message has a different author. Always prefer the
  // CURRENT sender's phone/name (so Carmen attributes correctly to David vs Daniel),
  // and only fall back to the session's original sender when the current one is missing.
  const effectivePhone = ctx.phoneNumber || session.phone;
  const effectiveName = ctx.senderName || session.sender_name;

  const groupNotes = isGroup
    ? await buildGroupNotes(supabase, tenantId, chatId)
    : "";
  const recentContext = await fetchRecentChatContext(
    supabase,
    tenantId,
    chatId,
    isGroup,
    effectivePhone,
  );
  const mergedHistory = buildCarmenMergedHistory(recentContext, history);
  turn.ctx.onAnswering?.();
  return await withInboundPicture(
    whatsappPictureBucket(supabase),
    tenantId,
    ctx.picture,
    (picture) =>
      runCarmenAI(
        supabase,
        session.agent_id,
        tenantId,
        messageText +
          picture.note +
          groupNotes +
          caller.identityContext +
          isolationNote(chatId),
        mergedHistory,
        caller.callerPhone || effectivePhone,
        effectiveName,
        turn.waNotify,
        // Only the automation that routes this session may contribute
        // instructions — never another automation's.
        turn.routingAutomationId === turn.automation?.id
          ? turn.automationCtx
          : null,
        turn.personaSource,
        ctx.followOwnerBrain === true,
        picture.attachments,
      ),
  );
}
