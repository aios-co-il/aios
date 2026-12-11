import { settleUnaddressedTurn } from "../../voice-retry.ts";
import type { CarmenHandleResult } from "../contracts.ts";
import { findDualCarmenClaims } from "../dual-carmen.ts";
import { logCarmenAutomationRun } from "../run-log.ts";
import {
  messageHasTrigger,
  resolveTriggerKeywords,
} from "../trigger-keywords.ts";
import type { CallerFacts, RoutedTurn } from "../turn/contracts.ts";
import { refuseNewSession } from "./admission.ts";
import { answerOpeningRequest } from "./answer-request.ts";
import { openSession } from "./open-session.ts";
import { sendOpener } from "./opener.ts";
import { requestAfterKeyword } from "./request-text.ts";
import { resolveSessionAgent } from "./session-agent.ts";

const DEFERRED: CarmenHandleResult = {
  handled: true,
  outcome: "deferred_to_other_carmen",
};

/** Opens a session for a turn that calls Carmen, and answers or greets in it. */
export async function startSession(
  turn: RoutedTurn,
  caller: CallerFacts,
): Promise<CarmenHandleResult> {
  const { ctx, supabase, chatId, automation, personaTrigger } = turn;
  const refused = refuseNewSession(turn);
  if (refused) {
    return refused;
  }

  const triggerKeywords = resolveTriggerKeywords(
    automation.configuration,
    personaTrigger,
  );
  const triggerKeyword = triggerKeywords[0]; // primary — used for prompt copy below
  const endKeyword = String(
    automation.configuration?.end_keyword || "סיימנו כרמן",
  );
  if (!messageHasTrigger(turn.normalizedMsg, triggerKeywords, personaTrigger)) {
    return settleUnaddressedTurn(ctx, (reply) =>
      turn.routedSend(chatId, reply),
    );
  }

  const { agentId, agentName } = await resolveSessionAgent(turn);
  if (!agentId) {
    await turn.routedSend(
      chatId,
      `שלום! זיהיתי שרצית לדבר עם ${agentName}, אך עדיין לא הוגדר סוכן AI. אנא פנה למנהל המערכת להגדרת הסוכן.`,
    );
    return { handled: true, outcome: "error" };
  }

  const session = await openSession(turn, agentId, endKeyword);
  if ("handled" in session) {
    return session;
  }

  const request = requestAfterKeyword(
    ctx.messageText,
    automation.configuration,
    triggerKeywords,
    ctx.picture,
  );
  if (request.length > 2) {
    const answered = await answerOpeningRequest(
      turn,
      caller,
      session,
      agentId,
      request,
    );
    if (!answered) {
      return DEFERRED;
    }
  } else if (
    ctx.isGroup &&
    !(await findDualCarmenClaims(supabase, ctx.tenantId, chatId)).iAmPrimary
  ) {
    // Dual-Carmen group + bare keyword (no content to judge relevance by):
    // only the deterministic primary tenant greets, so the user gets one hello.
    console.log("[carmen] dual-carmen bare-greeting skip (not primary)", {
      chatId,
      tenantId: ctx.tenantId,
    });
    return DEFERRED;
  } else {
    await sendOpener(turn, caller, session, agentId, {
      triggerKeyword,
      endKeyword,
      agentName,
    });
  }

  await logCarmenAutomationRun(
    supabase,
    automation.id,
    true,
    {
      source: "carmen_session",
      mode: "started",
      chat_id: chatId,
      phone: ctx.phoneNumber,
      sender_name: ctx.senderName,
      message: ctx.messageText,
      is_group: ctx.isGroup,
    },
    null,
    null,
    turn.startedAt,
  );
  return { handled: true, outcome: "started" };
}
