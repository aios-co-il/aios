// A voice note's chat text is its transcript. Transcription goes through the
// shared Whisper helper, which reads the OpenAI key from the env secret or the
// tenant's llm integration (the old inline call read only OPENAI_API_KEY,
// unset on this project, so every note became '[הודעת קול]').
import { recentWhatsAppMessages } from "../../_shared/voice/live-correction/recent-messages.ts";
import { transcribeDictation } from "../../_shared/voice/transcribe-dictation.ts";
import {
  VOICE_STATUSES,
  buildVoiceMeta,
  formatVoiceMessageText,
} from "../../_shared/wa-voice-resolve.ts";
import type { GreenMessageData } from "../green-api/payload.ts";
import type { WebhookCall } from "../request/webhook-call.ts";

/** How long the audio download may take, body included. */
const AUDIO_DOWNLOAD_TIMEOUT_MS = 30_000;

type VoiceStatus = (typeof VOICE_STATUSES)[keyof typeof VOICE_STATUSES];

/**
 * The voice note's chat text. Also stashes the result on
 * webhookData._voiceResolve, which the stored row carries as _voice.
 */
export async function transcribeVoiceNote(
  call: WebhookCall,
  messageData: GreenMessageData,
): Promise<string> {
  const { webhookData } = call;
  const downloadUrl = messageData.fileMessageData?.downloadUrl || null;
  const { transcription, original, voiceStatus, reason } = await transcribe(
    call,
    downloadUrl,
  );

  // Stash for chat_messages.raw_provider_data._voice (attached at insert).
  webhookData._voiceResolve = buildVoiceMeta({
    status: voiceStatus,
    transcript: transcription || null,
    original,
    source: voiceStatus === VOICE_STATUSES.OK ? "direct_whisper" : "none",
    messageId: webhookData?.idMessage || null,
    audioUrl: downloadUrl,
    isVoice: true,
  });
  console.log("[green-api] voice resolve", {
    status: voiceStatus,
    hasTranscript: !!transcription,
    messageId: webhookData?.idMessage || null,
    ...(reason ? { reason } : {}),
  });

  return formatVoiceMessageText({
    transcript: transcription || null,
    status: voiceStatus,
    isVoice: true,
  });
}

/**
 * Downloads and transcribes the note. Both inbound notes and the operator's own
 * notes sent from the connected account are transcribed: that is how David
 * talks to Carmen, so skipping manual-outgoing left his requests untranscribed.
 */
async function transcribe(
  call: WebhookCall,
  downloadUrl: string | null,
): Promise<{
  transcription: string;
  /** What the engine heard, before the correction. */
  original?: string;
  voiceStatus: VoiceStatus;
  reason?: string;
}> {
  const {
    supabaseClient,
    tenantId,
    isIncoming,
    isManualOutgoing,
    webhookData,
  } = call;
  const messageId = webhookData?.idMessage || null;

  if (!downloadUrl) {
    return {
      transcription: "",
      voiceStatus: VOICE_STATUSES.NO_AUDIO_URL,
      reason: "missing_download_url",
    };
  }
  if (!(isIncoming || isManualOutgoing)) {
    return {
      transcription: "",
      voiceStatus: VOICE_STATUSES.TRANSCRIPTION_FAILED,
      reason: "not_user_message",
    };
  }

  try {
    const audioResponse = await fetch(downloadUrl, {
      signal: AbortSignal.timeout(AUDIO_DOWNLOAD_TIMEOUT_MS),
    });
    if (!audioResponse.ok) {
      console.error("[green-api] voice download failed", {
        status: audioResponse.status,
        messageId,
      });
      return {
        transcription: "",
        voiceStatus: VOICE_STATUSES.DOWNLOAD_FAILED,
        reason: `download_http_${audioResponse.status}`,
      };
    }
    const audioBlob = await audioResponse.blob();
    if (audioBlob.size <= 0 || audioBlob.size > 25 * 1024 * 1024) {
      console.error("[green-api] voice invalid audio size", {
        bytes: audioBlob.size,
        messageId,
      });
      return {
        transcription: "",
        voiceStatus: VOICE_STATUSES.EMPTY_AUDIO,
        reason: `invalid_size_${audioBlob.size}`,
      };
    }
    const chatId = webhookData.senderData?.chatId;
    const dictation = await transcribeDictation(audioBlob, {
      filename: "audio.ogg",
      supabase: supabaseClient,
      tenantId,
      recentMessages: async (db, org) =>
        chatId ? await recentWhatsAppMessages(db, org, chatId) : [],
    });
    if (!dictation) {
      console.error("[green-api] voice transcription failed", {
        bytes: audioBlob.size,
        messageId,
      });
      return {
        transcription: "",
        voiceStatus: VOICE_STATUSES.TRANSCRIPTION_FAILED,
        reason: "empty_or_failed_whisper",
      };
    }
    return {
      transcription: dictation.text,
      original: dictation.original,
      voiceStatus: VOICE_STATUSES.OK,
    };
  } catch (transcribeError) {
    console.error("❌ Error transcribing voice message:", transcribeError);
    return {
      transcription: "",
      voiceStatus: VOICE_STATUSES.TRANSCRIPTION_FAILED,
      reason:
        transcribeError instanceof Error
          ? transcribeError.message
          : String(transcribeError),
    };
  }
}
