import type { Database } from "../../_shared/database.types.ts";
import { ok } from "../payload/respond.ts";
import type { ManusPayload } from "../payload/types.ts";
import type { ManusLine } from "../turn/context.ts";

/** Marks the line's stored message read when its receipt says so. */
export async function handleMessageAck(
  { supabase, tenantId }: ManusLine,
  payload: ManusPayload,
): Promise<Response> {
  const messageId = payload.messageId;
  const ack = Number(payload.ack);
  if (!messageId) {
    return ok({ received: true });
  }

  const { data: msg } = await supabase
    .from("chat_messages")
    .select("id, read_at")
    .eq("tenant_id", tenantId)
    .eq("provider", "manus_wa")
    .eq("raw_provider_data->>messageId", String(messageId))
    .maybeSingle();

  if (msg) {
    const update: Database["public"]["Tables"]["chat_messages"]["Update"] = {};
    if (ack >= 3 && !msg.read_at) {
      update.read_at = new Date().toISOString();
    }
    if (Object.keys(update).length > 0) {
      await supabase.from("chat_messages").update(update).eq("id", msg.id);
    }
  }

  return ok({ received: true });
}
