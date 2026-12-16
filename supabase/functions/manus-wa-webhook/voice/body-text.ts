import {
  VOICE_STATUSES,
  buildVoiceMeta,
  formatVoiceMessageText,
  hasVoiceTranscriptMarker,
  stripVoiceMarker,
} from "../../_shared/wa-voice-resolve.ts";
import type { ManusPayload } from "../payload/types.ts";
import { pairedVoicePayloads } from "./paired-payloads.ts";
import type { VoiceResolveResult } from "./types.ts";

/** The message read from its body, or from its lack of media; null for media to read. */
export function resolveBodyText(
  payload: ManusPayload,
  body: string,
  messageId: string | null,
  urlEarly: string | null,
  audioEarly: boolean,
): VoiceResolveResult | null {
  // Prefer body for plain text and non-voice media captions (images/docs).
  // For voice, ensure the 🎤 marker is present so Carmen knows it's a transcript.
  if (body && (!payload?.hasMedia || !audioEarly)) {
    const isVoice = hasVoiceTranscriptMarker(body);
    const messageText = isVoice
      ? formatVoiceMessageText({
          transcript: body,
          status: VOICE_STATUSES.OK,
          isVoice: true,
        })
      : body;
    const meta = buildVoiceMeta({
      status: isVoice ? VOICE_STATUSES.OK : VOICE_STATUSES.TEXT,
      transcript: isVoice ? stripVoiceMarker(messageText) : null,
      source: "body",
      messageId,
      isVoice,
    });
    return { messageText, isVoice, voiceMeta: meta };
  }
  if (body && audioEarly) {
    const formatted = formatVoiceMessageText({
      transcript: body,
      status: VOICE_STATUSES.OK,
      isVoice: true,
    });
    if (payload && typeof payload === "object") {
      pairedVoicePayloads.add(payload);
    }
    const meta = buildVoiceMeta({
      status: VOICE_STATUSES.OK,
      transcript: stripVoiceMarker(formatted),
      source: "body",
      messageId,
      audioUrl: urlEarly,
      isVoice: true,
    });
    return { messageText: formatted, isVoice: true, voiceMeta: meta };
  }

  if (!payload?.hasMedia) {
    const meta = buildVoiceMeta({
      status: VOICE_STATUSES.EMPTY,
      source: "none",
      messageId,
      isVoice: false,
    });
    return { messageText: "", isVoice: false, voiceMeta: meta };
  }
  return null;
}
