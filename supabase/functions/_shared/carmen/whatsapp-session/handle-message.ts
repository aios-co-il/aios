import { answerLeadTurn } from "../../lead-agent/answer.ts";
import { continueSession } from "./continue/continue-session.ts";
import type { CarmenContext, CarmenHandleResult } from "./contracts.ts";
import { startSession } from "./start/start-session.ts";
import { identifyCaller } from "./turn/caller-identity.ts";
import { gateGroup } from "./turn/group-gate.ts";
import { checkTurnOrigin } from "./turn/origin.ts";
import { pinnedToOtherIntegration } from "./turn/pinned-elsewhere.ts";
import { prepareTurn } from "./turn/prepare.ts";
import { routeTurn } from "./turn/routing.ts";
import { scopeTurn } from "./turn/scope.ts";
import { findTurnSession } from "./turn/session-lookup.ts";

/**
 * Top-level Carmen message handler. Returns whether the message was consumed by Carmen.
 * Callers should NOT trigger other automations for the same message if `handled` is true.
 */
export async function handleCarmenMessage(
  ctx: CarmenContext,
): Promise<CarmenHandleResult> {
  const origin = checkTurnOrigin(ctx);
  if ("stop" in origin) {
    return origin.stop;
  }
  const startedAt = Date.now();
  // Groups are supported — Carmen replies in the group chat.
  if (!ctx.isIncoming && !ctx.isManualOutgoing) {
    return { handled: false, reason: "not_user_message" };
  }
  // A lead writing to a sales agent's line never reaches Carmen, her tools or the org's data.
  const leadResult = await answerOrError(() => answerLeadTurn(ctx, startedAt));
  if (leadResult) {
    return leadResult;
  }

  const turn = await prepareTurn(ctx, origin.chatId, startedAt);
  if ("stop" in turn) {
    return turn.stop;
  }
  const scoped = await scopeTurn(turn);
  if ("stop" in scoped) {
    return scoped.stop;
  }
  const group = await gateGroup(scoped);
  if ("stop" in group) {
    return group.stop;
  }
  const pinnedElsewhere = pinnedToOtherIntegration(scoped);
  if (pinnedElsewhere) {
    return pinnedElsewhere;
  }

  const session = await findTurnSession(scoped);
  if ("stop" in session) {
    return session.stop;
  }
  const routed = routeTurn(scoped, group, session.activeSession);
  const caller = await identifyCaller(routed);
  if ("stop" in caller) {
    return caller.stop;
  }
  const active = session.activeSession;
  return await answerOrError(() =>
    active
      ? continueSession(routed, caller, active)
      : startSession(routed, caller),
  );
}

/**
 * Runs the turn Carmen took. If it throws, she still took the message (and may have put
 * 👀 on it), so it ends with an error verdict, as a failed continued session already
 * does, and the caller can show ❌.
 */
export async function answerOrError<T extends CarmenHandleResult | null>(
  answer: () => Promise<T>,
): Promise<T | CarmenHandleResult> {
  try {
    return await answer();
  } catch (err) {
    console.error("[carmen] turn failed", { err: String(err) });
    return { handled: true, outcome: "error" };
  }
}
