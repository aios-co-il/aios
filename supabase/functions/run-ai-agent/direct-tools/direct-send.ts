// David's ask (13.12): when he tells an agent on Aios MCP to send a WhatsApp
// in his name, it goes out at once, with no approval queue. It goes out at
// once only to a lead, a staff member or a team group, as resolve_send_recipient
// classifies the address. A client, a client's contact or group, or an
// unknown number still waits in the queue. Each direct send is logged as an
// executed agent_approval_queue row (action_type agent_direct_send), counts
// toward an hourly limit, and David gets a copy on WhatsApp.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { toolResultMetadata } from "../tool-result-metadata.ts";
import type { ApprovalNotifier } from "./queue-approval.ts";
import { whatsAppRequesterNotifier } from "./approval-message.ts";
import { json } from "./response.ts";
import { directRecipient } from "./direct-recipient.ts";
import {
  hourlyLimitReached,
  logDirectSend,
  recordDirectSendOutcome,
} from "./direct-send-log.ts";
import { sentCopyMessage } from "./sent-copy.ts";

/** The tool that may skip the queue. */
const DIRECT_SEND_TOOL = "send_message";

/** One direct-tool call that might go out without the queue. */
export type DirectSendCall = {
  tenantId: string;
  agentId: string;
  userId: string;
  caller: string;
  callerRole: string | null;
  name: string;
  args: Record<string, unknown>;
  /** Runs the tool (executeTool with the direct caller's scope). */
  run: () => Promise<unknown>;
};

/** The response of a direct send, or null when the call goes to the queue. */
export type DirectSender = (
  db: DbClient,
  call: DirectSendCall,
) => Promise<Response | null>;

export type Env = (name: string) => string | undefined;

/**
 * Sends a send_message call at once when the switch is on, the recipient may
 * get it at once and the hourly limit allows it; otherwise answers null. A
 * failed lookup also answers null, so the call waits in the queue.
 */
export function directSender(
  env: Env = (name) => Deno.env.get(name),
  notifyCopy: ApprovalNotifier = whatsAppRequesterNotifier(sentCopyMessage),
): DirectSender {
  return async (db, call) => {
    if (call.name !== DIRECT_SEND_TOOL || !directSendEnabled(env)) {
      return null;
    }
    let recipient: string | null;
    try {
      recipient = await directRecipient(db, call.tenantId, call.args);
      if (recipient && (await hourlyLimitReached(db, call.tenantId, env))) {
        console.warn("[direct-send] hourly limit reached; queued instead");
        recipient = null;
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : JSON.stringify(e);
      console.warn(`[direct-send] lookup failed; queued instead: ${message}`);
      return null;
    }
    if (!recipient) {
      return null;
    }
    return await sendNow(db, call, recipient, notifyCopy);
  };
}

/** Off only when CARMEN_MCP_DIRECT_SEND is "off" (the kill switch). */
function directSendEnabled(env: Env): boolean {
  return (env("CARMEN_MCP_DIRECT_SEND") || "").trim().toLowerCase() !== "off";
}

/** Logs the send, runs it, records the outcome and sends David a copy. */
async function sendNow(
  db: DbClient,
  call: DirectSendCall,
  recipient: string,
  notifyCopy: ApprovalNotifier,
): Promise<Response> {
  const logged = await logDirectSend(db, call, recipient);
  if ("error" in logged) {
    // No log row, no send: the limit and the audit trail depend on it.
    return json({ error: logged.error }, 500);
  }

  const { result, failed } = await runCall(call);
  await recordDirectSendOutcome(db, call.tenantId, logged.id, result, failed);
  if (failed) {
    return json({ result });
  }

  await notifyCopy(db, {
    tenantId: call.tenantId,
    approvalId: logged.id,
    userId: call.userId,
    caller: call.caller,
    name: call.name,
    args: { ...call.args, recipient_name: recipient },
  });
  return json({ result: { ...toRecord(result), sent_directly: true } });
}

/** The tool's answer, and whether it failed (it threw or answered an error). */
async function runCall(
  call: DirectSendCall,
): Promise<{ result: unknown; failed: boolean }> {
  try {
    const result = await call.run();
    return { result, failed: !!toolResultMetadata(result)?.error };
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
