import { logAiUsage } from "../_shared/ai.ts";
import { requestWhisper } from "../_shared/openai/whisper.ts";
import { mediaKeys } from "../_shared/org-keys/media-keys.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { ENGINE_MODELS } from "../_shared/transcription-engines/engines.ts";
import { runTranscriptionEngine } from "../_shared/transcription-engines/run-engine.ts";
import { WHISPER_MAX_BYTES } from "../transcribe-recording/audio-format.ts";

const SIGNED_URL_SECONDS = 10 * 60;
// The app waits for the answer, and a request that sends nothing for 150 seconds is cut.
const SCRIBE_TIMEOUT_MS = 100_000;
const FALLBACK_TIMEOUT_MS = 40_000;

/** The call's text with its speakers apart; from OpenAI, without them, when ElevenLabs fails. */
export async function transcribeCall(
  supabase: DbClient,
  path: string,
  tenantId: string,
): Promise<string> {
  try {
    const { text } = await runTranscriptionEngine(supabase, "elevenlabs", {
      recording: { id: "phone-call", tenant_id: tenantId, client_id: null },
      audioUrl: await signedUrl(supabase, path),
      seconds: 0,
      reference: null,
      timeoutMs: SCRIBE_TIMEOUT_MS,
    });
    return text;
  } catch (scribeError) {
    console.error("[transcribe-phone-call] Scribe failed", scribeError);
    const text = await transcribeWithOpenAI(supabase, path, tenantId);
    if (text) {
      return text;
    }
    throw scribeError;
  }
}

/** Null when the org has no OpenAI key, the file is over OpenAI's limit, or OpenAI fails too. */
async function transcribeWithOpenAI(
  supabase: DbClient,
  path: string,
  tenantId: string,
): Promise<string | null> {
  const keys = await mediaKeys(supabase, tenantId);
  if (!keys.openai) {
    return null;
  }
  const { data: audio, error } = await supabase.storage
    .from("recordings")
    .download(path);
  if (error) {
    throw new Error(`reading the call's file failed: ${error.message}`);
  }
  if (audio.size > WHISPER_MAX_BYTES) {
    return null;
  }

  const answer = await requestWhisper(
    keys.openai,
    audio,
    path.slice(path.lastIndexOf("/") + 1),
    { model: ENGINE_MODELS.openai },
    {
      languages: ["he"],
      signal: AbortSignal.timeout(FALLBACK_TIMEOUT_MS),
      callersKey: keys.ownKeys,
    },
  );
  const text = answer?.text?.trim();
  if (!text) {
    return null;
  }
  logAiUsage({
    source: "transcriptionEngine",
    model: ENGINE_MODELS.openai,
    tenant_id: tenantId,
    meta: { recording_id: "phone-call", bytes: audio.size },
  });
  return text;
}

async function signedUrl(supabase: DbClient, path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from("recordings")
    .createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error) {
    throw new Error(`signed audio url failed: ${error.message}`);
  }
  return data.signedUrl;
}
