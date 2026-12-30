/**
 * Optional premium voice via ElevenLabs (on the keys the org runs on).
 * Enabled per-request with provider:'elevenlabs'; falls back to OpenAI on failure.
 */
export async function elevenSpeak(
  text: string,
  key: string | null | undefined,
): Promise<Uint8Array | null> {
  if (!key) {
    return null;
  }
  const voiceId = Deno.env.get("ELEVENLABS_VOICE_ID") || "21m00Tcm4TlvDq8ikWAM";
  try {
    const r = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: { "xi-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({
          text: text.slice(0, 4000),
          model_id: "eleven_multilingual_v2",
        }),
      },
    );
    if (!r.ok) {
      console.error(
        "[carmen-speak] elevenlabs error",
        r.status,
        (await r.text()).slice(0, 200),
      );
      return null;
    }
    return new Uint8Array(await r.arrayBuffer());
  } catch {
    return null;
  }
}
