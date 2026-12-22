import type { TablesInsert } from "../database.types.ts";
import type { LeadPipelineStageRow } from "../lead-pipeline-stage.ts";
import type { DbClient } from "../supabase-clients.ts";
import type { Greeting } from "./greeting.ts";
import type { LeadCard } from "./lead.ts";

/** Approving later than this would greet a lead who already moved on. */
const APPROVAL_TTL_MS = 24 * 60 * 60_000;

/**
 * Puts the lead's first message in the org's approval queue. Approving it runs
 * send_whatsapp_via_gateway on this same line, with the text the approver saw.
 */
export async function queueFirstMessage(
  { db, tenantId, automation, lead, phone, message }: Greeting,
  now: number,
): Promise<void> {
  await insertRow(db, {
    tenant_id: tenantId,
    agent_id: automation.agentId,
    tool_name: "send_whatsapp_via_gateway",
    tool_input: { integrationId: automation.line.id, phone, message },
    title: `הודעה ראשונה לליד ${lead.contact_name || lead.company_name}`,
    description: message,
    context: { source: "lead_first_message", lead_id: lead.id },
    expires_at: new Date(now + APPROVAL_TTL_MS).toISOString(),
  });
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
