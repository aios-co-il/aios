import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

/**
 * 3. OpenAI API — AIOS's own key from the env secret only (mirrors resolveOpenAIKey in
 * _shared/ai.ts; local for single-file deploys). No tenant integration key is borrowed.
 */
export function resolveOpenAIKey(
  _supabase?: SupabaseClient,
): Promise<string | null> {
  return Promise.resolve(Deno.env.get("OPENAI_API_KEY")?.trim() || null);
}
