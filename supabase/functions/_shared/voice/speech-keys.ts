/** The speech keys of an org that runs on its own keys (org-keys/key-source.ts). */
import { ownKeySettings, savedKey } from "../org-keys/key-settings.ts";
import type { DbClient } from "../supabase-clients.ts";

/** An org's own keys; null for one it has not connected. */
export type OrgSpeechKeys = {
  elevenLabs: string | null;
  openai: string | null;
};

/** The org's own keys when it runs on them, or null when AIOS's are used. Throws on a failed read. */
export async function orgSpeechKeys(
  sb: Pick<DbClient, "from">,
  tenantId: string,
): Promise<OrgSpeechKeys | null> {
  const own = await ownKeySettings(sb, tenantId);
  return (
    own && {
      elevenLabs: savedKey(own, "elevenlabs_api_key"),
      openai: savedKey(own, "openai_api_key"),
    }
  );
}
