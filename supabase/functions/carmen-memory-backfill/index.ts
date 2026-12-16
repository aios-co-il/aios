import { serviceClient } from "../_shared/supabase-clients.ts";
import { createBackfillHandler, corsHeaders } from "./handler.ts";
import { seedTasks, seedMessages } from "./seedActivity.ts";
// (provider migrated to OpenAI via _shared — touch to force redeploy)
// Carmen Memory Backfill — seed knowledge kingdom from existing data
// Idempotent. Run per-tenant or for all tenants.
import { upsertPointer, shortText } from "../_shared/carmen-memory.ts";
import { readMemoryMessages } from "../_shared/memory-event.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

type SeedModule =
  "system_map" | "clients" | "team" | "tasks" | "messages" | "conversations";

Deno.serve(
  createBackfillHandler(async (req) => {
    const supabase = serviceClient();
    const url = new URL(req.url);
    const tenantParam = url.searchParams.get("tenant_id");
    const module = url.searchParams.get("module") ?? "all";
    const messagesDays = parseInt(
      url.searchParams.get("messages_days") ?? "90",
    );

    let tenants: Array<string> = [];
    if (tenantParam) {
      tenants = [tenantParam];
    } else {
      const { data } = await supabase.from("tenants").select("id");
      tenants = (data ?? []).map((t) => t.id);
    }

    const stats: Record<string, Partial<Record<SeedModule, number>>> = {};
    for (const tenant_id of tenants) {
      stats[tenant_id] = {};
      if (module === "all" || module === "system_map") {
        stats[tenant_id].system_map = await seedSystemMap(supabase, tenant_id);
      }

      if (module === "all" || module === "clients") {
        stats[tenant_id].clients = await seedClients(supabase, tenant_id);
      }

      if (module === "all" || module === "team") {
        stats[tenant_id].team = await seedTeam(supabase, tenant_id);
      }

      if (module === "all" || module === "tasks") {
        stats[tenant_id].tasks = await seedTasks(supabase, tenant_id);
      }

      if (module === "all" || module === "messages") {
        stats[tenant_id].messages = await seedMessages(
          supabase,
          tenant_id,
          messagesDays,
        );
      }

      if (module === "all" || module === "conversations") {
        stats[tenant_id].conversations = await seedConversations(
          supabase,
          tenant_id,
        );
      }
    }

    return new Response(JSON.stringify({ ok: true, stats }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }),
);

const SYSTEM_MAP_ENTRIES = [
  [
    "clients",
    "טבלת לקוחות. שדות מרכזיים: name, agency_id, status (active/onboarding/paused/ended), mood_status (happy/wavering/churn_risk/not_progressing), tier, contact_name, phone, email.",
  ],
  [
    "leads",
    "טבלת לידים. נורמליזציה לפי 9 ספרות אחרונות של טלפון. הופך ללקוח כשנסגר (status=closed + won_date).",
  ],
  [
    "campaigners",
    "צוות הקמפיינרים והSEO. שדות: full_name, role[], phone, active.",
  ],
  ["client_team", "שיוך קמפיינר ללקוח (many-to-many)."],
  ["tasks", "משימות. סטטוסים: open/in_progress/done בלבד."],
  [
    "chat_messages",
    "כל ההודעות בכל הערוצים (WhatsApp/Telegram/ManyChat). שדות: provider, direction, sender_phone, client_id, lead_id, group_id.",
  ],
  ["ai_agents", "סוכני AI במערכת. כרמן היא is_primary=true."],
  ["agent_tasks", "משימות מתוזמנות של כרמן (self-management)."],
  [
    "tenant_integrations",
    "אינטגרציות פעילות לכל ארגון (Google Ads, GA, GSC, Ahrefs, ManyChat, וכו').",
  ],
  ["automations", "אוטומציות מבוססות טריגרים."],
  ["agencies", "סוכנויות שמכילות לקוחות."],
  ["finance", "תנועות כספיות (income/expense) פר לקוח."],
];

/** Seed memory pointers for the supported system map entries. */
async function seedSystemMap(supabase: DbClient, tenant_id: string) {
  let n = 0;
  for (const [name, desc] of SYSTEM_MAP_ENTRIES) {
    await upsertPointer(supabase, {
      tenant_id,
      category: "system_map",
      subcategory: null,
      path: `system_map/${name}`,
      entity_type: "table",
      entity_id: name,
      title: name,
      summary: desc,
      importance: 90,
      metadata: { table_name: name },
    });
    n++;
  }

  return n;
}

/** Backfill memory pointers for tenant clients. */
async function seedClients(supabase: DbClient, tenant_id: string) {
  const { data } = await supabase
    .from("clients")
    .select("id,name,agency_id,status,mood_status,tier,industry,contact_name")
    .eq("tenant_id", tenant_id);
  let n = 0;
  for (const c of data ?? []) {
    const summary = [
      c.industry && `תעשייה: ${c.industry}`,
      c.status && `סטטוס: ${c.status}`,
      c.mood_status && `מצב: ${c.mood_status}`,
      c.tier && `דרגה: ${c.tier}`,
    ]
      .filter(Boolean)
      .join(" · ");
    await upsertPointer(supabase, {
      tenant_id,
      category: "clients",
      path: `clients/${c.id}`,
      entity_type: "client",
      entity_id: c.id,
      title: c.name ?? "לקוח",
      summary,
      importance: c.tier === "premium" ? 80 : 60,
      metadata: {
        agency_id: c.agency_id,
        status: c.status,
        mood_status: c.mood_status,
      },
    });
    n++;
  }

  return n;
}

/** Backfill memory pointers for tenant team members. */
async function seedTeam(supabase: DbClient, tenant_id: string) {
  const { data } = await supabase
    .from("campaigners")
    .select("id,full_name,role,phone,active")
    .eq("tenant_id", tenant_id);
  let n = 0;
  for (const c of data ?? []) {
    await upsertPointer(supabase, {
      tenant_id,
      category: "team",
      path: `team/${c.id}`,
      entity_type: "campaigner",
      entity_id: c.id,
      title: c.full_name ?? "חבר צוות",
      summary: [
        c.role &&
          `תפקיד: ${Array.isArray(c.role) ? c.role.join(", ") : c.role}`,
        c.phone && `טלפון: ${c.phone}`,
      ]
        .filter(Boolean)
        .join(" · "),
      importance: 60,
      metadata: { active: c.active },
    });
    n++;
  }

  // assigned clients
  const { data: links } = await supabase
    .from("client_team")
    .select("client_id,campaigner_id,clients!inner(name,tenant_id)")
    .eq("clients.tenant_id", tenant_id);
  for (const l of links ?? []) {
    await upsertPointer(supabase, {
      tenant_id,
      category: "team",
      subcategory: "assigned_clients",
      path: `team/${l.campaigner_id}/assigned_clients`,
      entity_type: "client",
      entity_id: l.client_id,
      title: l.clients?.name ?? "לקוח",
      importance: 50,
      metadata: { campaigner_id: l.campaigner_id },
    });
  }

  return n;
}

/** Backfill memory pointers from supported conversation rows. */
async function seedConversations(supabase: DbClient, tenant_id: string) {
  const { data } = await supabase
    .from("ai_conversations")
    .select("id,title,messages,user_id,created_at,updated_at")
    .eq("tenant_id", tenant_id)
    .limit(500);
  let n = 0;
  for (const c of data ?? []) {
    const messages = readMemoryMessages(c.messages);
    const summary = messages
      .slice(-4)
      .flatMap((message) =>
        message ? [`${message.role}: ${shortText(message.content, 80)}`] : [],
      )
      .join("\n");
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
