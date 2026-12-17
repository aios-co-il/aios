// One Whisper request for every transcription path, so each failure is logged
// with its HTTP status and body (never the key) and a credit outage alerts
// David on WhatsApp (aios#1672). The error used to be swallowed, leaving only
// "transcription_failed" with no reason.
import { isOpenAIQuotaError, notifyOpenAIQuotaOut } from "./quota-alert.ts";
import { withWhisperHebrewHints } from "./whisper-hebrew.ts";

const WHISPER_URL = "https://api.openai.com/v1/audio/transcriptions";

/** One verbose_json segment, as Whisper returns it. */
export type WhisperSegment = {
  start?: number;
  end?: number;
  text?: string;
  no_speech_prob?: number;
};

/** Whisper's JSON answer: `text`, plus segments for verbose_json. */
export type WhisperResponse = {
  text?: string;
  segments?: Array<WhisperSegment>;
  duration?: number;
};

/**
 * Posts `audio` to Whisper with `fields` (model, language, response_format…)
 * and returns the parsed JSON, or null after logging why it failed.
 */
export async function requestWhisper(
  key: string,
  audio: Blob,
  filename: string,
  fields: Record<string, string>,
  opts?: { meetingCodeSwitch?: boolean },
): Promise<WhisperResponse | null> {
  try {
    const form = new FormData();
    form.append("file", audio, filename);
    for (const [name, value] of Object.entries(
      withWhisperHebrewHints(fields, opts),
    )) {
      form.append(name, value);
    }
    const r = await fetch(WHISPER_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` }, // fetch sets the multipart boundary
      body: form,
    });
    if (!r.ok) {
      await reportWhisperFailure(r, audio.size);
      return null;
    }
    return await r.json();
  } catch (e) {
    console.error("[whisper] request failed", {
      error: e instanceof Error ? e.message : String(e),
      bytes: audio.size,
    });
    return null;
  }
}

/** Logs a Whisper error response and alerts David when credit ran out. */
async function reportWhisperFailure(r: Response, bytes: number): Promise<void> {
  const body = await r.text().catch((e) => `<unreadable body: ${e}>`);
  console.error("[whisper] error response", {
    status: r.status,
    body: body.slice(0, 500),
    bytes,
  });
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (isOpenAIQuotaError(r.status, body) && supabaseUrl && serviceRoleKey) {
    await notifyOpenAIQuotaOut({
      supabaseUrl,
      serviceRoleKey,
      reason: `Whisper החזיר ${r.status} insufficient_quota — הקרדיט ב-OpenAI נגמר`,
    });
  }
}

export { logScribeFailure, logScribeHttpError } from "../fetch-error-log.ts";
