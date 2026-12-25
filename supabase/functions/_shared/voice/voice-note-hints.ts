/**
 * Name hints for transcribing a WhatsApp voice note (knowledge-hub skill
 * hebrew-voiceover, "Hebrew transcription"): Whisper gets a prompt of the names and
 * terms it should spell right, Scribe gets them as keyterms, and the LLM clean-up gets the
 * org's known names.
 */
import type { DbClient } from "../supabase-clients.ts";
import { fetchKnownEntityNames } from "../carmen/whatsapp-session/known-entities.ts";
import { cleanHints } from "../transcription-engines/hints.ts";

/** Terms the team says in most voice notes; Whisper weighs the prompt's end most. */
export const VOICE_NOTE_TERMS = [
  "קמפיין",
  "וובינר",
  "CTO",
  "גרוק",
  "היגספילד",
  "קרנליוס",
  "ליקנש",
  "MiniMe",
  "AIOS",
  "לילו",
  "כרמן",
];

/** Whisper reads at most ~224 prompt tokens; Hebrew names run ~1.65 characters a token. */
const PROMPT_MAX_CHARS = 360;

/**
 * The Whisper prompt: client names first and the fixed terms last, dropping names
 * from the front until it fits, so the terms always stay.
 */
export function voiceNotePrompt(clientNames: Array<string>): string {
  const tail = VOICE_NOTE_TERMS.join(", ");
  const names = [...new Set(clientNames.map((n) => n.trim()).filter(Boolean))];
  while (
    names.length &&
    [...names, tail].join(", ").length > PROMPT_MAX_CHARS
  ) {
    names.shift();
  }
  return [...names, tail].join(", ");
}

export type VoiceNoteHints = {
  prompt: string;
  /** What Scribe should spell right, most said first, within its limits. */
  keyterms: Array<string>;
  knownNames: Array<string>;
};

/**
 * The org's hints: active clients for Whisper, the team and active clients for Scribe, and all
 * clients and team for the clean-up. The Whisper prompt carries names only with the system's own OpenAI key
 * (OPENAI_API_KEY): without it ai.ts may fall back to another org's integration key. Callers
 * pass a tenant only once it is certain (not a shared line's owner before its group).
 */
export async function voiceNoteHints(
  supabase: DbClient | undefined,
  tenantId: string | undefined,
  systemKey = Boolean(Deno.env.get("OPENAI_API_KEY")),
): Promise<VoiceNoteHints> {
  if (!supabase || !tenantId) {
    return {
      prompt: voiceNotePrompt([]),
      keyterms: cleanHints(VOICE_NOTE_TERMS),
      knownNames: [],
    };
  }
  const [active, team, wakeWords, knownNames] = await Promise.all([
    activeClientNames(supabase, tenantId),
    activeTeamNames(supabase, tenantId),
    claudeWakeWords(supabase, tenantId),
    fetchKnownEntityNames(supabase, tenantId),
  ]);
  // The words last in the prompt, which drops names from the front, and first in the clean-up's list, which is cut at its end.
  return {
    prompt: voiceNotePrompt(systemKey ? [...active, ...wakeWords] : []),
    keyterms: cleanHints([
      ...VOICE_NOTE_TERMS,
      ...wakeWords,
      ...team,
      ...active,
    ]),
    knownNames: [...new Set([...wakeWords, ...active, ...knownNames])],
  };
}

/** The org's active client names; empty on any failure (hints are best-effort). */
async function activeClientNames(
  supabase: DbClient,
  tenantId: string,
): Promise<Array<string>> {
  try {
    const { data } = await supabase
      .from("clients")
      .select("name")
      .eq("tenant_id", tenantId)
      .eq("status", "active")
      .limit(200);
    return (data ?? []).map((c) => String(c?.name ?? ""));
  } catch {
    return [];
  }
}

/** The org's active team members' names; empty on any failure, so the note itself gets through. */
async function activeTeamNames(
  supabase: DbClient,
  tenantId: string,
): Promise<Array<string>> {
  try {
    const { data, error } = await supabase
      .from("campaigners")
      .select("full_name")
      .eq("tenant_id", tenantId)
      .eq("active", true)
      .limit(100);
    if (error) {
      throw error;
    }
    return (data ?? []).map((member) => member.full_name ?? "");
  } catch (e) {
    console.error("[voice-note] team names not read", e);
    return [];
  }
}

/** What the org's people call their own Claude ("זומי"), which a transcript must spell right. */
async function claudeWakeWords(
  supabase: DbClient,
  tenantId: string,
): Promise<Array<string>> {
  try {
    const { data } = await supabase
      .from("tenant_claude_routes")
      .select("wake_word")
      .eq("tenant_id", tenantId)
      .eq("active", true)
      .limit(50);
    return (data ?? []).flatMap((route) => route.wake_word?.trim() || []);
  } catch {
    return [];
  }
}
