import type { Json } from "../../_shared/database.types.ts";
import { canonical } from "../seo-actions/queue.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import type { OutboundAction } from "./actions.ts";

const APPROVAL_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Queues the action as an `agent_direct_tool` row, or reuses the requester's open
 * row for the same input, so a repeated call does not ask twice (select before
 * insert: the queue has no unique key on tool_input).
 */
export async function queueOrgApproval(
  action: OutboundAction,
  context: ToolExecutionContext,
) {
  const open = await openRequest(action, context);
  return {
    pending_approval: true,
    approval_id: open ?? (await insertRequest(action, context)),
    action: context.name,
    summary: `${action.title}\n${action.description}`,
    instruction_for_carmen:
      'הפעולה עוד לא בוצעה: בארגון הזה היא מחכה לאישור. הציגי למשתמש למי ומה בדיוק, ושאלי: "לאשר? (כן/לא)". אפשר לאשר גם במסך האישורים. אל תכתבי שנשלח או שעודכן עד ש-execute_pending_approval מחזיר success=true.',
  };
}

/** The id of the requester's open row for the same tool and input, if any. */
async function openRequest(
  { input }: OutboundAction,
  { supabase, tenantId, actorUserId, name }: ToolExecutionContext,
): Promise<string | null> {
  const rows = supabase
    .from("agent_approval_queue")
    .select("id, tool_input")
    .eq("tenant_id", tenantId)
    .eq("status", "pending")
    .eq("action_type", "agent_direct_tool")
    .eq("tool_name", name)
    .gt("expires_at", new Date().toISOString());
  const { data, error } = await (
    actorUserId
      ? rows.eq("requested_by", actorUserId)
      : rows.is("requested_by", null)
  )
    .order("created_at", { ascending: false })
    .limit(20);
  // A failed lookup must not read as "none open" and queue a duplicate.
  if (error) {
    throw error;
  }
  const wanted = canonical(input);
  return (
    (data ?? []).find((row) => canonical(row.tool_input) === wanted)?.id ?? null
  );
}

/** Inserts the pending row and returns its id. */
async function insertRequest(
  action: OutboundAction,
  context: ToolExecutionContext,
): Promise<string> {
  const { data, error } = await context.supabase
    .from("agent_approval_queue")
    .insert({
      tenant_id: context.tenantId,
      agent_id: context.agentId || null,
      requested_by: context.actorUserId,
      action_type: "agent_direct_tool",
      title: action.title,
      description: action.description,
      tool_name: context.name,
      tool_input: action.input as Json,
      context: {
        source: "org_outbound_approval",
        caller_role: context.callerRole ?? null,
        caller_phone: context.callerPhone ?? null,
      },
      status: "pending",
      expires_at: new Date(Date.now() + APPROVAL_TTL_MS).toISOString(),
    })
    .select("id")
    .single();
  if (error) {
    throw error;
  }
  return data.id;
}
