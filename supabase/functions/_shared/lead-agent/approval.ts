import type { TablesInsert } from "../database.types.ts";
import type { LeadPipelineStageRow } from "../lead-pipeline-stage.ts";
import type { DbClient } from "../supabase-clients.ts";
import type { LeadAutomation } from "./automation.ts";
import { overReplyLimit } from "./conversation.ts";
import type { LeadCard } from "./lead.ts";

const DAY_MS = 24 * 60 * 60_000;

/** Approving later than this would write to a lead who already moved on. */
const APPROVAL_TTL_MS = DAY_MS;

/** The queued message's tool: carmen-approval-execute sends it with sendApprovedMessage. */
const LEAD_MESSAGE_TOOL = "send_lead_message";

/** A message to one lead that waits for a person's yes. */
export type LeadDraft = {
  db: DbClient;
  tenantId: string;
  automation: Pick<LeadAutomation, "agentId" | "line">;
  lead: LeadCard;
  phone: string;
  message: string;
};

/**
 * Puts a message to the lead in the org's approval queue. It replaces the lead's drafts still
 * waiting there: each one is written for the whole conversation, so the older ones are out of date.
 */
export async function queueLeadMessage(
  kind: "first" | "reply",
  { db, tenantId, automation, lead, phone, message }: LeadDraft,
  now: number,
): Promise<void> {
  const { error } = await db
    .from("agent_approval_queue")
    .update({ status: "expired", execution_result: { error: "superseded" } })
    .eq("tenant_id", tenantId)
    .eq("tool_name", LEAD_MESSAGE_TOOL)
    .eq("status", "pending")
    .contains("tool_input", { lead_id: lead.id });
  if (error) {
    throw new Error(`lead agent: older drafts: ${error.message}`);
  }
  const name = lead.contact_name || lead.company_name;
  await insertRow(db, {
    tenant_id: tenantId,
    agent_id: automation.agentId,
    tool_name: LEAD_MESSAGE_TOOL,
    tool_input: {
      lead_id: lead.id,
      integration_id: automation.line.id,
      phone,
      message,
    },
    title:
      kind === "first" ? `הודעה ראשונה לליד ${name}` : `תשובה לליד ${name}`,
    description: message,
    context: { source: `lead_${kind}_message`, lead_id: lead.id },
    expires_at: new Date(now + APPROVAL_TTL_MS).toISOString(),
  });
}

/** Has the agent drafted as many messages for this lead as it may send one? Each costs a model call. */
export async function tooManyDrafts(
  db: DbClient,
  tenantId: string,
  leadId: string,
  now: number,
): Promise<boolean> {
  const { data, error } = await db
    .from("agent_approval_queue")
    .select("created_at")
    .eq("tenant_id", tenantId)
    .eq("tool_name", LEAD_MESSAGE_TOOL)
    .contains("tool_input", { lead_id: leadId })
    .gte("created_at", new Date(now - DAY_MS).toISOString())
    .limit(1000);
  if (error) {
    throw new Error(`lead agent: recent drafts: ${error.message}`);
  }
  return overReplyLimit(data.map((row) => now - Date.parse(row.created_at)));
}

/** Puts a status the agent chose in the queue, unless the same change already waits there. */
export async function queueStatusChange(
  db: DbClient,
  tenantId: string,
  change: { lead: LeadCard; agentId: string; stage: LeadPipelineStageRow },
  now = Date.now(),
): Promise<void> {
  const { lead, agentId, stage } = change;
  const input = { lead_id: lead.id, status: stage.stage_key };
  const { data, error } = await db
    .from("agent_approval_queue")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("tool_name", "update_lead_status")
    .eq("status", "pending")
    .contains("tool_input", input)
    .gt("expires_at", new Date(now).toISOString())
    .limit(1);
  if (error) {
    throw new Error(`lead agent: open approvals: ${error.message}`);
  }
  if (data.length > 0) {
    return;
  }
  const name = lead.contact_name || lead.company_name;
  await insertRow(db, {
    tenant_id: tenantId,
    agent_id: agentId,
    tool_name: "update_lead_status",
    tool_input: input,
    title: `שינוי סטטוס הליד ${name} ל-${stage.label}`,
    description: `הסטטוס של ${name} ישתנה ל-${stage.label}`,
    context: { source: "lead_agent_status", lead_id: lead.id },
    expires_at: new Date(now + APPROVAL_TTL_MS).toISOString(),
  });
}

/** Inserts a pending row no person asked for, in the shape org-approval/queue.ts uses. */
async function insertRow(
  db: DbClient,
  row: Omit<TablesInsert<"agent_approval_queue">, "action_type">,
): Promise<void> {
  const { error } = await db.from("agent_approval_queue").insert({
    ...row,
    action_type: "agent_direct_tool",
    requested_by: null,
    status: "pending",
  });
  if (error) {
    throw new Error(`lead agent: approval queue: ${error.message}`);
  }
}
