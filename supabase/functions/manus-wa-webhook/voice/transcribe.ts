import { aiCleanTranscript, aiTranscribe } from "../../_shared/ai.ts";
import { VOICE_STATUSES } from "../../_shared/wa-voice-resolve.ts";
import { type MediaAuth, fetchMedia } from "./media.ts";

type VoiceStatus = (typeof VOICE_STATUSES)[keyof typeof VOICE_STATUSES];

/** A media message's transcript, or the status that explains why there is none. */
export type MediaTranscript = {
  status: VoiceStatus;
  source: "none" | "direct_whisper";
  transcript: string | null;
};

/** Downloads and transcribes a voice note that names its URL. */
export async function transcribeMedia(
  url: string | null,
  isAudio: boolean,
  auth?: MediaAuth,
): Promise<MediaTranscript> {
  let status: VoiceStatus = isAudio
    ? url
      ? VOICE_STATUSES.TRANSCRIPTION_FAILED
      : VOICE_STATUSES.NO_AUDIO_URL
    : VOICE_STATUSES.NOT_VOICE_MEDIA;
  let source: "none" | "direct_whisper" = "none";
  let transcript: string | null = null;

  if (url && isAudio) {
    try {
      const blob = await fetchMedia(url, auth);
      if (!blob) {
        status = VOICE_STATUSES.DOWNLOAD_FAILED;
      } else if (blob.size <= 0 || blob.size > 25 * 1024 * 1024) {
        status = VOICE_STATUSES.EMPTY_AUDIO;
      } else {
        const t = await aiTranscribe(blob, {
          language: "he",
          filename: "voice.ogg",
        });
        if (t && t.trim()) {
          transcript = (await aiCleanTranscript(t)).trim();
          status = VOICE_STATUSES.OK;
          source = "direct_whisper";
        } else {
          status = VOICE_STATUSES.TRANSCRIPTION_FAILED;
        }
      }
    } catch {
      status = VOICE_STATUSES.TRANSCRIPTION_FAILED;
    }
  }
  return { status, source, transcript };
}
