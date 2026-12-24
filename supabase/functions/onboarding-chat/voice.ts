/**
 * A recorded answer turned into text (David, 23.12): the page records, this transcribes, and the
 * page sends the text as an ordinary message. A recording, not a live call, so only the
 * transcription is paid. Each one is claimed against the link's cap first.
 */
import { aiTranscribe } from "../_shared/ai.ts";
import { decodeBase64 } from "jsr:@std/encoding@1/base64";
import { sha256Hex } from "../_shared/onboarding/token.ts";
import { type DbClient, serviceClient } from "../_shared/supabase-clients.ts";
import { MAX_AUDIO_BYTES, MAX_TRANSCRIPTIONS } from "./limits.ts";

/** What the page gets back: the text, or why there is none. */
export type VoiceResult =
  | { status: "ok"; text: string }
  | {
      status:
        "not_found" | "done" | "expired" | "limit" | "too_large" | "empty";
    };

const AUDIO_TYPES: Record<string, string> = {
  "audio/webm": "answer.webm",
  "audio/ogg": "answer.ogg",
  "audio/mp4": "answer.m4a",
  "audio/mpeg": "answer.mp3",
};

const HTTP_STATUS: Record<string, number> = {
  not_found: 404,
  expired: 410,
  done: 409,
  limit: 429,
};

/** The response to a recorded answer: its text, or why there is none. Nothing is stored but the count. */
export async function voiceResponse(
  token: string,
  audio: string,
  mimeType: unknown,
): Promise<{ body: Record<string, string>; status: number }> {
  try {
    const result = await transcribeAnswer(
      serviceClient(),
      await sha256Hex(token),
      audio,
      typeof mimeType === "string" ? mimeType : "",
    );
    return result.status === "ok"
      ? { body: { text: result.text }, status: 200 }
      : {
          body: { error: result.status },
          status: HTTP_STATUS[result.status] ?? 400,
        };
  } catch (error) {
    console.error(
      "onboarding-chat transcribe failed:",
      error instanceof Error ? error.message : String(error),
    );
    return { body: { error: "failed" }, status: 500 };
  }
}

/** Checks the recording, claims one transcription for the link, and transcribes it. */
export async function transcribeAnswer(
  db: DbClient,
  tokenHash: string,
  audioBase64: string,
  mimeType: string,
): Promise<VoiceResult> {
  const filename = AUDIO_TYPES[mimeType.split(";")[0].trim()];
  if (!filename || audioBase64.length > (MAX_AUDIO_BYTES * 4) / 3 + 4) {
    return { status: "too_large" };
  }
  const bytes = decodeBase64(audioBase64);
  if (bytes.length === 0 || bytes.length > MAX_AUDIO_BYTES) {
    return { status: bytes.length === 0 ? "empty" : "too_large" };
  }

  const claim = await claimTranscription(db, tokenHash);
  if (claim !== "ok") {
    return { status: claim };
  }
  const text = await aiTranscribe(new Blob([bytes], { type: mimeType }), {
    filename,
  });
  return text ? { status: "ok", text } : { status: "empty" };
}

/** One more transcription for this link, under its row lock and cap. */
async function claimTranscription(
  db: DbClient,
  tokenHash: string,
): Promise<"ok" | "not_found" | "done" | "expired" | "limit"> {
  const { data, error } = await db.rpc("onboarding_claim_transcription", {
    p_token_hash: tokenHash,
    p_max: MAX_TRANSCRIPTIONS,
  });
  if (error) {
    throw new Error(`transcription claim failed: ${error.message}`);
  }
  const status = (data as { status?: string } | null)?.status;
  return status === "ok" ||
    status === "done" ||
    status === "expired" ||
    status === "limit"
    ? status
    : "not_found";
}
