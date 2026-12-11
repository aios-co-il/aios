import { findActiveCarmenSession } from "../active-session.ts";
import type { CarmenSessionRow } from "../contracts.ts";
import {
  messageHasTrigger,
  resolveTriggerKeywords,
} from "../trigger-keywords.ts";
import type { ScopedTurn, TurnStop } from "./contracts.ts";

/** The chat's live session, unless this turn's keyword switches to another agent. */
export async function findTurnSession(
  turn: ScopedTurn,
): Promise<TurnStop | { activeSession: CarmenSessionRow | null }> {
  const { ctx, supabase, chatId, idleMinutes } = turn;
  let activeSession: CarmenSessionRow | null;
  try {
    activeSession = await findActiveCarmenSession(
      supabase,
      ctx.tenantId,
      chatId,
      ctx.connectionUserId,
      idleMinutes,
      ctx.integrationId,
    );
  } catch (error) {
    console.error("[carmen] cannot route without a session lookup", error);
    return { stop: { handled: true, outcome: "error" } };
  }

  if (activeSession && (await switchesAgent(turn, activeSession))) {
    activeSession = null; // fall through to new-session creation for the correct agent
  }
  return { activeSession };
}

/**
 * Agent-switch guard: if there is an active session for a DIFFERENT automation and
 * the current message explicitly triggers the new automation's keyword (within the
 * first 80-char direct-address window), end the old session so the correct agent can
 * start a fresh one. Example: Carmen session open → user says "קלוד, check X" → Claude
 * session should start instead of Carmen continuing.
 */
async function switchesAgent(
  turn: ScopedTurn,
  activeSession: CarmenSessionRow,
): Promise<boolean> {
  const { supabase, automation, normalizedMsg, personaTrigger } = turn;
  if (activeSession.automation_id === automation.id) {
    return false;
  }
  const switchKeywords = resolveTriggerKeywords(
    automation.configuration || {},
    personaTrigger,
  );
  if (!messageHasTrigger(normalizedMsg, switchKeywords, personaTrigger)) {
    return false;
  }
  console.log("[carmen] Agent switch: ending session for incoming keyword", {
    oldSession: activeSession.id,
    oldAutomation: activeSession.automation_id,
    newAutomation: automation.id,
  });
  await supabase
    .from("carmen_whatsapp_sessions")
    .update({ status: "ended", ended_at: new Date().toISOString() })
    .eq("id", activeSession.id);
  return true;
}
