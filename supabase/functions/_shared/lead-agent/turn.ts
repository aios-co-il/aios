import type { CarmenContext } from "../carmen/whatsapp-session/contracts.ts";
import { logCarmenAutomationRun } from "../carmen/whatsapp-session/run-log.ts";
import {
  fetchActiveLeadPipelineStages,
  type LeadPipelineStageRow,
} from "../lead-pipeline-stage.ts";
import type { DbClient } from "../supabase-clients.ts";
import { findLeadAutomations, type LeadAutomation } from "./automation.ts";
import { findLeadByPhone, type LeadCard } from "./lead.ts";

/** The message a sales agent took: which lead wrote, on which automation. */
export type AgentTurn = {
  ctx: CarmenContext;
  db: DbClient;
  automation: LeadAutomation;
  lead: LeadCard;
  /** The org's active pipeline stages, the only statuses the agent may set. */
  stages: Array<LeadPipelineStageRow>;
  fetchImpl: typeof fetch;
};

/** The sales agent and the lead this message belongs to, or null. */
export async function leadTurn(
  ctx: CarmenContext,
  fetchImpl: typeof fetch,
): Promise<AgentTurn | null> {
  if (!ctx.isIncoming || ctx.isGroup || ctx.sourceChannel !== "own_instance") {
    return null;
  }
  const db: DbClient = ctx.supabase;
  const [automation] = await findLeadAutomations(
    db,
    ctx.tenantId,
    ctx.integrationId,
  );
  if (!automation) {
    return null;
  }
  const lead = await findLeadByPhone(db, ctx.tenantId, ctx.phoneNumber);
  if (!lead) {
    return null;
  }
  const loaded = await fetchActiveLeadPipelineStages(db, ctx.tenantId);
  const stages = loaded.ok ? loaded.stages : [];
  return { ctx, db, automation, lead, stages, fetchImpl };
}

/** Shows the turn in the automation's run history. */
export async function logTurn(
  turn: AgentTurn,
  startedAt: number,
  reply: string | null,
  failure: unknown,
): Promise<void> {
  const { ctx, db, automation } = turn;
  const error = failure instanceof Error ? failure.message : failure;
  await logCarmenAutomationRun(
    db,
    automation.id,
    !error,
    {
      source: "carmen_session",
      mode: "continue",
      chat_id: ctx.chatId,
      phone: ctx.phoneNumber,
      sender_name: ctx.senderName,
      message: ctx.messageText,
      is_group: false,
    },
    reply,
    error ? String(error) : null,
    startedAt,
  );
}
