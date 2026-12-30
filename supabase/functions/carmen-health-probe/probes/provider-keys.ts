import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { SYSTEM_AI_TENANT_ID } from "../../_shared/openai/resolve-key.ts";

/** The Google and Anthropic keys of AIOS's own org (null when unset). */
export async function resolveProviderKeys(
  supabase: SupabaseClient,
): Promise<{ gKey: string | null; aKey: string | null }> {
  const { data, error } = await supabase
    .from("tenant_integrations")
    .select("settings")
    .eq("tenant_id", SYSTEM_AI_TENANT_ID)
    .eq("integration_type", "llm")
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("[probe] provider keys read failed", error.message);
  }
  const settings = (data?.settings ?? {}) as Record<string, unknown>;
  return {
    gKey: trimmed(settings.google_api_key),
    aKey: trimmed(settings.anthropic_api_key),
  };
}

function trimmed(value: unknown): string | null {
  return typeof value === "string" ? value.trim() || null : null;
}
