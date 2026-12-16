import { upsertPointer, shortText } from "../_shared/carmen-memory.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { readLegacyMessageRow, readLegacyTaskRow } from "./legacy-rows.ts";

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

/** Backfill memory pointers from supported legacy message rows. */
export async function seedMessages(
  supabase: DbClient,
  tenant_id: string,
  days: number,
) {
  const since = new Date(Date.now() - days * 24 * 3600 * 1000).toISOString();
  const { data } = await supabase
    .from("chat_messages")
    .select(
      "id,message_text,provider,direction,sender_name,sender_phone,client_id,lead_id,group_id,created_at",
    )
    .eq("tenant_id", tenant_id)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(5000);
  const rows: Array<unknown> = data ?? [];
  let n = 0;
  for (const raw of rows) {
    const m = readLegacyMessageRow(raw);
    if (!m) {
      console.warn("[memory-backfill] invalid message row skipped");
      continue;
    }

    const body = m.message_text ?? "";
    if (!body || body.trim().length < 2) {
      continue;
    }

    const date = (m.created_at ?? "").slice(0, 10);
    const channel = m.provider ?? "unknown";
    const written = await upsertPointer(supabase, {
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
        direction: m.direction ?? null,
        client_id: m.client_id ?? null,
        lead_id: m.lead_id ?? null,
        sender_phone: m.sender_phone ?? null,
      },
    });
    if (written) {
      n++;
    }
  }

  return n;
}
