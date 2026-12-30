import { aiTranscribe } from "../_shared/ai.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { callerTenant } from "../_shared/voice/live-correction/caller-tenant.ts";
import { recentAppMessages } from "../_shared/voice/live-correction/recent-messages.ts";
import {
  type Dictation,
  transcribeDictation,
} from "../_shared/voice/transcribe-dictation.ts";

/** A member's dictation on the keys their organization runs on, corrected with the names of the organization they work in. */
export async function dictateForMember(
  audio: File,
  userId: string,
  requestedTenantId: string | null,
): Promise<Dictation | null> {
  const supabase = serviceClient();
  return await transcribeDictation(audio, {
    filename: fileName(audio),
    supabase,
    tenantId: await callerTenant(supabase, userId, requestedTenantId),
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
