import { supabase } from "@/integrations/supabase/client";
import type { LastMessageData, TestTriggerConfig } from "./types";

interface MessageGroup {
  id: string;
  group_name: string | null;
  group_chat_id: string | null;
}

/** Who a message came from: a group, a lead, a client or unknown. */
function contactType(row: {
  group_id: string | null;
  lead_id: string | null;
  client_id: string | null;
}) {
  if (row.group_id) {
    return "group";
  }
  if (row.lead_id) {
    return "lead";
  }
  return row.client_id ? "client" : "unknown";
}

/**
 * The tenant's newest chat message that matches the trigger's filters (group,
 * connection, keyword), as the trigger's test data, with its raw text; null
 * when none matches.
 */
export async function loadLastMessage(
  tenantId: string,
  triggerConfig: TestTriggerConfig,
): Promise<{ message: LastMessageData; rawText: string | null } | null> {
  let query = supabase
    .from("chat_messages")
    .select(
      "*, whatsapp_groups!chat_messages_group_id_fkey(id, group_name, group_chat_id)",
    )
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(1);
  if (triggerConfig?.source_filter === "group" && triggerConfig?.group_id) {
    query = query.eq("group_id", triggerConfig.group_id);
  }
  if (triggerConfig?.connection_user_id) {
    query = query.eq("connection_user_id", triggerConfig.connection_user_id);
  }
  if (triggerConfig?.keyword) {
    query = query.ilike("message_text", `%${triggerConfig.keyword}%`);
  }
  const { data, error } = await query.maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    return null;
  }
  const group = (data as { whatsapp_groups?: MessageGroup | null })
    .whatsapp_groups;
  const message: LastMessageData = {
    sender_name: data.sender_name || "לא ידוע",
    sender_phone: data.sender_phone || "",
    message_text: data.message_text || "",
    group_id: group?.id || null,
    group_name: group?.group_name || null,
    group_chat_id: group?.group_chat_id || null,
    contact_type: contactType(data),
    contact_id: data.lead_id || data.client_id || data.group_id || null,
    contact_name: group?.group_name || data.sender_name || "לא ידוע",
    connection_user_id: data.connection_user_id || "",
    direction: data.direction,
    created_at: data.created_at,
    lead_id: data.lead_id,
    client_id: data.client_id,
  };
  return { message, rawText: data.message_text };
}
