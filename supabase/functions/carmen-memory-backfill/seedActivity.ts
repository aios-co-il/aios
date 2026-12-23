import {
  readMemoryMessages,
  summarizeMemoryMessages,
} from "../_shared/memory-event.ts";
import { upsertPointer, shortText } from "../_shared/carmen-memory.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { readLegacyTaskRow } from "./legacy-rows.ts";

/** Backfill memory pointers for tenant tasks. */
export async function seedTasks(supabase: DbClient, tenant_id: string) {
  const { data } = await supabase
    .from("tasks")
    .select("id,title,notes,status,due_date,created_at,client_id,campaigner_id")
    .eq("tenant_id", tenant_id)
    .limit(2000);
  const rows: Array<unknown> = data ?? [];
  let n = 0;
  for (const raw of rows) {
    const t = readLegacyTaskRow(raw);
    if (!t) {
      console.warn("[memory-backfill] invalid task row skipped");
      continue;
    }

    const assignee = t.assigned_to_campaigner_id ?? t.campaigner_id;
    if (!assignee) {
      continue;
    }

    const written = await upsertPointer(supabase, {
      tenant_id,
      category: "team",
      subcategory: "tasks",
      path: `team/${assignee}/tasks`,
      entity_type: "task",
      entity_id: t.id ?? null,
      title: shortText(t.title, 100),
      summary: shortText(t.description ?? t.notes, 200),
      ref_date: t.due_date ?? t.created_at ?? null,
      importance: t.status === "open" ? 70 : 30,
      metadata: {
        status: t.status ?? null,
        client_id: t.client_id ?? null,
      },
    });
    if (written) {
      n++;
    }
  }

  return n;
}

/** Legacy chat lines stay source-scoped; upsertPointer rejects chat_message pointers. */
export async function seedMessages(
  _supabase: DbClient,
  _tenant_id: string,
  _days: number,
) {
  return 0;
}

/** Backfill memory pointers from supported conversation rows. */
export async function seedConversations(supabase: DbClient, tenant_id: string) {
  const { data } = await supabase
    .from("ai_conversations")
    .select("id,title,messages,user_id,created_at,updated_at")
    .eq("tenant_id", tenant_id)
    .limit(500);
  let n = 0;
  for (const c of data ?? []) {
    const messages = readMemoryMessages(c.messages);
    const summary = summarizeMemoryMessages(messages);
    if (summary === null) {
      continue;
    }
    const month = (c.created_at ?? "").slice(0, 7);
    const topic = c.title ?? "שיחה";
    await upsertPointer(supabase, {
      tenant_id,
      category: "conversations",
      subcategory: month,
      path: `conversations/${topic}/${month}`,
      entity_type: "ai_conversation",
      entity_id: c.id,
      title: shortText(topic, 100),
      summary: shortText(summary, 400),
      ref_date: c.updated_at ?? c.created_at,
      importance: 50,
      metadata: { user_id: c.user_id, message_count: messages.length },
    });
    n++;
  }

  return n;
}
