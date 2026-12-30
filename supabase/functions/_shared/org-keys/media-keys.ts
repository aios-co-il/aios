/** The keys that transcribe and describe an org's recordings, by its choice (key-source.ts). */
import { resolveOpenAIKey } from "../openai/resolve-key.ts";
import type { DbClient } from "../supabase-clients.ts";
import { ownKeySettings, savedKey } from "./key-settings.ts";
import { OrgKeyMissingError } from "./missing-key.ts";

export type MediaKeys = {
  openai: string | null;
  elevenLabs: string | null;
  /** The keys are the org's own, so AIOS's never stand in for a missing one. */
  ownKeys: boolean;
};

/** The org's own keys if it runs on them, else AIOS's. `tenantId` comes from the loaded row. */
export async function mediaKeys(
  db: Pick<DbClient, "from">,
  tenantId: string,
): Promise<MediaKeys> {
  const own = await ownKeySettings(db, tenantId);
  if (own) {
    return {
      openai: savedKey(own, "openai_api_key"),
      elevenLabs: savedKey(own, "elevenlabs_api_key"),
      ownKeys: true,
    };
  }
  return {
    openai: await resolveOpenAIKey(),
    elevenLabs: Deno.env.get("ELEVENLABS_API_KEY")?.trim() || null,
    ownKeys: false,
  };
}

/** The key of one provider; an org on its own keys without it gets the message that names it. */
export function requireKey(
  keys: MediaKeys,
  provider: "OpenAI" | "ElevenLabs",
): string {
  const key = provider === "OpenAI" ? keys.openai : keys.elevenLabs;
  if (key) {
    return key;
  }
  if (keys.ownKeys) {
    throw new OrgKeyMissingError(provider);
  }
  throw new Error(`${provider.toUpperCase()}_API_KEY is not configured`);
}
