import { upsertPointer } from "../../_shared/carmen-memory.ts";
import {
  CREATIVE_DIRECT_SKIN,
  CREATIVE_DIRECT_SKIN_SLUG,
} from "../../_shared/creativeDirectStanding.ts";
import { sb } from "../db.ts";
import { ensureCreativeDirectSkin } from "./skin.ts";

/** The tenant's twelve latest taste lessons as a bullet list. */
export async function loadTasteLessons(tenantId: string): Promise<string> {
  const { data } = await sb()
    .from("carmen_memory_pointers")
    .select("summary,title,created_at")
    .eq("tenant_id", tenantId)
    .eq("entity_id", CREATIVE_DIRECT_SKIN_SLUG)
    .eq("category", "creative")
    .order("created_at", { ascending: false })
    .limit(12);
  const lines = (data ?? [])
    .map((row) => String((row as { summary?: string }).summary || "").trim())
    .filter(Boolean);
  return lines.map((line) => `- ${line}`).join("\n");
}

/** Store a taste lesson in memory and append it to the tenant's skin steps. */
export async function rememberCreativeLesson(
  tenantId: string,
  itemId: string,
  lesson: string,
) {
  const text = lesson.trim().slice(0, 500);
  if (!text) {
    return;
  }
  const id = crypto.randomUUID();
  await upsertPointer(sb(), {
    tenant_id: tenantId,
    category: "creative",
    subcategory: "direct_taste",
    path: `creative/direct/lessons/${id}`,
    entity_type: "skill",
    entity_id: CREATIVE_DIRECT_SKIN_SLUG,
    title: "טעם מקריאייטיב דיירקט",
    summary: text,
    importance: 72,
    metadata: { item_id: itemId },
    withEmbedding: true,
  });
  await ensureCreativeDirectSkin(tenantId);
  const { data: tenant } = await sb()
    .from("ai_skills")
    .select("id,steps")
    .eq("slug", CREATIVE_DIRECT_SKIN_SLUG)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const stamp = new Date().toISOString().slice(0, 10);
  const bullet = `- ${stamp}: ${text}`;
  if (tenant?.id) {
    const previous = String(tenant.steps || CREATIVE_DIRECT_SKIN.steps);
    const lines = previous
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    const kept = [...lines.filter((line) => line !== bullet), bullet].slice(
      -24,
    );
    await sb()
      .from("ai_skills")
      .update({ steps: kept.join("\n") })
      .eq("id", tenant.id);
    return;
  }
  // tenant-scope: the global skill row (scope=global) is shared by every tenant.
  const { data: global } = await sb()
    .from("ai_skills")
    .select("goal,constraints,system_prompt,steps,description,name")
    .eq("slug", CREATIVE_DIRECT_SKIN_SLUG)
    .eq("scope", "global")
    .maybeSingle();
  await sb()
    .from("ai_skills")
    .insert({
      slug: CREATIVE_DIRECT_SKIN.slug,
      scope: "tenant",
      tenant_id: tenantId,
      name: global?.name || CREATIVE_DIRECT_SKIN.name,
      description: global?.description || CREATIVE_DIRECT_SKIN.description,
      goal: global?.goal || CREATIVE_DIRECT_SKIN.goal,
      constraints: global?.constraints || CREATIVE_DIRECT_SKIN.constraints,
      system_prompt:
        global?.system_prompt || CREATIVE_DIRECT_SKIN.system_prompt,
      steps: [
        String(global?.steps || CREATIVE_DIRECT_SKIN.steps),
        "טעם שנצבר מריג׳קטים:",
        bullet,
      ]
        .filter(Boolean)
        .join("\n"),
      allowed_tools: CREATIVE_DIRECT_SKIN.allowed_tools,
      triggers: CREATIVE_DIRECT_SKIN.triggers,
      handoff_slugs: CREATIVE_DIRECT_SKIN.handoff_slugs,
      is_active: true,
      created_by_agent: true,
    });
}
