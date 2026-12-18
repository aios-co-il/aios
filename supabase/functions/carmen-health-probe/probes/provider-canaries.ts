import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import type { CheckRow } from "../check-row.ts";
import { probeAnthropic } from "./anthropic.ts";
import { probeGemini } from "./gemini.ts";
import { resolveProviderKeys } from "./provider-keys.ts";

/**
 * 3d. Credit canaries for the OTHER LLM providers Carmen can fail over to.
 * Carmen's brain may run on Google (Gemini) or Anthropic (Claude), not only
 * OpenAI — so the monitor must watch every provider that has a key, otherwise
 * a spend cap / empty balance on the ACTIVE provider stays invisible (exactly
 * the blind spot that once let Carmen go silent while "openai_quota" was green).
 */
export async function probeProviderCanaries(
  supabase: SupabaseClient,
  rows: Array<CheckRow>,
): Promise<void> {
  const { gKey, aKey } = await resolveProviderKeys(supabase);
  if (gKey) {
    await probeGemini(supabase, rows, gKey);
  }
  if (aKey) {
    await probeAnthropic(supabase, rows, aKey);
  }
}
