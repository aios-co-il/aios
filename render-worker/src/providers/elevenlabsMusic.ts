// ElevenLabs music: one music bed for a film.
import { elevenLabsBase, elevenLabsHeaders } from "./elevenlabsApi.ts";
import type { Keyed } from "./elevenlabsApi.ts";

export function MUSIC_MODEL() {
  return process.env.ELEVENLABS_MUSIC_MODEL || "music_v2_5";
}

export function musicBody({
  prompt,
  musicLengthMs,
  model = MUSIC_MODEL(),
}: MusicRequest) {
  return {
    prompt,
    music_length_ms: musicLengthMs,
    model_id: model,
  };
}

export async function composeMusic({
  apiKey,
  prompt,
  musicLengthMs,
  fetchImpl = fetch,
}: Keyed & MusicRequest): Promise<Uint8Array> {
  const response = await fetchImpl(`${elevenLabsBase()}/v1/music`, {
    method: "POST",
    headers: elevenLabsHeaders(apiKey),
    body: JSON.stringify(musicBody({ prompt, musicLengthMs })),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(
      `elevenlabs music ${response.status}: ${detail.slice(0, 300)}`,
    );
  }
  return new Uint8Array(await response.arrayBuffer());
}

type MusicRequest = { prompt: string; musicLengthMs: number; model?: string };
