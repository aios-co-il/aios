// A send_message in the requester's name that runs without the approval
// queue (a caller that runs as Carmen, David's ask on 13.12) is wrapped: it is
// logged as an agent_approval_queue row that is never pending (action_type
// agent_direct_send), counts toward an hourly limit, and the requester gets a
// copy on WhatsApp. Over the limit, with the switch off or when the log can't
// be read, the call goes to the queue instead. A send a member's own Claude
// starts (own-claude-send.ts) is wrapped too, without the copy.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { toolResultMetadata } from "../tool-result-metadata.ts";
import type { ApprovalNotifier, QueueReason } from "./queue-approval.ts";
import { whatsAppRequesterNotifier } from "./approval-message.ts";
import { json } from "./response.ts";
import {
  hourlyLimitReached,
  logDirectSend,
  recordDirectSendOutcome,
} from "./direct-send-log.ts";
import { sentCopyMessage } from "./sent-copy.ts";

/** The tool this wrapper covers for a caller that runs as Carmen. */
const DIRECT_SEND_TOOL = "send_message";

/** Whether a tool call goes through the direct-send wrapper. */
export function isDirectSendTool(name: string): boolean {
  return name === DIRECT_SEND_TOOL;
}

/** One direct-tool call that might go out without the queue. */
export type DirectSendCall = {
  tenantId: string;
  agentId: string;
  userId: string;
  caller: string;
  callerRole: string | null;
  name: string;
  args: Record<string, unknown>;
  /** A send the org lets a member's own Claude start (own-claude-send.ts). */
  ownClaude?: boolean;
  /** Runs the tool (executeTool with the direct caller's scope). */
  run: () => Promise<unknown>;
};

/**
 * The response of a direct send. A call that goes to the queue instead answers the
 * reason its caller should hear, or null.
 */
export type DirectSender = (
  db: DbClient,
  call: DirectSendCall,
) => Promise<Response | QueueReason | null>;

export type Env = (name: string) => string | undefined;

/**
 * Runs a covered send with its log row and copy when the switch is on
 * and the hourly limit allows it; otherwise the call waits in the queue, and
 * so it does after a failed count.
 */
export function directSender(
  env: Env = (name) => Deno.env.get(name),
  notifyCopy: ApprovalNotifier = whatsAppRequesterNotifier(sentCopyMessage),
): DirectSender {
  return async (db, call) => {
    const covered = call.ownClaude === true || isDirectSendTool(call.name);
    if (!covered || !directSendEnabled(env)) {
      return null;
    }
    try {
      if (await hourlyLimitReached(db, call.tenantId, env)) {
        console.warn("[direct-send] hourly limit reached; queued instead");
        return "hourly_limit";
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : JSON.stringify(e);
      console.warn(`[direct-send] count failed; queued instead: ${message}`);
      return null;
    }
    return await sendNow(db, call, notifyCopy);
  };
}

/** Off only when CARMEN_MCP_DIRECT_SEND is "off" (the kill switch). */
function directSendEnabled(env: Env): boolean {
  return (env("CARMEN_MCP_DIRECT_SEND") || "").trim().toLowerCase() !== "off";
}

/** Logs the send, runs it, records the outcome and copies it to the requester. */
async function sendNow(
  db: DbClient,
  call: DirectSendCall,
  notifyCopy: ApprovalNotifier,
): Promise<Response> {
  const logged = await logDirectSend(db, call, requestedTarget(call.args));
  if ("error" in logged) {
    // No log row, no send: the limit and the audit trail depend on it.
    return json({ error: logged.error }, 500);
  }

  const { result, failed } = await runCall(call);
  await recordDirectSendOutcome(db, call.tenantId, logged.id, result, failed);
  // A blocked repeat sent nothing, so there is no send to copy or to report.
  if (failed || toRecord(result).status === "duplicate") {
    return json({ result });
  }

  if (call.ownClaude) {
    return json({ result: { ...toRecord(result), sent_directly: true } });
  }
  await notifyCopy(db, {
    tenantId: call.tenantId,
    approvalId: logged.id,
    userId: call.userId,
    caller: call.caller,
    name: call.name,
    args: { ...call.args, recipient_name: sentTo(result, call.args) },
  });
  return json({ result: { ...toRecord(result), sent_directly: true } });
}

/**
 * The tool's answer, and whether it failed: it threw, answered an error, or sent
 * nothing because the name fits several people.
 */
async function runCall(
  call: DirectSendCall,
): Promise<{ result: unknown; failed: boolean }> {
  try {
    const result = await call.run();
    const failed =
      !!toolResultMetadata(result)?.error ||
      toRecord(result).ambiguous === true;
    return { result, failed };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return { result: { error: message }, failed: true };
  }
}

/** A tool answer as an object to add sent_directly to. */
function toRecord(result: unknown): Record<string, unknown> {
  return result && typeof result === "object" && !Array.isArray(result)
    ? { ...result }
    : { result };
}

/** The target as the call names it, for the log row before the send. */
function requestedTarget(args: Record<string, unknown>): string {
  if (Array.isArray(args.phones)) {
    return `list:${args.phones.length}`;
  }
  const id =
    args.contact_id ?? args.phone ?? args.staff_id ?? args.campaigner_id;
  return `${String(args.contact_type ?? "?")}:${String(id ?? args.name ?? "?")}`;
}

/** Who the tool says it sent to, else the id the call named. */
function sentTo(result: unknown, args: Record<string, unknown>): string {
  const name = toRecord(result).sent_to;
  return typeof name === "string" && name
    ? name
    : String(args.contact_id ?? "");
}
