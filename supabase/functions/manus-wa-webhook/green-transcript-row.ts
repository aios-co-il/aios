/**
 * The text of the Green API row stored for a WhatsApp message, looked up by
 * the provider message id. The webhook polls this while Green transcribes a
 * voice note, so a miss must stay cheap (aios#1743): the query filters on
 * (tenant_id, idMessage) with no ORDER BY, which lets the planner use
 * idx_chat_messages_tenant_provider_msg_id. An ORDER BY created_at made it
 * walk the tenant's whole Green API history instead and hit the statement
 * timeout. Rows sharing an idMessage are the same message, so any one serves.
 */
import type { DbClient } from "../_shared/supabase-clients.ts";

/** The row's message_text, or "" when there is no row yet or the read failed. */
export async function greenRowText(
  sb: Pick<DbClient, "from">,
  tenantId: string,
  messageId: string,
): Promise<string> {
  const { data, error } = await sb
    .from("chat_messages")
    .select("message_text")
    .eq("tenant_id", tenantId)
    .eq("raw_provider_data->>idMessage", messageId)
    .eq("provider", "green_api")
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error(
      `[manus-wa voice] paired Green API row for message ${messageId} not read: ${error.message}`,
    );
    return "";
  }

  return String(data?.message_text || "").trim();
}
