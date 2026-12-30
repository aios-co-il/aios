import { aiCleanTranscript, aiTranscribe } from "../ai.ts";
import type { DbClient } from "../supabase-clients.ts";
import { correctText } from "./live-correction/correct-text.ts";
import { liveCorrectionOn } from "./live-correction/enabled.ts";
import { OrgKeyMissingError } from "../org-keys/missing-key.ts";
import { orgSpeechKeys } from "./speech-keys.ts";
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
 * last messages; any other org keeps the Hebrew transcript and its clean-up. An org on its own
 * keys is heard on them alone, and a missing one throws OrgKeyMissingError.
 */
export async function transcribeDictation(
  audio: Blob,
  source: DictationSource,
): Promise<Dictation | null> {
  const { filename, supabase, tenantId } = source;
  if (supabase && tenantId) {
    const own = await orgSpeechKeys(supabase, tenantId);
    if (own) {
      return await transcribeOnOrgKey(audio, source, own.openai);
    }
  }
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
    ? await correctText(original, {
        knownNames: hints.knownNames,
        recentMessages,
        tenantId,
      })
    : await aiCleanTranscript(original, hints);
  return { text: text.trim(), original };
}

/** The engine's text as it is, on the org's OpenAI key alone: the correction runs on AIOS's keys. */
async function transcribeOnOrgKey(
  audio: Blob,
  { filename, supabase, tenantId }: DictationSource,
  key: string | null,
): Promise<Dictation | null> {
  if (!key) {
    console.error(
      `[voice-note] tenant ${tenantId} uses its own keys and has no OpenAI one`,
    );
    throw new OrgKeyMissingError("OpenAI");
  }
  const { prompt } = await voiceNoteHints(supabase, tenantId, true);
  const heard = await aiTranscribe(audio, {
    language: "he",
    filename,
    prompt,
    key,
  });
  const text = heard?.trim();
  return text ? { text, original: text } : null;
}
