/**
 * Name hints for transcribing a WhatsApp voice note (knowledge-hub skill
 * hebrew-voiceover, "Hebrew transcription"): Whisper gets a prompt of the names and
 * terms it should spell right, and the LLM clean-up gets the org's known names.
 */
import type { DbClient } from "../supabase-clients.ts";
import { fetchKnownEntityNames } from "../carmen/whatsapp-session/known-entities.ts";
import { aiCleanTranscript, aiTranscribe } from "../ai.ts";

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

export type VoiceNoteHints = { prompt: string; knownNames: Array<string> };

/**
 * The org's hints: active clients for Whisper, all clients and team for the clean-up (as before
 * this prompt existed). The Whisper prompt carries names only with the system's own OpenAI key
 * (OPENAI_API_KEY): without it ai.ts may fall back to another org's integration key. Callers
 * pass a tenant only once it is certain (not a shared line's owner before its group).
 */
export async function voiceNoteHints(
  supabase: DbClient | undefined,
  tenantId: string | undefined,
  systemKey = Boolean(Deno.env.get("OPENAI_API_KEY")),
): Promise<VoiceNoteHints> {
  if (!supabase || !tenantId) {
    return { prompt: voiceNotePrompt([]), knownNames: [] };
  }
  const [active, wakeWords, knownNames] = await Promise.all([
    systemKey ? activeClientNames(supabase, tenantId) : [],
    systemKey ? claudeWakeWords(supabase, tenantId) : [],
    fetchKnownEntityNames(supabase, tenantId),
  ]);
  // The words last in the prompt, which drops names from the front, and first in the clean-up's list, which is cut at its end.
  return {
    prompt: voiceNotePrompt([...active, ...wakeWords]),
    knownNames: [...new Set([...wakeWords, ...knownNames])],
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

/** A voice note's cleaned Hebrew transcript with the org's hints, or null. */
export async function transcribeVoiceNoteAudio(
  audio: Blob,
  filename: string,
  supabase?: DbClient,
  tenantId?: string,
): Promise<string | null> {
  const hints = await voiceNoteHints(supabase, tenantId);
  const t = await aiTranscribe(audio, {
    language: "he",
    filename,
    prompt: hints.prompt,
  });
  return t?.trim() ? (await aiCleanTranscript(t, hints)).trim() : null;
}
