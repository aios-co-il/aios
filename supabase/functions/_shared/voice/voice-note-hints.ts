/**
 * Name hints for transcribing a WhatsApp voice note (knowledge-hub skill
 * hebrew-voiceover, "Hebrew transcription"): Whisper gets a prompt of the names and
 * terms it should spell right, and the LLM clean-up gets the org's known names.
 */
import type { DbClient } from "../supabase-clients.ts";
import { fetchKnownEntityNames } from "../carmen/whatsapp-session/known-entities.ts";
import { aiCleanTranscript, aiTranscribe } from "../ai.ts";
import { recordShadowTranscript } from "./shadow-transcript.ts";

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

/** Whisper reads at most ~224 prompt tokens; Hebrew runs ~2 characters a token. */
const PROMPT_MAX_CHARS = 440;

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

/** The org's hints: active clients for Whisper, all clients and team for the clean-up. */
export async function voiceNoteHints(
  supabase: DbClient | undefined,
  tenantId: string | undefined,
): Promise<VoiceNoteHints> {
  if (!supabase || !tenantId) {
    return { prompt: voiceNotePrompt([]), knownNames: [] };
  }
  const [active, knownNames] = await Promise.all([
    activeClientNames(supabase, tenantId),
    fetchKnownEntityNames(supabase, tenantId),
  ]);
  return { prompt: voiceNotePrompt(active), knownNames };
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

/** A voice note's cleaned Hebrew transcript with the org's hints, or null. */
export async function transcribeVoiceNoteAudio(
  audio: Blob,
  filename: string,
  supabase?: DbClient,
  tenantId?: string,
  messageId?: string | null,
): Promise<string | null> {
  const hints = await voiceNoteHints(supabase, tenantId);
  const started = Date.now();
  const t = await aiTranscribe(audio, {
    language: "he",
    filename,
    prompt: hints.prompt,
  });
  const whisperMs = Date.now() - started;
  const shadow = recordShadowTranscript({
    supabase,
    tenantId,
    messageId,
    audio,
    filename,
    prompt: hints.prompt,
    whisperText: t?.trim() || null,
    whisperMs,
  });
  const text = t?.trim() ? (await aiCleanTranscript(t, hints)).trim() : null;
  await shadow;
  return text;
}
