import {
  CREATIVE_DIRECT_SKIN,
  CREATIVE_DIRECT_SKIN_SLUG,
} from "../../_shared/creativeDirectStanding.ts";
import { sb } from "../db.ts";

/** The Creative Direct skin text: the tenant's row, else the global row, else the built-in default. */
export async function loadCreativeSkinText(tenantId: string): Promise<string> {
  await ensureCreativeDirectSkin(tenantId);
  const { data: tenant } = await sb()
    .from("ai_skills")
    .select("goal,constraints,system_prompt,steps")
    .eq("slug", CREATIVE_DIRECT_SKIN_SLUG)
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .maybeSingle();
  const row =
    tenant ??
    // tenant-scope: the global skill row (scope=global) is shared by every tenant.
    (
      await sb()
        .from("ai_skills")
        .select("goal,constraints,system_prompt,steps")
        .eq("slug", CREATIVE_DIRECT_SKIN_SLUG)
        .eq("scope", "global")
        .eq("is_active", true)
        .maybeSingle()
    ).data;
  if (!row) {
    return [
      CREATIVE_DIRECT_SKIN.goal,
      CREATIVE_DIRECT_SKIN.constraints,
      CREATIVE_DIRECT_SKIN.system_prompt,
      CREATIVE_DIRECT_SKIN.steps,
    ].join("\n");
  }
  return [row.goal, row.constraints, row.system_prompt, row.steps]
    .filter(Boolean)
    .join("\n");
}

/** Insert a tenant skin row when neither a tenant nor a global one is active. */
export async function ensureCreativeDirectSkin(tenantId: string) {
  const { data: tenant } = await sb()
    .from("ai_skills")
    .select("id")
    .eq("slug", CREATIVE_DIRECT_SKIN_SLUG)
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .maybeSingle();
  if (tenant) {
    return;
  }
  // tenant-scope: the global skill row (scope=global) is shared by every tenant.
  const { data: global } = await sb()
    .from("ai_skills")
    .select("id")
    .eq("slug", CREATIVE_DIRECT_SKIN_SLUG)
    .eq("scope", "global")
    .eq("is_active", true)
    .maybeSingle();
  if (global) {
    return;
  }
  await sb().from("ai_skills").insert({
    slug: CREATIVE_DIRECT_SKIN.slug,
    scope: "tenant",
    tenant_id: tenantId,
    name: CREATIVE_DIRECT_SKIN.name,
    description: CREATIVE_DIRECT_SKIN.description,
    goal: CREATIVE_DIRECT_SKIN.goal,
    constraints: CREATIVE_DIRECT_SKIN.constraints,
    system_prompt: CREATIVE_DIRECT_SKIN.system_prompt,
    steps: CREATIVE_DIRECT_SKIN.steps,
    allowed_tools: CREATIVE_DIRECT_SKIN.allowed_tools,
    triggers: CREATIVE_DIRECT_SKIN.triggers,
    handoff_slugs: CREATIVE_DIRECT_SKIN.handoff_slugs,
    is_active: true,
    created_by_agent: true,
  });
}
