// Word-level transcript of a reference ad: ElevenLabs Scribe, else Whisper.
import { responseJson } from "./providers/json.ts";

/** Word-level transcript. ElevenLabs Scribe when a key exists, otherwise Whisper. */
export async function transcribe(
  audioBytes: Uint8Array,
  {
    elevenLabsKey,
    openaiKey,
  }: { elevenLabsKey?: string | null; openaiKey?: string | null },
): Promise<Transcript> {
  if (elevenLabsKey) {
    const form = new FormData();
    form.append(
      "file",
      new Blob([audioBytes], { type: "audio/mpeg" }),
      "audio.mp3",
    );
    form.append("model_id", process.env.SCRIBE_MODEL || "scribe_v2");
    form.append("timestamps_granularity", "word");
    const response = await fetch(
      "https://api.elevenlabs.io/v1/speech-to-text",
      {
        method: "POST",
        headers: { "xi-api-key": elevenLabsKey },
        body: form,
      },
    );
    if (response.ok) {
      const data = await responseJson<ScribeResponse>(response);
      return {
        provider: "elevenlabs_scribe",
        language: data.language_code ?? null,
        text: data.text ?? "",
        words: (data.words ?? []).map((word) => ({
          text: word.text,
          start: word.start,
          end: word.end,
          type: word.type,
        })),
      };
    }
    console.warn(
      "[reference] scribe failed, falling back to whisper",
      response.status,
    );
  }
  if (!openaiKey) {
    return { provider: null, language: null, text: "", words: [] };
  }
  const form = new FormData();
  form.append(
    "file",
    new Blob([audioBytes], { type: "audio/mpeg" }),
    "audio.mp3",
  );
  form.append("model", "whisper-1");
  form.append("response_format", "verbose_json");
  form.append("timestamp_granularities[]", "word");
  const response = await fetch(
    "https://api.openai.com/v1/audio/transcriptions",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${openaiKey}` },
      body: form,
    },
  );
  if (!response.ok) {
    throw new Error(
      `whisper ${response.status}: ${(await response.text()).slice(0, 300)}`,
    );
  }
  const data = await responseJson<WhisperResponse>(response);
  return {
    provider: "openai_whisper",
    language: data.language ?? null,
    text: data.text ?? "",
    words: (data.words ?? []).map((word) => ({
      text: word.word,
      start: word.start,
      end: word.end,
      type: "word",
    })),
  };
}

/** A word-level transcript and the engine that made it (null: no key to transcribe with). */
export interface Transcript {
  provider: string | null;
  language: string | null;
  text: string;
  words: Array<{ text: string; start: number; end: number; type?: string }>;
}

/** ElevenLabs Scribe, POST /v1/speech-to-text. */
interface ScribeResponse {
  language_code: string;
  text: string;
  words: Array<{ text: string; start: number; end: number; type: string }>;
}

/** Whisper verbose_json with word timings. */
interface WhisperResponse {
  language: string;
  text: string;
  words: Array<{ word: string; start: number; end: number }>;
}
