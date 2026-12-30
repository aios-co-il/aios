/**
 * The claude_send_as_log steps of claude-send-as: claim a queued row, load
 * its line and group and send, then record the outcome.
 */

import { uploadPathOf } from "../_shared/agent-uploads/path.ts";
import { readLink } from "../_shared/agent-uploads/store.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { provingApproval } from "./approval-stamp.ts";
import type { SendOutcome } from "./outcome.ts";
import { type CallFunction, type QueuedSend, sendQueued } from "./send.ts";

export type SendAsDb = Pick<DbClient, "from" | "storage">;

/** Loads the line and the group, then sends. */
export async function sendClaimed(
  db: SendAsDb,
  callFunction: CallFunction,
  send: QueuedSend & { sender_key: string },
): Promise<SendOutcome> {
  const [line, sender] = await Promise.all([
    db
      .from("tenant_integrations")
      .select("integration_type, is_active")
      .eq("id", send.integration_id)
      .eq("tenant_id", send.tenant_id)
      .maybeSingle(),
    db
      .from("claude_send_as_lines")
      .select("sender_user_id")
      .eq("sender_key", send.sender_key)
      .eq("tenant_id", send.tenant_id)
      .maybeSingle(),
  ]);
  if (line.error) {
    throw new Error(`tenant_integrations: ${line.error.message}`);
  }
  if (sender.error) {
    throw new Error(`claude_send_as_lines: ${sender.error.message}`);
  }
  if (!line.data?.is_active) {
    return {
      status: "failed",
      providerMessageId: null,
      error: "the line is not active",
    };
  }
  if (!sender.data) {
    return {
      status: "failed",
      providerMessageId: null,
      error: "the sender has no line",
    };
  }

  let groupId: string | null = null;
  if (send.chat_id.endsWith("@g.us")) {
    const group = await db
      .from("whatsapp_groups")
      .select("id")
      .eq("tenant_id", send.tenant_id)
      .eq("group_chat_id", send.chat_id)
      .limit(1)
      .maybeSingle();
    if (group.error) {
      throw new Error(`whatsapp_groups: ${group.error.message}`);
    }
    groupId = group.data?.id ?? null;
  }

  return sendQueued(
    { ...send, files: await openableFiles(db, send) },
    {
      integrationType: line.data.integration_type,
      senderUserId: sender.data.sender_user_id,
      groupId,
      approvalId: await provingApproval(db, send, groupId),
    },
    callFunction,
  );
}

/** The files, with each of the tenant's own uploads as a link the line can open. */
function openableFiles(db: SendAsDb, send: QueuedSend): Promise<Array<string>> {
  return Promise.all(
    send.files.map((file) => {
      const path = uploadPathOf(file, send.tenant_id);
      return path ? readLink(db, path) : file;
    }),
  );
}

/** Moves a queued row to sending and returns it; null when it was not queued. */
export async function claim(
  db: SendAsDb,
  logId: string,
): Promise<(QueuedSend & { sender_key: string }) | null> {
  const { data, error } = await db
    .from("claude_send_as_log")
    .update({ status: "sending", updated_at: new Date().toISOString() })
    .eq("id", logId)
    .eq("status", "queued")
    .select(
      "id, tenant_id, sender_key, integration_id, chat_id, content, files, requested_by",
    )
    .maybeSingle();
  if (error) {
    throw new Error(`claude_send_as_log claim: ${error.message}`);
  }
  return data;
}

/** Writes the outcome on the log row. */
export async function record(
  db: SendAsDb,
  logId: string,
  outcome: SendOutcome,
): Promise<void> {
  const { error } = await db
    .from("claude_send_as_log")
    .update({
      status: outcome.status,
      provider_message_id: outcome.providerMessageId,
      error: outcome.error,
      updated_at: new Date().toISOString(),
    })
    .eq("id", logId);
  if (error) {
    throw new Error(`claude_send_as_log record: ${error.message}`);
  }
}
