/**
 * Speaks a WhatsApp voice note: a project's answer in its route's voice
 * (carmen_project_routes.voice), a line's reply in the line's voice (send-manus-wa-voice). An
 * ElevenLabs voice asks ElevenLabs for Ogg/Opus and keeps the file only when it really is an
 * Ogg file, the container a WhatsApp voice note needs (AIO-654); otherwise, and for an OpenAI
 * voice or no voice, OpenAI text-to-speech speaks it (voice-choice.ts picks the voice).
 */
import { aiSpeak } from "../../openai/speech.ts";
import type { OrgSpeechKeys } from "../../voice/speech-keys.ts";
import { chooseSpeechVoice } from "./voice-choice.ts";
import { ELEVENLABS_VOICES } from "./elevenlabs-voices.ts";

const ELEVENLABS_FORMAT = "opus_48000_64";
// Multilingual v2 has no Hebrew; v4 speaks it, faster and more naturally than v3 (23.12, David
// asked for quicker, flowing speech). Its defaults are what David heard in the samples.
const ELEVENLABS_MODEL = "eleven_v4";
const HEBREW_LETTER = /[\u05D0-\u05EA]/;
/**
 * v4 has no speed setting, so an audio tag asks for the pace instead: in the samples it spoke
 * the same sentence about 15% quicker. The tag is direction, never read aloud.
 */
const DELIVERY_TAG = "[fast-paced, casual, warm]";

/** The ElevenLabs request body: Hebrew text is marked as Hebrew so the model never guesses. */
export function elevenLabsBody(text: string): Record<string, unknown> {
  const body = { text: `${DELIVERY_TAG} ${text}`, model_id: ELEVENLABS_MODEL };
  return HEBREW_LETTER.test(text) ? { ...body, language_code: "he" } : body;
}

/** Whether the bytes are an Ogg file (they start with the "OggS" capture pattern). */
export function isOggFile(bytes: Uint8Array): boolean {
  return (
    bytes.length > 4 &&
    bytes[0] === 0x4f &&
    bytes[1] === 0x67 &&
    bytes[2] === 0x67 &&
    bytes[3] === 0x53
  );
}

/** The ElevenLabs speech as an Ogg/Opus voice note, or null (no key, failure, not Ogg). */
export async function elevenLabsVoiceNote(
  text: string,
  voiceId: string,
  signal: AbortSignal,
  apiKey = Deno.env.get("ELEVENLABS_API_KEY") ?? "",
  fetchImpl: typeof fetch = fetch,
): Promise<Uint8Array | null> {
  if (!apiKey) {
    console.error("[voice-note] ElevenLabs voice asked but no key is set");
    return null;
  }
  const res = await fetchImpl(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=${ELEVENLABS_FORMAT}`,
    {
      method: "POST",
      headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify(elevenLabsBody(text)),
      signal,
    },
  ).catch((e) => {
    console.error("[voice-note] ElevenLabs request failed", e);
    return null;
  });
  if (!res?.ok) {
    console.error(
      `[voice-note] ElevenLabs ${res?.status ?? "-"}: ${(await res?.text().catch(() => "")) ?? ""}`.slice(
        0,
        300,
      ),
    );
    return null;
  }
  const audio = await res.arrayBuffer().catch((e) => {
    console.error("[voice-note] ElevenLabs audio was cut off", e);
    return null;
  });
  if (!audio) {
    return null;
  }
  const bytes = new Uint8Array(audio);
  if (!isOggFile(bytes)) {
    console.error("[voice-note] ElevenLabs audio is not an Ogg file");
    return null;
  }
  return bytes;
}

type SpeakerDeps = {
  eleven: typeof elevenLabsVoiceNote;
  openai: typeof aiSpeak;
};

/**
 * Speaks text as ogg/opus in a voice id; null when neither service spoke it. With `orgKeys` only
 * the org's own keys are used, a missing one included: AIOS's never stand in.
 */
export type VoiceNoteSpeaker = (
  text: string,
  signal: AbortSignal,
  voice?: string | null,
  orgKeys?: OrgSpeechKeys | null,
) => Promise<Uint8Array | null>;

/** The speaker for a voice id; an unknown voice falls back to the default, logged. */
export function voiceNoteSpeaker(
  deps: SpeakerDeps = { eleven: elevenLabsVoiceNote, openai: aiSpeak },
): VoiceNoteSpeaker {
  return async (text, signal, voice, orgKeys) => {
    const eleven = ELEVENLABS_VOICES.find((option) => option.id === voice);
    if (eleven) {
      const bytes = await deps.eleven(
        text,
        eleven.voiceId,
        signal,
        orgKeys ? (orgKeys.elevenLabs ?? "") : undefined,
      );
      if (bytes) {
        return bytes;
      }
    }
    const choice = chooseSpeechVoice([voice]);
    if (voice && !eleven && choice.voice !== voice) {
      console.warn(
        `[voice-note] unknown voice ${voice}, using ${choice.voice}`,
      );
    }
    if (orgKeys && !orgKeys.openai) {
      console.error(
        "[voice-note] the org uses its own keys and has no OpenAI one",
      );
      return null;
    }
    return deps.openai(text, {
      voice: choice.voice,
      format: "opus",
      signal,
      key: orgKeys?.openai ?? undefined,
    });
  };
}
