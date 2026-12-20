import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

/**
 * 3. OpenAI API — AIOS's own key (mirrors resolveOpenAIKey in _shared/ai.ts; local for
 * single-file deploys): the OPENAI_API_KEY env secret, else the `llm` key of AIOS's system org
 * alone. No other org's integration key is borrowed.
 */
export async function resolveOpenAIKey(
  supabase?: SupabaseClient,
): Promise<string | null> {
  const envKey = Deno.env.get("OPENAI_API_KEY")?.trim();
  if (envKey) {
    return envKey;
  }
  if (!supabase) {
    return null;
  }
  const systemTenantId =
    Deno.env.get("AIOS_SYSTEM_TENANT_ID")?.trim() ||
    "2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019";
  try {
    const { data } = await supabase
      .from("tenant_integrations")
      .select("settings")
      .eq("tenant_id", systemTenantId)
      .eq("integration_type", "llm")
      .eq("is_active", true);
    const key = (data ?? [])
      .map(
        (row: { settings?: { openai_api_key?: unknown } | null }) =>
          row?.settings?.openai_api_key,
      )
      .find((k: unknown) => typeof k === "string" && k.trim());
    return typeof key === "string" ? key.trim() : null;
  } catch {
    return null; // no key: the check is skipped
  }
}
