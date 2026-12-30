/** The image engines a tenant can use on the keys it runs on, and those keys. */
import { higgsfieldCredential } from "../workshop/higgsfield-credential.ts";
import { connectedProviders } from "../workshop/capabilities.ts";
import type { ImageKeys } from "../workshop/image-providers.ts";
import { orgKeySettings, savedKey } from "../org-keys/key-settings.ts";

// deno-lint-ignore no-explicit-any
type Db = any;

export async function tenantImageKeys(supabase: Db, tenantId: string) {
  const { source, settings } = await orgKeySettings(supabase, tenantId);
  const envOpenAi =
    source === "org"
      ? undefined
      : (Deno.env.get("OPENAI_API_KEY") ?? undefined);
  const connected = connectedProviders(settings, { openai: envOpenAi });
  const keys: ImageKeys = {
    openai: savedKey(settings, "openai_api_key") || envOpenAi,
    google: savedKey(settings, "google_api_key") || undefined,
    elevenlabs: savedKey(settings, "elevenlabs_api_key") || undefined,
    higgsfield:
      higgsfieldCredential(
        settings.higgsfield_api_key_id,
        settings.higgsfield_api_key_secret,
      ) || undefined,
  };
  return { connected, keys };
}
