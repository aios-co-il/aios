import type { DbClient } from "../../_shared/supabase-clients.ts";
import { speakable } from "../../_shared/carmen/speech/speakable.ts";
import type { Speaker } from "../spoken-answer.ts";

/**
 * The speaker that makes its text sayable first; the voice and the model stay the speaker's, and
 * the written answer is untouched.
 */
export function preparedSpeaker(speak: Speaker, db: () => DbClient): Speaker {
  return async (text, signal, voice, tenantId) =>
    speak(
      await speakable(text, tenantId ? { db, tenantId } : undefined),
      signal,
      voice,
      tenantId,
    );
}
