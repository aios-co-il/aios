import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

/**
 * 3. OpenAI API — key from env or the active llm integration row
 * (mirrors resolveOpenAIKey in _shared/ai.ts; local for single-file deploys).
 */
export async function resolveOpenAIKey(
  supabase: SupabaseClient,
): Promise<string | null> {
  let openaiKey = Deno.env.get("OPENAI_API_KEY") ?? null;
  if (!openaiKey) {
    try {
      const { data: llmRows } = await supabase
        .from("tenant_integrations")
        .select("settings")
        .eq("integration_type", "llm")
        .eq("is_active", true);
      for (const row of llmRows ?? []) {
        const k = (row.settings as Record<string, unknown>)?.openai_api_key;
        if (typeof k === "string" && k.trim()) {
          openaiKey = k.trim();
          break;
        }
      }
    } catch {
      /* no key → check skipped */
    }
  }
  return openaiKey;
}
