// A voice note's chat text is its transcript. Transcription goes through the
// shared Whisper helper, which reads the OpenAI key from the env secret or the
// tenant's llm integration (the old inline call read only OPENAI_API_KEY,
// unset on this project, so every note became '[הודעת קול]').
import { aiTranscribe, aiCleanTranscript } from "../../_shared/ai.ts";
import { fetchKnownEntityNames } from "../../_shared/carmen.ts";
import {
  VOICE_STATUSES,
  buildVoiceMeta,
  formatVoiceMessageText,
} from "../../_shared/wa-voice-resolve.ts";
import type { GreenMessageData } from "../green-api/payload.ts";
import type { WebhookCall } from "../request/webhook-call.ts";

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
  const { transcription, voiceStatus } = await transcribe(call, downloadUrl);

  // Stash for chat_messages.raw_provider_data._voice (attached at insert).
  webhookData._voiceResolve = buildVoiceMeta({
    status: voiceStatus,
    transcript: transcription || null,
    source: voiceStatus === VOICE_STATUSES.OK ? "direct_whisper" : "none",
    messageId: webhookData?.idMessage || null,
    audioUrl: downloadUrl,
    isVoice: true,
  });
  console.log("[green-api] voice resolve", {
    status: voiceStatus,
    hasTranscript: !!transcription,
    messageId: webhookData?.idMessage || null,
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
): Promise<{ transcription: string; voiceStatus: VoiceStatus }> {
  const { supabaseClient, tenantId, isIncoming, isManualOutgoing } = call;

  if (!downloadUrl) {
    return { transcription: "", voiceStatus: VOICE_STATUSES.NO_AUDIO_URL };
  }
  if (!(isIncoming || isManualOutgoing)) {
    return {
      transcription: "",
      voiceStatus: VOICE_STATUSES.TRANSCRIPTION_FAILED,
    };
  }

  try {
    const audioResponse = await fetch(downloadUrl);
    if (!audioResponse.ok) {
      return { transcription: "", voiceStatus: VOICE_STATUSES.DOWNLOAD_FAILED };
    }
    const audioBlob = await audioResponse.blob();
    if (audioBlob.size <= 0 || audioBlob.size > 25 * 1024 * 1024) {
      return { transcription: "", voiceStatus: VOICE_STATUSES.EMPTY_AUDIO };
    }
    const t = await aiTranscribe(audioBlob, {
      language: "he",
      filename: "audio.ogg",
    });
    if (!(t && t.trim())) {
      return {
        transcription: "",
        voiceStatus: VOICE_STATUSES.TRANSCRIPTION_FAILED,
      };
    }
    // Name-aware rewrite: fix garbled client/team names against the real list.
    const knownNames = await fetchKnownEntityNames(supabaseClient, tenantId);
    return {
      transcription: (await aiCleanTranscript(t, { knownNames })).trim(),
      voiceStatus: VOICE_STATUSES.OK,
    };
  } catch (transcribeError) {
    console.error("❌ Error transcribing voice message:", transcribeError);
    return {
      transcription: "",
      voiceStatus: VOICE_STATUSES.TRANSCRIPTION_FAILED,
    };
  }
}
