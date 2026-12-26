import { aiTranscribe } from "../_shared/ai.ts";
import { isTenantMember } from "../_shared/auth/tenant-access.ts";
import { type DbClient, serviceClient } from "../_shared/supabase-clients.ts";
import { recentAppMessages } from "../_shared/voice/live-correction/recent-messages.ts";
import {
  type Dictation,
  transcribeDictation,
} from "../_shared/voice/transcribe-dictation.ts";

/** A member's dictation on the org key, corrected with the names of their active organization. */
export async function dictateForMember(
  audio: File,
  userId: string,
): Promise<Dictation | null> {
  const supabase = serviceClient();
  return await transcribeDictation(audio, {
    filename: fileName(audio),
    supabase,
    tenantId: await activeTenant(supabase, userId),
    inApp: true,
    recentMessages: (db, tenantId) => recentAppMessages(db, tenantId, userId),
  });
}

/** Dictation on the user's own key: the engine's text as it is, since the correction runs on the org key. */
export async function dictateOnOwnKey(
  audio: File,
  key: string,
): Promise<Dictation | null> {
  const text = await aiTranscribe(audio, {
    language: "he",
    filename: fileName(audio),
    key,
  });
  return text == null ? null : { text, original: text };
}

function fileName(audio: File): string {
  return audio.name || "audio.ogg";
}

/** The user's active organization while they are a member of it. Without one, no names are read. */
export async function activeTenant(
  supabase: DbClient,
  userId: string,
): Promise<string | undefined> {
  try {
    const { data, error } = await supabase.rpc("get_user_tenant_id", {
      _user_id: userId,
    });
    if (error) {
      throw new Error(`get_user_tenant_id failed: ${error.message}`);
    }
    return data && (await isTenantMember(supabase, data, userId))
      ? data
      : undefined;
  } catch (e) {
    // Dictation still works without the names.
    console.error("[transcribe-voice] active organization not found", e);
    return undefined;
  }
}
