/**
 * Durable record of a private text a Manus line is about to send (whatsapp_outbound_intents),
 * written by send-manus-wa-message before its gateway call and consumed by the private echo
 * guard when the line mirrors the send back, so the writer and the reader meet in the database
 * instead of in one function's memory. Rows are keyed by the line's own tenant and the line,
 * which is how manus-wa-webhook resolves the mirror.
 */
import type { DbClient } from "../supabase-clients.ts";
import { hashWhatsAppBody } from "../facebook-lead-dedup.ts";
import { phoneMatchKey } from "../telephony/phone.ts";

/** One private send from a line, as its webhook will see the mirror. */
export type OutboundIntent = {
  /** The line's own tenant (tenant_integrations.tenant_id). */
  tenantId: string;
  integrationId: string;
  /** The recipient's phone, in any form phoneMatchKey reads. */
  phone: string;
  messageText: string;
};

/** A recorded send; release() deletes its intent when the gateway refuses the send. */
export type LineSendIntent = { release(): Promise<void> };

/**
 * Records a line's send to [to] before its gateway call: a private chat's phone. A group's chat
 * id ("…@g.us") records nothing, since only the private self-chat guard reads intents.
 */
export async function lineSendIntent(
  db: Pick<DbClient, "from">,
  line: { id: string; tenant_id: string },
  to: string,
  messageText: string,
): Promise<LineSendIntent> {
  const intentId = to.endsWith("@g.us")
    ? null
    : await recordOutboundIntent(db, {
        tenantId: line.tenant_id,
        integrationId: line.id,
        phone: to,
        messageText,
      });
  return {
    release: async () => {
      await releaseOutboundIntent(db, line.tenant_id, intentId);
    },
  };
}

type IntentKey = {
  tenant_id: string;
  integration_id: string;
  chat_key: string;
  message_hash: string;
};

/**
 * Records the send before the gateway call and returns its id, or null when the send has no
 * phone or text to key it by or the write failed (logged: the send still goes, and the guard
 * falls back to chat_messages).
 */
export async function recordOutboundIntent(
  db: Pick<DbClient, "from">,
  intent: OutboundIntent,
): Promise<string | null> {
  const key = await intentKey(intent);
  if (!key) {
    return null;
  }
  const { data, error } = await db
    .from("whatsapp_outbound_intents")
    .insert(key)
    .select("id")
    .single();
  if (error) {
    console.error("[whatsapp] outbound intent not recorded:", error.message, {
      tenantId: intent.tenantId,
      integrationId: intent.integrationId,
    });
    return null;
  }
  return data?.id ?? null;
}

/**
 * Deletes an intent: one the gateway refused, so no mirror is expected for it, or one a mirror
 * consumed. True when this call deleted the row.
 */
export async function releaseOutboundIntent(
  db: Pick<DbClient, "from">,
  tenantId: string,
  intentId: string | null,
): Promise<boolean> {
  if (!intentId) {
    return false;
  }
  const { data, error } = await db
    .from("whatsapp_outbound_intents")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("id", intentId)
    .select("id");
  if (error) {
    console.error("[whatsapp] outbound intent not released:", error.message, {
      tenantId,
      intentId,
    });
    return false;
  }
  return (data ?? []).length > 0;
}

/**
 * Whether the line has a live intent for this text to this chat; the oldest match is deleted,
 * so each send explains one mirror and the owner's own repeat of the text is not dropped.
 */
export async function consumeOutboundIntent(
  db: Pick<DbClient, "from">,
  intent: OutboundIntent,
  now: Date,
): Promise<boolean> {
  const key = await intentKey(intent);
  if (!key) {
    return false;
  }
  const { data, error } = await db
    .from("whatsapp_outbound_intents")
    .select("id")
    .eq("tenant_id", key.tenant_id)
    .eq("integration_id", key.integration_id)
    .eq("chat_key", key.chat_key)
    .eq("message_hash", key.message_hash)
    .gt("expires_at", now.toISOString())
    .order("created_at", { ascending: true })
    .limit(1);
  if (error) {
    console.error("[whatsapp] outbound intent lookup failed:", error.message);
    return false;
  }
  const matched = data?.[0]?.id;
  if (!matched) {
    return false;
  }
  // Two mirrors racing for one intent: only the one whose delete took the row is an echo.
  return releaseOutboundIntent(db, key.tenant_id, matched);
}

/** The row key of an intent; null when the phone or the text cannot key it. */
async function intentKey(intent: OutboundIntent): Promise<IntentKey | null> {
  const chatKey = phoneMatchKey(intent.phone);
  const messageHash = await hashWhatsAppBody(intent.messageText);
  if (!chatKey || !messageHash || !intent.tenantId || !intent.integrationId) {
    return null;
  }
  return {
    tenant_id: intent.tenantId,
    integration_id: intent.integrationId,
    chat_key: chatKey,
    message_hash: messageHash,
  };
}
