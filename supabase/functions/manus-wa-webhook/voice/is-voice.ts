import type { ManusMessageContainer, ManusPayload } from "../payload/types.ts";
import { looksAudio, pickAudioUrl } from "./media.ts";
import { pairedVoicePayloads } from "./paired-payloads.ts";
import type { VoiceResolveResult } from "./types.ts";

// Was the inbound message a voice note? (drives Carmen's voice-out mirroring)
/** Whether the message was a voice note. */
export function messageIsVoice(
  payload: ManusPayload,
  msgContainer: ManusMessageContainer,
  resolved?: VoiceResolveResult,
): boolean {
  if (resolved?.isVoice) {
    return true;
  }
  if (
    payload &&
    typeof payload === "object" &&
    pairedVoicePayloads.has(payload)
  ) {
    return true;
  }
  if (!payload?.hasMedia) {
    return false;
  }
  const url = pickAudioUrl(payload, msgContainer);
  return looksAudio(payload, msgContainer, url);
}
