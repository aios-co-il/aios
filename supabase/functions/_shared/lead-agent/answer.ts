import { loadOutboundApprovalRequired } from "../carmen/approvals/load-outbound-setting.ts";
import type {
  CarmenContext,
  CarmenHandleResult,
} from "../carmen/whatsapp-session/contracts.ts";
import { loadSalesAgent } from "./agent.ts";
import { tooManyDrafts } from "./approval.ts";
import { saveCardUpdates } from "./card-updates.ts";
import {
  loadConversation,
  newerMessageAnswers,
  type LeadTurn,
} from "./conversation.ts";
import { askLeadModel, type LeadAnswer } from "./model.ts";
import { leadPrompt } from "./prompt.ts";
import { queueReply, sendReply } from "./reply.ts";
import { leadTurn, logTurn, type AgentTurn } from "./turn.ts";

const SILENT: CarmenHandleResult = { handled: true, outcome: "active" };

/**
 * Answers a lead who wrote to a line with a sales agent (scope tenant_leads), or returns null when
 * the message is not one: another line, a group, or a phone that is not the org's own open lead.
 * The lead is matched on the server by the receiving org and the sender's phone, and the whole turn
 * reads and writes that one lead. While the org asks to approve sends, the reply waits in its
 * approval queue instead of going out.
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
  // A picture with no words, or a lead the org keeps for people: no answer, and still not a message
  // for Carmen.
  if (!ctx.messageText.trim() || !answersLead(turn)) {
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

  // Read before the model: a failed read must not cost an answer nobody may send.
  const needsApproval = await loadOutboundApprovalRequired(
    turn.db,
    ctx.tenantId,
  );
  if (
    needsApproval &&
    (await tooManyDrafts(turn.db, ctx.tenantId, turn.lead.id, Date.now()))
  ) {
    console.log("[lead-agent] too many drafts", { leadId: turn.lead.id });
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
  // While the model thought, the lead kept writing (the newer message's own turn answers them all)
  // or a person took the chat over.
  const latest = await loadConversation(turn.db, chat);
  if (latest.hold || latest.newestInboundId !== conversation.newestInboundId) {
    return SILENT;
  }

  const failure = needsApproval
    ? await queueReply(turn, answer.reply)
    : await sendReply(turn, answer.reply);
  await saveCardUpdates(
    turn.db,
    ctx.tenantId,
    { lead: turn.lead, agentId: turn.automation.agentId, stages: turn.stages },
    answer,
  );
  const logged = needsApproval ? `ממתין לאישור: ${answer.reply}` : answer.reply;
  await logTurn(turn, startedAt, logged, failure);
  if (failure) {
    console.error("[lead-agent] reply not delivered", {
      leadId: turn.lead.id,
      needsApproval,
      error: failure,
    });
    return { handled: true, outcome: "error" };
  }
  return SILENT;
}

/** Does the lead's response status let the agent answer? With no statuses chosen, every lead does. */
function answersLead({ automation, lead }: AgentTurn): boolean {
  return (
    automation.responseStatuses.length === 0 ||
    automation.responseStatuses.includes(lead.response_status ?? "")
  );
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
