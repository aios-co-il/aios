import {
  VOICE_STATUSES,
  buildVoiceMeta,
} from "../../_shared/wa-voice-resolve.ts";
import type { ManusMessageContainer, ManusPayload } from "../payload/types.ts";
import { resolveBodyText } from "./body-text.ts";
import { logMediaDebug } from "./media-debug.ts";
import { type MediaAuth, looksAudio, pickAudioUrl } from "./media.ts";
import { pairedVoiceResult } from "./paired-transcript.ts";
import { pairedVoicePayloads } from "./paired-payloads.ts";
import { transcribeMedia } from "./transcribe.ts";
import type { VoiceResolveResult } from "./types.ts";

export type { VoiceResolveResult } from "./types.ts";

/** The text to store and hand on: the body, or a voice note's transcript or status. */
export async function resolveMessageText(
  payload: ManusPayload,
  msgContainer: ManusMessageContainer,
  auth?: MediaAuth,
): Promise<VoiceResolveResult> {
  const messageId =
    String(payload?.messageId || payload?.id || "").trim() || null;
  const body = payload?.body != null ? String(payload.body).trim() : "";
  const urlEarly = pickAudioUrl(payload, msgContainer);
  const audioEarly = looksAudio(payload, msgContainer, urlEarly);

  const fromBody = resolveBodyText(
    payload,
    body,
    messageId,
    urlEarly,
    audioEarly,
  );
  if (fromBody) {
    return fromBody;
  }

  const url = urlEarly;
  const isAudio = audioEarly;
  const { status, source, transcript } = await transcribeMedia(
    url,
    isAudio,
    auth,
  );

  if (status !== VOICE_STATUSES.OK) {
    const paired = await pairedVoiceResult(payload, messageId, url, auth);
    if (paired) {
      return paired;
    }
  }

  const isVoice = isAudio || pairedVoicePayloads.has(payload);
  if (status !== VOICE_STATUSES.OK) {
    logMediaDebug(auth, payload, msgContainer, url, isAudio, status);
  }
  const meta = buildVoiceMeta({
    status,
    transcript,
    source,
    messageId,
    audioUrl: url,
    isVoice,
  });
  const messageText = String(meta.message_text || "");
  console.log("[manus-wa] voice resolve", {
    messageId,
    status,
    isVoice,
    source,
    hasTranscript: !!transcript,
  });
  return { messageText, isVoice, voiceMeta: meta };
}
