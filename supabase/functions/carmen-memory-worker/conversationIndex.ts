import { upsertPointer, shortText } from "../_shared/carmen-memory.ts";
import type {
  ChatMemory,
  ConversationMemory,
} from "../_shared/memory-event.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

/** Refresh the memory pointer for the stored chat message. */
export async function indexChatMessage(
  supabase: DbClient,
  tenant_id: string,
  m: ChatMemory,
) {
  // Skip noise: very short or empty messages
  const body = m.message_text ?? m.message ?? m.body ?? m.text ?? "";
  if (!body || body.trim().length < 2) {
    return;
  }

  const date = (m.created_at ?? new Date().toISOString()).slice(0, 10);
  const channel = m.provider ?? "unknown";

  // 1. Date-indexed entry
  await upsertPointer(supabase, {
    tenant_id,
    category: "messages",
    subcategory: channel,
    path: `messages/${date}/${channel}`,
    entity_type: "chat_message",
    entity_id: m.id ?? null,
    title:
      `${m.direction ?? ""} ${m.sender_name ?? m.sender_phone ?? ""}`.trim(),
    summary: shortText(body, 200),
    ref_date: m.created_at ?? null,
    importance: 30,
    metadata: {
      direction: m.direction,
      client_id: m.client_id,
      lead_id: m.lead_id,
      group_id: m.group_id,
      sender_phone: m.sender_phone,
    },
  });

  // 2. Cross-link under client/lead communications
  const entity_id = m.client_id || m.lead_id;
  if (entity_id) {
    const path = m.client_id
      ? `clients/${entity_id}/communications`
      : `leads/${entity_id}/communications`;
    const category = m.client_id ? "clients" : "leads";
    await upsertPointer(supabase, {
      tenant_id,
      category,
      subcategory: "communications",
      path,
      entity_type: "chat_message",
      entity_id: m.id ?? null,
      title: `${channel} · ${m.direction}`,
      summary: shortText(body, 200),
      ref_date: m.created_at ?? null,
      importance: 40,
      metadata: { channel, direction: m.direction },
    });
  }
}

/** Refresh the memory pointer for the AI conversation. */
export async function indexAiConversation(
  supabase: DbClient,
  tenant_id: string,
  c: ConversationMemory,
) {
  // Index as episode pointer
  const messages = Array.isArray(c.messages) ? c.messages : [];
  const summary = messages
    .slice(-4)
    .flatMap((message) =>
      message ? [`${message.role}: ${shortText(message.content, 80)}`] : [],
    )
    .join("\n");
  const month = (c.created_at ?? new Date().toISOString()).slice(0, 7);
  const topic = c.title ?? "שיחה";
  await upsertPointer(supabase, {
    tenant_id,
    category: "conversations",
    subcategory: month,
    path: `conversations/${topic}/${month}`,
    entity_type: "ai_conversation",
    entity_id: c.id ?? null,
    title: shortText(topic, 100),
    summary: shortText(summary, 400),
    ref_date: c.updated_at ?? c.created_at ?? null,
    importance: 50,
    metadata: { user_id: c.user_id, message_count: messages.length },
  });
}
