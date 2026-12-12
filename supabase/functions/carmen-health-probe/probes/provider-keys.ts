import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { serviceClient } from "../../_shared/supabase-clients.ts";
import { anthropicCanaryKey } from "../anthropic-canary.ts";

/** The active llm integration's Google and Anthropic keys (null when unset). */
export async function resolveProviderKeys(
  supabase: SupabaseClient,
): Promise<{ gKey: string | null; aKey: string | null }> {
  let gKey: string | null = null,
    aKey: string | null = null;
  try {
    const { data: llmRow } = await supabase
      .from("tenant_integrations")
      .select("settings")
      .eq("integration_type", "llm")
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const s = (llmRow?.settings as Record<string, unknown>) || {};
    gKey =
      typeof s.google_api_key === "string" && s.google_api_key.trim()
        ? s.google_api_key.trim()
        : null;
    aKey = await anthropicCanaryKey(serviceClient(), s);
  } catch {
    /* no keys → canaries skipped */
  }
  return { gKey, aKey };
}
