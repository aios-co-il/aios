import { aiCleanTranscript, aiTranscribe } from "../ai.ts";
import type { DbClient } from "../supabase-clients.ts";
import { correctTranscript } from "./live-correction/correct-transcript.ts";
import { liveCorrectionOn } from "./live-correction/enabled.ts";
import { voiceNoteHints } from "./voice-note-hints.ts";

/** Who is dictating. Without a certain tenant, no org's names or messages are read. */
export type DictationSource = {
  filename: string;
  supabase?: DbClient;
  tenantId?: string;
  /** The last messages of the conversation the words belong to. */
  recentMessages?: (
    supabase: DbClient,
    tenantId: string,
  ) => Promise<Array<string>>;
};

export type Dictation = {
  text: string;
  /** What the engine heard, before any correction. */
  original: string;
};

/**
 * Spoken words as text, or null when no engine heard any. For an org with the live correction the
 * engine takes Hebrew and English and gets the org's names, and the correction also reads the
 * last messages; any other org keeps the Hebrew transcript and its clean-up.
 */
export async function transcribeDictation(
  audio: Blob,
  source: DictationSource,
): Promise<Dictation | null> {
  const { filename, supabase, tenantId } = source;
  const live = liveCorrectionOn(tenantId);
  const [hints, recentMessages] = await Promise.all([
    voiceNoteHints(supabase, tenantId),
    live && supabase && tenantId
      ? source.recentMessages?.(supabase, tenantId).catch((e) => {
          // Only a help to the correction: the words themselves must still get through.
          console.error("[live-correction] last messages not read", e);
          return [];
        })
      : undefined,
  ]);

  const heard = await aiTranscribe(audio, {
    language: "he",
    filename,
    prompt: hints.prompt,
    ...(live ? { secondaryLanguages: ["en"], keyterms: hints.keyterms } : {}),
  });
  const original = heard?.trim();
  if (!original) {
    return null;
  }

  const text = live
    ? await correctTranscript(original, {
        knownNames: hints.knownNames,
        recentMessages,
        tenantId,
      })
    : await aiCleanTranscript(original, hints);
  return { text: text.trim(), original };
}
