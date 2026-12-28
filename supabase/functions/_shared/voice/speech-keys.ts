/**
 * Whose keys pay for an org's WhatsApp voice notes. By default AIOS's own; an org whose LLM
 * settings say `speech_keys: "org"` (LLMSettings, SpeechKeysCard) speaks and transcribes with its
 * own ElevenLabs and OpenAI keys. Such an org is never moved to AIOS's keys when one of its own is
 * missing or refused, and its keys are read for its own messages only.
 */
import { isRecord } from "../is-record.ts";
import type { DbClient } from "../supabase-clients.ts";

/** An org's own keys; null for one it has not connected. */
export type OrgSpeechKeys = {
  elevenLabs: string | null;
  openai: string | null;
};

/** The org's own keys when it chose them, or null when AIOS's keys are used. Throws on a failed read. */
export async function orgSpeechKeys(
  sb: Pick<DbClient, "from">,
  tenantId: string,
): Promise<OrgSpeechKeys | null> {
  const { data, error } = await sb
    .from("tenant_integrations")
    .select("settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "llm")
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(`speech keys read failed: ${error.message}`);
  }
  const settings = isRecord(data?.settings) ? data.settings : {};
  if (settings.speech_keys !== "org") {
    return null;
  }
  return {
    elevenLabs: text(settings.elevenlabs_api_key),
    openai: text(settings.openai_api_key),
  };
}

/** A saved key, or null when it is empty. */
function text(value: unknown): string | null {
  return typeof value === "string" ? value.trim() || null : null;
}
