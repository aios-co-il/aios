// A message Carmen or Lilo sent from an org line for a person is logged with that person, so the
// reply to it can be passed on to them. Approved calls and a member's own Claude have their own rows.
import type { Json } from "../../_shared/database.types.ts";
import { isRecord } from "../../_shared/is-record.ts";
import { phoneListed } from "../../_shared/project-routes/phones.ts";
import { memberOwnPhone } from "../../_shared/staff-alert/member-phone.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { USER_SEND_TOOLS } from "../../_shared/user-sends/tools.ts";
import { asUuidOrNull } from "../../_shared/uuid.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

/** The action_type of the rows written here: it counts toward no send limit and approves nothing. */
const USER_SEND_ACTION = "agent_user_send";

/** One finished tool call. */
type ToolCall = {
  context: Pick<
    ToolExecutionContext,
    | "name"
    | "tenantId"
    | "agentId"
    | "actorUserId"
    | "humanRequesterUserId"
    | "surface"
    | "callerPhone"
  >;
  args: Record<string, unknown>;
  result: unknown;
};

/** Logs the call when it sent a message for a person. Never throws: the message has already left. */
export async function logUserSend(
  db: Pick<DbClient, "from">,
  { context, args, result }: ToolCall,
): Promise<void> {
  if (!isUserSendTool(context.name) || !wentOut(result)) {
    return;
  }
  try {
    const userId = await requesterOf(db, context);
    if (!userId) {
      return;
    }
    const { error } = await db.from("agent_approval_queue").insert({
      tenant_id: context.tenantId,
      agent_id: asUuidOrNull(context.agentId),
      requested_by: userId,
      action_type: USER_SEND_ACTION,
      title: `${context.name} → נשלח לבקשת המשתמש`,
      tool_name: context.name,
      tool_input: args as Json,
      status: "executed",
      executed_at: new Date().toISOString(),
      execution_result: result as Json,
    });
    if (error) {
      throw new Error(error.message);
    }
  } catch (cause) {
    console.error("[user-send] send not logged:", cause);
  }
}

/**
 * Who asked for the message, or null when no one person did. On WhatsApp the run's user falls
 * back to the line's owner for a phone with no user, so there the phone has to be that user's own.
 */
async function requesterOf(
  db: Pick<DbClient, "from">,
  context: ToolCall["context"],
): Promise<string | null> {
  if (context.surface === "agent_direct") {
    return context.actorUserId;
  }
  const userId = context.humanRequesterUserId ?? null;
  if (!userId || context.surface !== "whatsapp") {
    return userId;
  }
  const phone = await memberOwnPhone(db, context.tenantId, userId);
  return phone && phoneListed(context.callerPhone ?? null, [phone])
    ? userId
    : null;
}

/** Whether the tool sends from an org's own line. */
function isUserSendTool(tool: string): boolean {
  return USER_SEND_TOOLS.some((name) => name === tool);
}

/** Whether the tool's answer says a new message left: not an error, a question back or a skipped repeat. */
function wentOut(result: unknown): boolean {
  return (
    isRecord(result) &&
    result.success === true &&
    !String(result.status ?? "").startsWith("duplicate")
  );
}
