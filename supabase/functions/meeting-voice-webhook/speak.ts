// The reply as MP3 in the org character's voice, and its base64 for Recall.
import { ELEVENLABS_VOICES } from "../_shared/carmen/voices/elevenlabs-voices.ts";
import { chooseSpeechVoice } from "../_shared/carmen/voices/voice-choice.ts";
import { aiSpeak } from "../_shared/openai/speech.ts";
import { elevenLabsBody } from "../_shared/carmen/voices/voice-note-speaker.ts";
import type { OrgSpeechKeys } from "../_shared/voice/speech-keys.ts";

/** MP3 bytes of the reply in the org character's voice, on the keys the org runs on, or null. */
export async function speakMp3(
  text: string,
  voice: string | null,
  orgKeys: OrgSpeechKeys | null,
): Promise<Uint8Array | null> {
  const eleven = ELEVENLABS_VOICES.find((v) => v.id === voice);
  const key = orgKeys ? orgKeys.elevenLabs : Deno.env.get("ELEVENLABS_API_KEY");
  if (eleven && key) {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${eleven.voiceId}?output_format=mp3_44100_64`,
      {
        method: "POST",
        headers: { "xi-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify(elevenLabsBody(text)),
      },
    ).catch(() => null);
    if (res?.ok) {
      return new Uint8Array(await res.arrayBuffer());
    }
  }
  if (orgKeys && !orgKeys.openai) {
    console.error(
      "[meeting-voice] the org uses its own keys and has no OpenAI one",
    );
    return null;
  }
  return await aiSpeak(text, {
    key: orgKeys?.openai ?? undefined,
    voice: chooseSpeechVoice([voice]).voice,
    format: "mp3",
  });
}

export function toBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}
