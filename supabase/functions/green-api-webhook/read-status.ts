// incomingMessageStatus "read": a chat read on the phone or WhatsApp Web
// marks its inbound CRM messages read on this connection.
import { lastNineDigits } from "./phone-tail.ts";
import type { WebhookCall } from "./request/webhook-call.ts";
import { jsonResponse } from "./respond.ts";

type ReadFilter = Array<[column: string, value: string | null]>;

/** Syncs a read receipt; other statuses are ignored. */
export async function handleReadStatus(call: WebhookCall): Promise<Response> {
  const { status, chatId } = call.webhookData;

  if (status !== "read" || !chatId) {
    return jsonResponse({ received: true });
  }

  const filter = await readChat(call, chatId);
  if (filter) {
    await markInboundRead(call, filter.columns, filter.label);
  }
  return jsonResponse({ success: true, readSynced: true });
}

/** The messages this chat holds: its group, client, lead or unknown number. */
async function readChat(
  call: WebhookCall,
  chatId: string,
): Promise<{ columns: ReadFilter; label: string } | null> {
  const { supabaseClient, tenantId } = call;
  const phoneNumber = chatId.split("@")[0];
  const normalizedPhone = lastNineDigits(phoneNumber);
  const phoneFilter = `phone.ilike.%${normalizedPhone}%,phone.ilike.%${phoneNumber}%`;

  if (chatId.endsWith("@g.us")) {
    const { data: group } = await supabaseClient
      .from("whatsapp_groups")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("group_chat_id", chatId)
      .maybeSingle();
    return group ? { columns: [["group_id", group.id]], label: "group" } : null;
  }

  const { data: client } = await supabaseClient
    .from("clients")
    .select("id")
    .eq("tenant_id", tenantId)
    .or(phoneFilter)
    .maybeSingle();
  if (client) {
    return { columns: [["client_id", client.id]], label: "client" };
  }

  const { data: lead } = await supabaseClient
    .from("leads")
    .select("id")
    .eq("tenant_id", tenantId)
    .or(phoneFilter)
    .maybeSingle();
  if (lead) {
    return { columns: [["lead_id", lead.id]], label: "lead" };
  }

  return {
    columns: [
      ["sender_phone", phoneNumber],
      ["client_id", null],
      ["lead_id", null],
      ["group_id", null],
    ],
    label: "unknown contact",
  };
}

/** Sets read_at on the chat's unread inbound messages; logs a failure. */
async function markInboundRead(
  call: WebhookCall,
  columns: ReadFilter,
  label: string,
): Promise<void> {
  let query = call.supabaseClient
    .from("chat_messages")
    .update({ read_at: new Date().toISOString() })
    .eq("tenant_id", call.tenantId);
  query =
    call.connectionUserId === null
      ? query.is("connection_user_id", null)
      : query.eq("connection_user_id", call.connectionUserId);
  for (const [column, value] of columns) {
    query = value === null ? query.is(column, null) : query.eq(column, value);
  }
  const { error } = await query.eq("direction", "inbound").is("read_at", null);

  if (error) {
    console.error(`❌ Error updating ${label} read status:`, error);
  }
}
