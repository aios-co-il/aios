import type { VoiceNoteSpeaker } from "../../_shared/carmen/voices/voice-note-speaker.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { speakable } from "../../_shared/carmen/speech/speakable.ts";
import { orgSpeechKeys } from "../../_shared/voice/speech-keys.ts";
import type { Speaker } from "../spoken-answer.ts";

/**
 * The speaker of a project's answer: the voice-note speaker with the text made sayable first and
 * the keys the answer's org speaks with (its own when it chose them, else AIOS's). A failed keys
 * read throws, so the answer goes without voice and never on the wrong keys. The written answer is
 * untouched.
 */
export function preparedSpeaker(
  speak: VoiceNoteSpeaker,
  db: () => DbClient,
): Speaker {
  return async (text, signal, voice, tenantId) => {
    const [said, orgKeys] = await Promise.all([
      speakable(text, { db, tenantId }),
      orgSpeechKeys(db(), tenantId),
    ]);
    return speak(said, signal, voice, orgKeys);
  };
}
