// Meeting recording transcription uses Whisper with the Hebrew code-switch prompt.
import {
  logAiUsage,
  resolveOpenAIKey,
  type TranscriptSegment,
} from "../_shared/ai.ts";
import { requestWhisper } from "../_shared/openai/whisper.ts";

const meetingWhisperOpts = { meetingCodeSwitch: true } as const;

export async function meetingWhisperTranscribe(
  audio: Blob,
  filename: string,
): Promise<string> {
  const key = await resolveOpenAIKey();
  if (!key) {
    throw new Error("Whisper unavailable (no OpenAI key)");
  }
  const j = await requestWhisper(
    key,
    audio,
    filename,
    { model: "whisper-1", language: "he" },
    meetingWhisperOpts,
  );
  if (!j?.text?.trim()) {
    throw new Error("Whisper returned empty transcription");
  }
  const estMinutes = audio.size / (12 * 1024 * 60);
  logAiUsage({
    source: "aiTranscribe",
    model: "whisper-1",
    cost_usd: +(estMinutes * 0.006).toFixed(6),
    meta: { bytes: audio.size, estimated: true },
  });
  return j.text.trim();
}

export async function meetingWhisperVerbose(
  audio: Blob,
  filename: string,
): Promise<{
  text: string;
  segments: Array<TranscriptSegment>;
  duration: number;
}> {
  const key = await resolveOpenAIKey();
  if (!key) {
    throw new Error("Whisper unavailable (no OpenAI key)");
  }
  const j = await requestWhisper(
    key,
    audio,
    filename,
    {
      model: "whisper-1",
      language: "he",
      response_format: "verbose_json",
    },
    meetingWhisperOpts,
  );
  if (!j) {
    throw new Error("Whisper failed on segment");
  }
  const segments: Array<TranscriptSegment> = (
    Array.isArray(j.segments) ? j.segments : []
  )
    .filter((s) => (s?.no_speech_prob ?? 0) < 0.6 && (s?.text ?? "").trim())
    .map((s) => ({
      start: Number(s.start) || 0,
      end: Number(s.end) || 0,
      text: String(s.text).trim(),
    }));
  return {
    text: (j.text ?? "").toString().trim(),
    segments,
    duration:
      Number(j.duration) ||
      (segments.length ? segments[segments.length - 1].end : 0),
  };
}
