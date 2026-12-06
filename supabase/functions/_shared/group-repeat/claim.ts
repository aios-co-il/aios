/**
 * Manus may deliver one WhatsApp group message twice under different provider ids. The first
 * delivery claims a fingerprint of the message for this minute in processed_webhook_messages;
 * a repeat within the next minute is dropped. A failed claim is logged and the message goes on.
 */
import type { DbClient } from "../supabase-clients.ts";

/** One group message's identity: who wrote what where. */
export type GroupTurn = {
  tenantId: string;
  /** Joined into the fingerprint, e.g. the chat, the author and the text. */
  parts: Array<string>;
};

/** True when this message was already claimed under `provider` within the last minute. */
export async function isRepeatGroupTurn(
  sb: DbClient,
  provider: string,
  turn: GroupTurn,
): Promise<boolean> {
  const digest = await sha256(turn.parts.join("|"));
  const minute = Math.floor(Date.now() / 60_000);
  const { data: previous, error: readError } = await sb
    .from("processed_webhook_messages")
    .select("external_message_id")
    .eq("provider", provider)
    .eq("tenant_id", turn.tenantId)
    .eq("external_message_id", `${digest}:${minute - 1}`)
    .maybeSingle();
  if (readError) {
    console.error(`[group-repeat] ${provider} check failed:`, readError);
  }
  if (previous) {
    return true;
  }
  const { error } = await sb.from("processed_webhook_messages").insert({
    provider,
    tenant_id: turn.tenantId,
    external_message_id: `${digest}:${minute}`,
  });
  if (error?.code === "23505") {
    return true;
  }
  if (error) {
    console.error(
      `[group-repeat] ${provider} claim failed (continuing):`,
      error,
    );
  }
  return false;
}

/** A message's text as the fingerprint compares it. */
export function fingerprintText(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

/** The text's SHA-256, in hex. */
async function sha256(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(bytes))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
