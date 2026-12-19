import {
  buildCarmenMergedHistory,
  type SessionTurn,
} from "../../../carmen-session-history.ts";
import {
  whatsappPictureBucket,
  withInboundPicture,
} from "../../whatsapp-picture/turn.ts";
import { fetchRecentChatContext } from "../chat-context.ts";
import type { CarmenSessionRow } from "../contracts.ts";
import { DUAL_CARMEN_SKIP } from "../dual-carmen.ts";
import { runCarmenAI } from "../run-ai.ts";
import { buildGroupNotes, isolationNote } from "../turn/brain-notes.ts";
import type { CallerFacts, RoutedTurn } from "../turn/contracts.ts";
import { saveFirstExchange } from "./first-exchange.ts";

/**
 * The user already asked a question after the keyword: answer it directly in a
 * single message. False when the model deferred to the other org's Carmen.
 */
export async function answerOpeningRequest(
  turn: RoutedTurn,
  caller: CallerFacts,
  session: CarmenSessionRow,
  agentId: string,
  request: string,
): Promise<boolean> {
  const { ctx, supabase, chatId } = turn;
  const { tenantId, isGroup } = ctx;
  const groupNotes = isGroup
    ? await buildGroupNotes(supabase, tenantId, chatId)
    : "";
  const recentContext = await fetchRecentChatContext(
    supabase,
    tenantId,
    chatId,
    isGroup,
    ctx.phoneNumber,
  );
  const mergedHistory = buildCarmenMergedHistory(recentContext, []);
  turn.ctx.onAnswering?.();
  const carmenResponse = await withInboundPicture(
    whatsappPictureBucket(supabase),
    tenantId,
    ctx.picture,
    (picture) =>
      runCarmenAI(
        supabase,
        agentId,
        tenantId,
        request +
          picture.note +
          groupNotes +
          caller.identityContext +
          isolationNote(chatId),
        mergedHistory,
        caller.callerPhone,
        ctx.senderName,
        turn.waNotify,
        turn.automationCtx,
        turn.personaSource,
        ctx.followOwnerBrain === true,
        picture.attachments,
      ),
  );

  if (carmenResponse.includes(DUAL_CARMEN_SKIP)) {
    console.log("[carmen] dual-carmen skip (session start)", {
      session: session.id,
      chatId,
    });
    return false;
  }

  const history: Array<SessionTurn> = [
    {
      role: "user",
      content: request,
      timestamp: new Date().toISOString(),
    },
    {
      role: "assistant",
      content: carmenResponse,
      timestamp: new Date().toISOString(),
    },
  ];
  await saveFirstExchange(turn, session, history, carmenResponse);
  return true;
}
