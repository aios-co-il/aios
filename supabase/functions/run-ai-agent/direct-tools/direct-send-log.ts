// The audit trail and hourly limit of direct sends: each one is an
// agent_approval_queue row that is never pending, so no approval list offers it.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Json } from "../../_shared/database.types.ts";
import type { DirectSendCall, Env } from "./direct-send.ts";

/** The audit rows' action_type. */
export const DIRECT_SEND_ACTION = "agent_direct_send";

/** Direct sends a tenant may make in an hour when the env sets no limit. */
const DEFAULT_PER_HOUR = 30;

/**
 * Whether the tenant already made its direct sends for this hour. A soft
 * limit (two calls at once can both pass); claude_send_as_david keeps its own
 * hard limit for groups and phones.
 */
export async function hourlyLimitReached(
  db: DbClient,
  tenantId: string,
  env: Env,
): Promise<boolean> {
  const configured = Number(env("CARMEN_MCP_DIRECT_SEND_PER_HOUR"));
  const limit =
    Number.isFinite(configured) && configured >= 0
      ? configured
      : DEFAULT_PER_HOUR;
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error } = await db
    .from("agent_approval_queue")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("action_type", DIRECT_SEND_ACTION)
    .gte("created_at", since);
  if (error) {
    throw new Error(`agent_approval_queue count: ${error.message}`);
  }
  return (count ?? 0) >= limit;
}

/** Writes the executing row before the send; its id, or why it failed. */
export async function logDirectSend(
  db: DbClient,
  call: DirectSendCall,
  recipient: string,
): Promise<{ id: string } | { error: string }> {
  const { data, error } = await db
    .from("agent_approval_queue")
    .insert({
      tenant_id: call.tenantId,
      agent_id: call.agentId,
      requested_by: call.userId,
      action_type: DIRECT_SEND_ACTION,
      title: `${call.caller} → ${call.name} → ${recipient}`,
      description: `${call.caller} שלח בשם המבקש ישירות, בלי תור אישורים`,
      tool_name: call.name,
      tool_input: call.args as Json,
      context: { caller: call.caller, caller_role: call.callerRole, recipient },
      status: "executing",
      approved_by: call.userId,
      approved_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) {
    console.warn(`[direct-send] log row not written: ${error.message}`);
    return { error: error.message };
  }
  return { id: data.id };
}

/** Marks the row executed or failed with the tool's answer; logs a failed write. */
export async function recordDirectSendOutcome(
  db: DbClient,
  tenantId: string,
  id: string,
  result: unknown,
  failed: boolean,
): Promise<void> {
  const { error } = await db
    .from("agent_approval_queue")
    .update({
      status: failed ? "failed" : "executed",
      executed_at: new Date().toISOString(),
      execution_result: result as Json,
    })
    .eq("id", id)
    .eq("tenant_id", tenantId);
  if (error) {
    console.warn(`[direct-send] outcome not recorded: ${error.message}`);
  }
}
