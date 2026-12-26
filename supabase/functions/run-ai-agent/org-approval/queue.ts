import type { Json } from "../../_shared/database.types.ts";
import { fileLines } from "../approvals/file-lines.ts";
import { pinFiles } from "../approvals/pin-files.ts";
import { canonical } from "../seo-actions/queue.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import type { OutboundAction } from "./actions.ts";

const APPROVAL_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Queues the action as an `agent_direct_tool` row, or reuses the requester's open
 * row for the same input, so a repeated call does not ask twice (select before
 * insert: the queue has no unique key on tool_input). Its files are copied when the
 * row is made, and the approver reads the links to those copies.
 */
export async function queueOrgApproval(
  action: OutboundAction,
  context: ToolExecutionContext,
) {
  const request =
    (await openRequest(action, context)) ??
    (await insertRequest(action, context));
  if ("error" in request) {
    return { success: false, error: request.error };
  }
  return {
    pending_approval: true,
    approval_id: request.id,
    action: context.name,
    summary: `${action.title}\n${request.description}`,
    instruction_for_carmen:
      'הפעולה עוד לא בוצעה: בארגון הזה היא מחכה לאישור. הציגי למשתמש למי ומה בדיוק, ושאלי: "לאשר? (כן/לא)". אפשר לאשר גם במסך האישורים. אל תכתבי שנשלח או שעודכן עד ש-execute_pending_approval מחזיר success=true.',
  };
}

/** A row of the queue, as its approver reads it. */
type QueuedRow = { id: string; description: string };

/** The requester's open row for the same tool and input, if any. */
async function openRequest(
  { input, description }: OutboundAction,
  { supabase, tenantId, actorUserId, name }: ToolExecutionContext,
): Promise<QueuedRow | null> {
  const rows = supabase
    .from("agent_approval_queue")
    .select("id, tool_input, description, context")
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
  const row = (data ?? []).find(
    (open) => canonical(askedInput(open)) === wanted,
  );
  return row
    ? { id: row.id, description: row.description ?? description }
    : null;
}

/** What the requester asked for: a row with files runs with the links to their copies instead. */
function askedInput(row: { tool_input: Json; context: Json }): unknown {
  const { context } = row;
  const asked =
    context && typeof context === "object" && !Array.isArray(context)
      ? context.asked_input
      : undefined;
  return asked ?? row.tool_input;
}

/** Inserts the pending row, or says why a file of it can't be sent. */
async function insertRequest(
  action: OutboundAction,
  context: ToolExecutionContext,
): Promise<QueuedRow | { error: string }> {
  const { supabase, tenantId, name } = context;
  const pinned = await pinFiles(supabase, tenantId, name, action.input);
  if ("error" in pinned) {
    return pinned;
  }
  const { args } = pinned;
  const description = [action.description, ...fileLines(args.files)].join("\n");
  const { data, error } = await supabase
    .from("agent_approval_queue")
    .insert({
      tenant_id: tenantId,
      agent_id: context.agentId || null,
      requested_by: context.actorUserId,
      action_type: "agent_direct_tool",
      title: action.title,
      description,
      tool_name: name,
      tool_input: args as Json,
      context: {
        source: "org_outbound_approval",
        caller_role: context.callerRole ?? null,
        caller_phone: context.callerPhone ?? null,
        ...(args === action.input ? {} : { asked_input: action.input as Json }),
      },
      status: "pending",
      expires_at: new Date(Date.now() + APPROVAL_TTL_MS).toISOString(),
    })
    .select("id")
    .single();
  if (error) {
    throw error;
  }
  return { id: data.id, description };
}
