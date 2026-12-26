import type { DbClient } from "../_shared/supabase-clients.ts";
import { recentWhatsAppMessages } from "../_shared/voice/live-correction/recent-messages.ts";
import { transcribeDictation } from "../_shared/voice/transcribe-dictation.ts";
import { VOICE_STATUSES } from "../_shared/wa-voice-resolve.ts";
import { fetchInboundMedia, type InboundMediaAuth } from "./fetch-media.ts";

/** The line a message came on, and whose names and messages may help its voice note. */
export type MediaAuth = InboundMediaAuth & {
  supabase?: DbClient;
  /** Left out when the group's org could not be read: nobody's keys may hear the note then. */
  tenantId?: string;
  chatId?: string;
};

export type HeardVoiceNote = {
  status: (typeof VOICE_STATUSES)[keyof typeof VOICE_STATUSES];
  source: "none" | "direct_whisper" | "inline_audio";
  transcript: string | null;
  /** What the engine heard, before the correction. */
  original: string | null;
};

const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

export const NOT_VOICE = unheard(VOICE_STATUSES.NOT_VOICE_MEDIA);

/** The transcript of a voice note sent inline or at a URL this line may fetch, or why there is none. */
export async function hearVoiceNote(
  inline: Blob | null,
  url: string | null,
  auth?: MediaAuth,
): Promise<HeardVoiceNote> {
  if (!inline && !url) {
    return unheard(VOICE_STATUSES.NO_AUDIO_URL);
  }
  if (auth && !auth.tenantId) {
    return unheard(VOICE_STATUSES.TRANSCRIPTION_FAILED);
  }
  if (!inline && !auth?.gateway) {
    return unheard(VOICE_STATUSES.TRANSCRIPTION_FAILED);
  }

  try {
    const audio = inline ?? (url ? await fetchInboundMedia(url, auth) : null);
    if (!audio) {
      return unheard(VOICE_STATUSES.DOWNLOAD_FAILED);
    }
    if (audio.size <= 0 || audio.size > MAX_AUDIO_BYTES) {
      return unheard(VOICE_STATUSES.EMPTY_AUDIO);
    }

    const chatId = auth?.chatId;
    const dictation = await transcribeDictation(audio, {
      filename: "voice.ogg",
      supabase: auth?.supabase,
      tenantId: auth?.tenantId,
      recentMessages: async (db, tenantId) =>
        chatId ? await recentWhatsAppMessages(db, tenantId, chatId) : [],
    });
    if (!dictation?.text) {
      return unheard(VOICE_STATUSES.TRANSCRIPTION_FAILED);
    }
    return {
      status: VOICE_STATUSES.OK,
      source: inline ? "inline_audio" : "direct_whisper",
      transcript: dictation.text,
      original: dictation.original,
    };
  } catch (e) {
    console.error("[manus-wa] voice transcription failed", e);
    return unheard(VOICE_STATUSES.TRANSCRIPTION_FAILED);
  }
}

function unheard(status: HeardVoiceNote["status"]): HeardVoiceNote {
  return { status, source: "none", transcript: null, original: null };
}
