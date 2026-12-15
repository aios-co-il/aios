import { buildSkillsBlockBySlug } from "../../_shared/skills/registry.ts";
import type { AdminClient } from "../types.ts";

/** The skills whose prompts the writer runs with; the response echoes them. */
export const SKIN_SLUGS = ["seo", "content_writer"];

/** The tenant's active LLM settings (following a shared integration for the key) and its writer skills block. */
export async function loadWritingSetup(admin: AdminClient, tenantId: string) {
  const [{ data: integration }, skinBlock] = await Promise.all([
    admin
      .from("tenant_integrations")
      .select("settings,shared_from_integration_id")
      .eq("tenant_id", tenantId)
      .eq("integration_type", "llm")
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    buildSkillsBlockBySlug(SKIN_SLUGS, tenantId),
  ]);

  let settings = (integration?.settings ?? {}) as Record<string, string>;
  if (integration?.shared_from_integration_id && !settings.openai_api_key) {
    // tenant-scope: a shared integration belongs to the agency tenant that shared it
    const { data: source } = await admin
      .from("tenant_integrations")
      .select("settings")
      .eq("id", integration.shared_from_integration_id)
      .maybeSingle();
    settings = (source?.settings ?? settings) as Record<string, string>;
  }
  return { openAiKey: settings.openai_api_key, skinBlock };
}
