/**
 * The spoken answer made sayable before the voice engine hears it: normalized (normalize.ts),
 * then the org's and the built-in pronunciations (pronounce.ts). Nothing here leaves AIOS.
 * The written answer is untouched. A failed step speaks the text it got so far.
 */
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { loadPronunciations } from "../../_shared/carmen/pronunciations/dictionary.ts";
import type { Speaker } from "../spoken-answer.ts";
import { normalizeSpoken } from "./normalize.ts";
import { sayTerms } from "./pronounce.ts";

/** The speaker that prepares its text first; the voice and the model stay the speaker's. */
export function preparedSpeaker(speak: Speaker, db: () => DbClient): Speaker {
  return async (text, signal, voice, tenantId) => {
    let said = text;
    try {
      said = normalizeSpoken(text);
      const own = tenantId ? await loadPronunciations(db(), tenantId) : [];
      said = sayTerms(said, own);
    } catch (error) {
      console.error(
        "[carmen-project-reply] spoken text kept as it was:",
        error instanceof Error ? error.message : String(error),
      );
    }
    return speak(said, signal, voice, tenantId);
  };
}
