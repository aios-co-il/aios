import type {
  CarmenContext,
  CarmenHandleResult,
} from "../carmen/whatsapp-session/contracts.ts";
import { loadSalesAgent } from "./agent.ts";
import { saveCardUpdates } from "./card-updates.ts";
import {
  loadConversation,
  newerMessageAnswers,
  type LeadTurn,
} from "./conversation.ts";
import { askLeadModel, type LeadAnswer } from "./model.ts";
import { leadPrompt } from "./prompt.ts";
import { sendToLead } from "./send.ts";
import { leadTurn, logTurn, type AgentTurn } from "./turn.ts";

const SILENT: CarmenHandleResult = { handled: true, outcome: "active" };

/**
 * Answers a lead who wrote to a line with a sales agent (scope tenant_leads), or returns null when
 * the message is not one: another line, a group, or a phone that is not the org's own open lead.
 * The lead is matched on the server by the receiving org and the sender's phone, and the whole turn
 * reads and writes that one lead.
 */
export async function answerLeadTurn(
  ctx: CarmenContext,
  startedAt: number,
  fetchImpl: typeof fetch = fetch,
): Promise<CarmenHandleResult | null> {
  const turn = await leadTurn(ctx, fetchImpl);
  if (!turn) {
    return null;
  }
  // A picture with no words: nothing to answer, and still not a message for Carmen.
  if (!ctx.messageText.trim()) {
    return SILENT;
  }
  const chat = {
    tenantId: ctx.tenantId,
    integrationId: ctx.integrationId,
    phone: ctx.phoneNumber,
  };
  const conversation = await loadConversation(turn.db, chat);
  if (conversation.hold) {
    console.log("[lead-agent] staying silent", {
      leadId: turn.lead.id,
      reason: conversation.hold,
    });
    return SILENT;
  }

  if (newerMessageAnswers(conversation.turns, ctx.messageText)) {
    return SILENT;
  }

  // No ctx.onAnswering: its 👀 and ❌ marks are for people who work with Carmen, not for a lead.
  let answer: LeadAnswer;
  try {
    answer = await askAgent(turn, conversation.turns);
  } catch (error) {
    await logTurn(turn, startedAt, null, error);
    throw error;
  }
  // The lead kept writing while the model thought: the newer message's own turn answers them all.
  const latest = await loadConversation(turn.db, chat);
  if (latest.newestInboundId !== conversation.newestInboundId) {
    return SILENT;
  }

  const sent = await sendToLead({
    db: turn.db,
    tenantId: ctx.tenantId,
    line: turn.automation.line,
    leadId: turn.lead.id,
    phone: ctx.phoneNumber,
    message: answer.reply,
    fetchImpl,
  });
  await saveCardUpdates(
    turn.db,
    ctx.tenantId,
    { lead: turn.lead, agentId: turn.automation.agentId, stages: turn.stages },
    answer,
  );
  await logTurn(turn, startedAt, answer.reply, sent.sent ? null : sent.error);
  if (!sent.sent) {
    console.error("[lead-agent] reply not sent", {
      leadId: turn.lead.id,
      status: sent.status,
      error: sent.error,
    });
    return { handled: true, outcome: "error" };
  }
  return SILENT;
}

/** The model's answer to the conversation, as the agent the automation names. */
async function askAgent(
  turn: AgentTurn,
  history: Array<LeadTurn>,
): Promise<LeadAnswer> {
  const { ctx, db, automation, lead, stages } = turn;
  const agent = await loadSalesAgent(db, ctx.tenantId, automation.agentId);
  if (!agent) {
    throw new Error("the automation's agent is missing or switched off");
  }
  return await askLeadModel({
    db,
    tenantId: ctx.tenantId,
    engine: agent.engine,
    prompt: leadPrompt({
      agent,
      instructions: automation.instructions,
      lead,
      stages,
    }),
    // The webhook stores the message before this runs; without it the model would answer nothing.
    turns: history.length
      ? history
      : [{ role: "user", content: ctx.messageText }],
    fetchImpl: turn.fetchImpl,
  });
}
