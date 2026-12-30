import { aiCleanTranscript, aiTranscribe } from "../ai.ts";
import type { DbClient } from "../supabase-clients.ts";
import { correctText } from "./live-correction/correct-text.ts";
import { correctionLinks } from "./live-correction/correction-chain.ts";
import { liveCorrectionOn } from "./live-correction/enabled.ts";
import { OrgKeyMissingError } from "../org-keys/missing-key.ts";
import { orgSpeechKeys } from "./speech-keys.ts";
import { type VoiceNoteHints, voiceNoteHints } from "./voice-note-hints.ts";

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
 * keys is heard and corrected on them alone, and a missing OpenAI one throws OrgKeyMissingError.
 */
export async function transcribeDictation(
  audio: Blob,
  source: DictationSource,
): Promise<Dictation | null> {
  const { supabase, tenantId } = source;
  const own =
    supabase && tenantId ? await orgSpeechKeys(supabase, tenantId) : null;
  // Whisper is told the org's names only on a key that is not another org's (voiceNoteHints).
  const hints = await voiceNoteHints(
    supabase,
    tenantId,
    ...(own ? [true] : []),
  );
  const heard = own
    ? await hearOnOrgKey(audio, source, own.openai, hints)
    : await hear(audio, source, hints);
  const original = heard?.trim();
  if (!original) {
    return null;
  }
  const text = liveCorrectionOn(tenantId)
    ? await correctText(
        original,
        {
          knownNames: hints.knownNames,
          recentMessages: await recentMessages(source),
          tenantId,
        },
        { links: await correctionLinks(supabase, tenantId) },
      )
    : await aiCleanTranscript(original, {
        knownNames: hints.knownNames,
        paidBy: own ? tenantId : undefined,
      });
  return { text: text.trim(), original };
}

/** The last messages for the live correction. Only a help: the words must still get through. */
async function recentMessages({
  supabase,
  tenantId,
  recentMessages: read,
}: DictationSource): Promise<Array<string> | undefined> {
  if (!supabase || !tenantId || !read) {
    return undefined;
  }
  try {
    return await read(supabase, tenantId);
  } catch (e) {
    console.error("[live-correction] last messages not read", e);
    return [];
  }
}

/** What AIOS's engines hear. */
async function hear(
  audio: Blob,
  { filename, tenantId }: DictationSource,
  hints: VoiceNoteHints,
): Promise<string | null> {
  return await aiTranscribe(audio, {
    language: "he",
    filename,
    prompt: hints.prompt,
    ...(liveCorrectionOn(tenantId)
      ? { secondaryLanguages: ["en"], keyterms: hints.keyterms }
      : {}),
  });
}

/** What Whisper hears on the org's own OpenAI key. */
async function hearOnOrgKey(
  audio: Blob,
  { filename, tenantId }: DictationSource,
  key: string | null,
  { prompt }: VoiceNoteHints,
): Promise<string | null> {
  if (!key) {
    console.error(
      `[voice-note] tenant ${tenantId} uses its own keys and has no OpenAI one`,
    );
    throw new OrgKeyMissingError("OpenAI");
  }
  return await aiTranscribe(audio, { language: "he", filename, prompt, key });
}
