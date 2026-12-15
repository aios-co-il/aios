// ElevenLabs sound: per-scene voiceover with word timestamps, and sound effects (the music bed
// is elevenlabsMusic.ts).
import { elevenLabsBase, elevenLabsHeaders } from "./elevenlabsApi.ts";
import type { Keyed } from "./elevenlabsApi.ts";
import { providerJson } from "./json.ts";
import type {
  ElevenLabsSpeechResponse,
  ElevenLabsVoicesResponse,
} from "./responses.ts";
import type { FetchImpl } from "./types.ts";

export const SPEECH_MODEL = () =>
  process.env.ELEVENLABS_TTS_MODEL || "eleven_v4";

export const speechBody = (text: string, model = SPEECH_MODEL()) => ({
  text,
  model_id: model,
});

/** ELEVENLABS_VOICE_ID, else the account's first premade voice, for a run that names none. */
export async function defaultVoiceId(
  apiKey: string | null | undefined,
  fetchImpl: FetchImpl = fetch,
): Promise<string> {
  if (process.env.ELEVENLABS_VOICE_ID) {
    return process.env.ELEVENLABS_VOICE_ID;
  }
  const response = await fetchImpl(`${elevenLabsBase()}/v1/voices`, {
    headers: elevenLabsHeaders(apiKey),
  });
  const data = await providerJson<ElevenLabsVoicesResponse>(response);
  if (!response.ok) {
    throw new Error(`elevenlabs voices ${response.status}`);
  }
  const voice =
    data.voices?.find((item) => item.category === "premade") ??
    data.voices?.[0];
  if (!voice?.voice_id) {
    throw new Error("ElevenLabs returned no voice");
  }
  return voice.voice_id;
}

export async function synthesizeSpeech({
  apiKey,
  voiceId,
  text,
  fetchImpl = fetch,
}: Keyed & { voiceId?: string | null; text: string }) {
  const id = voiceId || (await defaultVoiceId(apiKey, fetchImpl));
  const response = await fetchImpl(
    `${elevenLabsBase()}/v1/text-to-speech/${encodeURIComponent(id)}/with-timestamps`,
    {
      method: "POST",
      headers: { ...elevenLabsHeaders(apiKey), Accept: "application/json" },
      body: JSON.stringify(speechBody(text)),
    },
  );
  const data = await providerJson<ElevenLabsSpeechResponse>(response);
  if (!response.ok || !data.audio_base64) {
    throw new Error(
      `elevenlabs speech ${response.status}: ${JSON.stringify(data).slice(0, 300)}`,
    );
  }
  return {
    voiceId: id,
    bytes: Buffer.from(data.audio_base64, "base64"),
    alignment: data.alignment ?? null,
    characterCost: characterCost(response),
  };
}

/** The characters ElevenLabs billed the request for (its character-cost header), or null. */
function characterCost(response: Response): number | null {
  const header = response.headers?.get?.("character-cost");
  const cost = header == null || header.trim() === "" ? NaN : Number(header);
  return Number.isFinite(cost) && cost >= 0 ? cost : null;
}

export const SOUND_EFFECT_MODEL = () =>
  process.env.ELEVENLABS_SFX_MODEL || "eleven_text_to_sound_v2";

/** POST /v1/sound-generation body (ElevenLabs text to sound effects). */
export const soundEffectBody = ({
  text,
  durationS,
  promptInfluence = 0.5,
  model = SOUND_EFFECT_MODEL(),
}: SoundEffectRequest) => ({
  text,
  duration_seconds: Math.min(30, Math.max(0.5, Number(durationS) || 1)),
  prompt_influence: promptInfluence,
  model_id: model,
});

/** One sound effect as MP3 bytes. Billed per second of the requested duration. */
export async function generateSoundEffect({
  apiKey,
  text,
  durationS,
  promptInfluence,
  fetchImpl = fetch,
}: Keyed & SoundEffectRequest): Promise<Uint8Array> {
  const response = await fetchImpl(
    `${elevenLabsBase()}/v1/sound-generation?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { ...elevenLabsHeaders(apiKey), Accept: "audio/mpeg" },
      body: JSON.stringify(
        soundEffectBody({ text, durationS, promptInfluence }),
      ),
    },
  );
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(
      `elevenlabs sound effect ${response.status}: ${detail.slice(0, 300)}`,
    );
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length === 0) {
    throw new Error("elevenlabs sound effect: empty");
  }
  return bytes;
}

type SoundEffectRequest = {
  text: string;
  durationS: unknown;
  promptInfluence?: number;
  model?: string;
};
