// One Whisper request for every transcription path, so each failure is logged
// with its HTTP status and body (never the key) and a credit outage alerts
// David on WhatsApp (aios#1672). The error used to be swallowed, leaving only
// "transcription_failed" with no reason.
import { logAiUsage } from "../ai-usage-log.ts";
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

export type WhisperRequestOptions = {
  meetingCodeSwitch?: boolean;
  /** Spoken languages for gpt-transcribe, which takes this list in place of `language`. */
  languages?: Array<string>;
  /** Names and terms gpt-transcribe should spell right. */
  keywords?: Array<string>;
  signal?: AbortSignal;
  /** The key belongs to an org or a user, so its empty credit is no AIOS outage. */
  callersKey?: boolean;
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
  opts?: WhisperRequestOptions,
): Promise<WhisperResponse | null> {
  try {
    const form = new FormData();
    form.append("file", audio, filename);
    const textFields = opts?.languages
      ? fields
      : withWhisperHebrewHints(fields, opts);
    for (const [name, value] of Object.entries(textFields)) {
      form.append(name, value);
    }
    for (const language of opts?.languages ?? []) {
      form.append("languages[]", language);
    }
    for (const keyword of opts?.keywords ?? []) {
      form.append("keywords[]", keyword);
    }
    const r = await fetch(WHISPER_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` }, // fetch sets the multipart boundary
      body: form,
      signal: opts?.signal,
    });
    if (!r.ok) {
      await reportWhisperFailure(r, audio.size, opts?.callersKey);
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

/** Logs a Whisper error response, and alerts David when AIOS's own credit ran out. */
async function reportWhisperFailure(
  r: Response,
  bytes: number,
  callersKey = false,
): Promise<void> {
  const body = await r.text().catch((e) => `<unreadable body: ${e}>`);
  console.error("[whisper] error response", {
    status: r.status,
    body: body.slice(0, 500),
    bytes,
    ...(callersKey ? { callersKey } : {}),
  });
  if (callersKey) {
    return;
  }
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

/** Whisper's plain transcript, or null. `callersKey`: `key` is not AIOS's own. */
export async function whisperText(
  key: string,
  audio: Blob,
  opts: {
    language?: string;
    filename?: string;
    prompt?: string;
    callersKey?: boolean;
  },
): Promise<string | null> {
  const fields = {
    model: "whisper-1",
    language: opts.language || "he",
    ...(opts.prompt ? { prompt: opts.prompt } : {}),
  };
  const j = await requestWhisper(
    key,
    audio,
    opts.filename || "audio.ogg",
    fields,
    { callersKey: opts.callersKey },
  );
  if (!j) {
    return null;
  }
  // Whisper bills $0.006/min; minutes estimated from size (opus ≈ 12KB/s).
  const estMinutes = audio.size / (12 * 1024 * 60);
  logAiUsage({
    source: "aiTranscribe",
    model: "whisper-1",
    cost_usd: +(estMinutes * 0.006).toFixed(6),
    meta: { bytes: audio.size, estimated: true },
  });
  return (j.text ?? "").toString().trim() || null;
}

export { logScribeFailure, logScribeHttpError } from "../fetch-error-log.ts";
