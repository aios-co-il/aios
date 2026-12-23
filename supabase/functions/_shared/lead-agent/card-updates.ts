import { loadOutboundApprovalRequired } from "../carmen/approvals/load-outbound-setting.ts";
import type { LeadPipelineStageRow } from "../lead-pipeline-stage.ts";
import type { DbClient } from "../supabase-clients.ts";
import { queueStatusChange } from "./approval.ts";
import type { LeadCard } from "./lead.ts";
import type { LeadAnswer } from "./model.ts";

/**
 * Saves what the agent learned on this lead's card: a note, and a new status when it names one of
 * the org's own active stages. While the org asks to approve lead changes, the status waits in its
 * approval queue. Nothing else of the card is written. A failed save is logged and does not stop
 * the conversation: the reply is already sent or queued.
 */
export async function saveCardUpdates(
  db: DbClient,
  tenantId: string,
  { lead, agentId, stages }: CardContext,
  answer: Pick<LeadAnswer, "note" | "status">,
): Promise<void> {
  const stage = stages.find((row) => row.stage_key === answer.status);
  const saves = [
    answer.note ? saveNote(db, lead.id, answer.note) : null,
    stage && stage.stage_key !== lead.status
      ? saveStatus(db, tenantId, { lead, agentId, stage })
      : null,
  ];
  for (const save of await Promise.allSettled(saves)) {
    if (save.status === "rejected") {
      console.error("[lead-agent] card not updated", {
        leadId: lead.id,
        error: save.reason,
      });
    }
  }
}

/** The lead, the agent who talks to it, and the org's active stages. */
type CardContext = {
  lead: LeadCard;
  agentId: string;
  stages: Array<LeadPipelineStageRow>;
};

/** lead_updates has no tenant_id: the lead was read with this org's id before. */
async function saveNote(
  db: DbClient,
  leadId: string,
  note: string,
): Promise<void> {
  const { error } = await db
    .from("lead_updates")
    .insert({ lead_id: leadId, content: `סוכן הלידים: ${note}` });
  if (error) {
    throw error;
  }
}

async function saveStatus(
  db: DbClient,
  tenantId: string,
  change: { lead: LeadCard; agentId: string; stage: LeadPipelineStageRow },
): Promise<void> {
  if (await loadOutboundApprovalRequired(db, tenantId)) {
    await queueStatusChange(db, tenantId, change);
    return;
  }
  const { error } = await db
    .from("leads")
    .update({ status: change.stage.stage_key })
    .eq("id", change.lead.id)
    .eq("tenant_id", tenantId);
  if (error) {
    throw error;
  }
}
