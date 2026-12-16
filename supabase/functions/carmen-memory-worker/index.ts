import { serviceClient } from "../_shared/supabase-clients.ts";
import { indexChatMessage, indexAiConversation } from "./conversationIndex.ts";
// (provider migrated to OpenAI via _shared — touch to force redeploy)
// Carmen Memory Worker — processes outbox into pointers/episodes
// Idempotent, batch-based, durable (failed rows get retried)
import { upsertPointer, shortText } from "../_shared/carmen-memory.ts";
import type { Tables } from "../_shared/database.types.ts";
import { errorMessage } from "../_shared/error-message.ts";
import {
  clientMemorySchema,
  campaignerMemorySchema,
  taskMemorySchema,
  chatMemorySchema,
  conversationMemorySchema,
  type ClientMemory,
  type CampaignerMemory,
  type TaskMemory,
} from "../_shared/memory-event.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const BATCH = 100;

const MAX_RETRIES = 5;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const supabase = serviceClient();

  // Pull a batch of unprocessed outbox rows
  const { data: rows, error } = await supabase
    .from("carmen_memory_outbox")
    .select("*")
    .is("processed_at", null)
    .lt("retry_count", MAX_RETRIES)
    .order("created_at", { ascending: true })
    .limit(BATCH);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let ok = 0,
    fail = 0;
  for (const row of rows ?? []) {
    try {
      await processEvent(supabase, row);
      await supabase
        .from("carmen_memory_outbox")
        .update({ processed_at: new Date().toISOString() })
        .eq("id", row.id);
      ok++;
    } catch (e) {
      fail++;
      await supabase
        .from("carmen_memory_outbox")
        .update({
          retry_count: (row.retry_count ?? 0) + 1,
          error: String(errorMessage(e) ?? e).slice(0, 500),
        })
        .eq("id", row.id);
    }
  }

  return new Response(
    JSON.stringify({ processed: ok, failed: fail, total: rows?.length ?? 0 }),
    {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
});

/** Dispatch the memory-indexing event to its source-specific handler. */
async function processEvent(
  supabase: DbClient,
  row: Tables<"carmen_memory_outbox">,
) {
  const { entity_type, entity_id, op, payload, tenant_id } = row;
  if (!tenant_id) {
    return;
  } // skip rows without tenant_id

  if (op === "delete") {
    // Soft-invalidate pointers for this entity
    await supabase
      .from("carmen_memory_pointers")
      .update({ valid_until: new Date().toISOString() })
      .eq("tenant_id", tenant_id)
      .eq("entity_type", entity_type)
      .eq("entity_id", entity_id)
      .is("valid_until", null);

    return;
  }

  switch (entity_type) {
    case "client":
      return indexClient(
        supabase,
        tenant_id,
        clientMemorySchema.parse(payload),
      );
    case "campaigner":
      return indexCampaigner(
        supabase,
        tenant_id,
        campaignerMemorySchema.parse(payload),
      );
    case "task":
      return indexTask(supabase, tenant_id, taskMemorySchema.parse(payload));
    case "chat_message":
      return indexChatMessage(
        supabase,
        tenant_id,
        chatMemorySchema.parse(payload),
      );
    case "ai_conversation":
      return indexAiConversation(
        supabase,
        tenant_id,
        conversationMemorySchema.parse(payload),
      );
  }
}

/** Refresh the memory pointer for the client record. */
async function indexClient(
  supabase: DbClient,
  tenant_id: string,
  c: ClientMemory,
) {
  const summary = [
    c.industry && `תעשייה: ${c.industry}`,
    c.status && `סטטוס: ${c.status}`,
    c.mood_status && `מצב רוח: ${c.mood_status}`,
    c.tier && `דרגה: ${c.tier}`,
    c.contact_name && `איש קשר: ${c.contact_name}`,
  ]
    .filter(Boolean)
    .join(" · ");

  await upsertPointer(supabase, {
    tenant_id,
    category: "clients",
    subcategory: null,
    path: `clients/${c.id}`,
    entity_type: "client",
    entity_id: c.id ?? null,
    title: c.name ?? "לקוח",
    summary,
    importance: c.tier === "premium" ? 80 : 60,
    metadata: {
      agency_id: c.agency_id,
      status: c.status,
      mood_status: c.mood_status,
    },
  });
}

/** Refresh the memory pointer for the campaigner record. */
async function indexCampaigner(
  supabase: DbClient,
  tenant_id: string,
  c: CampaignerMemory,
) {
  await upsertPointer(supabase, {
    tenant_id,
    category: "team",
    subcategory: null,
    path: `team/${c.id}`,
    entity_type: "campaigner",
    entity_id: c.id ?? null,
    title: c.full_name ?? "חבר צוות",
    summary: [
      c.role && `תפקיד: ${Array.isArray(c.role) ? c.role.join(", ") : c.role}`,
      c.phone && `טלפון: ${c.phone}`,
    ]
      .filter(Boolean)
      .join(" · "),
    importance: 60,
    metadata: { active: c.active },
  });

  // Also refresh assigned_clients folder
  const { data: links } = await supabase
    .from("client_team")
    .select("client_id, clients!inner(name)")
    .eq("campaigner_id", c.id);
  if (links?.length) {
    for (const l of links) {
      await upsertPointer(supabase, {
        tenant_id,
        category: "team",
        subcategory: "assigned_clients",
        path: `team/${c.id}/assigned_clients`,
        entity_type: "client",
        entity_id: l.client_id,
        title: l.clients?.name ?? "לקוח",
        importance: 50,
        metadata: { campaigner_id: c.id },
      });
    }
  }
}

/** Refresh the memory pointer for the task record. */
async function indexTask(supabase: DbClient, tenant_id: string, t: TaskMemory) {
  const assignee = t.assigned_to_campaigner_id ?? t.campaigner_id;
  if (!assignee) {
    return;
  }

  await upsertPointer(supabase, {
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
    metadata: { status: t.status, client_id: t.client_id },
  });
  // Also link under client communications if has client
  if (t.client_id) {
    await upsertPointer(supabase, {
      tenant_id,
      category: "clients",
      subcategory: "updates",
      path: `clients/${t.client_id}/updates`,
      entity_type: "task",
      entity_id: t.id ?? null,
      title: shortText(t.title, 100),
      ref_date: t.due_date ?? t.created_at ?? null,
      importance: 50,
      metadata: { task_status: t.status },
    });
  }
}
