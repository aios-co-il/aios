import type { ManusMessageContainer, ManusPayload } from "../payload/types.ts";
import type { MediaAuth } from "./media.ts";

// Diagnostic: when a media message can't be transcribed, persist the payload
// shape so the exact Manus voice-note format can be pinned down. Best-effort.
/** Stores the shape of a media message it could not read, without waiting. */
export function logMediaDebug(
  auth: MediaAuth | undefined,
  payload: ManusPayload,
  msgContainer: ManusMessageContainer,
  url: string | null,
  isAudio: boolean,
  status: string,
) {
  if (!auth?.supabase) {
    return;
  }
  try {
    auth.supabase
      .from("error_logs")
      .insert({
        tenant_id: auth.tenantId ?? null,
        source: "manus-wa-media-debug",
        error_message: `voice/media resolve status=${status}`,
        context: {
          status,
          top_keys: Object.keys(payload || {}),
          hasMedia: payload?.hasMedia ?? null,
          type:
            payload?.type ?? payload?.messageType ?? payload?.mediaType ?? null,
          mimeType: payload?.mimeType ?? payload?.mime_type ?? null,
          message_id: payload?.messageId ?? payload?.id ?? null,
          picked_url: url,
          looks_audio: isAudio,
          msg_keys: msgContainer ? Object.keys(msgContainer) : null,
          audioMessage_keys: msgContainer?.audioMessage
            ? Object.keys(Object(msgContainer.audioMessage))
            : null,
          preview: JSON.stringify(payload ?? {}).slice(0, 1500),
        },
      })
      .then(
        () => {},
        () => {},
      );
  } catch {
    /* never let diagnostics break the webhook */
  }
}
