import type { DbClient } from "../../_shared/supabase-clients.ts";
import {
  looksLikeAudioPayload,
  pickAudioUrlFromContainers,
} from "../../_shared/wa-voice-resolve.ts";
import { pickObj } from "../payload/pick-obj.ts";
import type { ManusMessageContainer, ManusPayload } from "../payload/types.ts";

// ── Incoming voice notes → transcript (OpenAI Whisper) ────────────────
// Returns structured result: clear 🎤 transcript when available, otherwise an
// explicit status (no_audio_url / transcription_failed / …) — never silent.
/** What reading a line's media needs: its key, its gateway and the tenant's database. */
export type MediaAuth = {
  apiKey?: string;
  gateway?: string;
  supabase?: DbClient;
  tenantId?: string;
};

/** The voice note's audio URL, wherever the gateway put it. */
export function pickAudioUrl(
  payload: ManusPayload,
  msgContainer: ManusMessageContainer,
): string | null {
  return pickAudioUrlFromContainers([
    payload,
    payload?.media,
    payload?.file,
    payload?.attachment,
    payload?.audio,
    msgContainer,
    msgContainer?.audioMessage,
    msgContainer?.message,
  ]);
}

/** Whether the payload or its message is an audio note. */
export function looksAudio(
  payload: ManusPayload,
  msgContainer: ManusMessageContainer,
  url: string | null,
): boolean {
  return looksLikeAudioPayload({
    hasAudioMessage: !!msgContainer?.audioMessage,
    type:
      payload?.type ??
      payload?.messageType ??
      payload?.mediaType ??
      msgContainer?.type,
    mime:
      payload?.mimeType ||
      payload?.mime_type ||
      pickObj(payload?.media)?.mimetype ||
      pickObj(msgContainer?.audioMessage)?.mimetype,
    url,
  });
}

// Fetch the media bytes. Manus media URLs sometimes require the instance API key
// (X-Api-Key), so retry with it if an anonymous fetch is rejected.
/** The media's bytes, or null when neither fetch succeeds. */
export async function fetchMedia(
  url: string,
  auth?: MediaAuth,
): Promise<Blob | null> {
  try {
    const r = await fetch(url);
    if (r.ok) {
      return await r.blob();
    }
  } catch {
    /* try authed */
  }
  if (auth?.apiKey) {
    try {
      const r = await fetch(url, { headers: { "X-Api-Key": auth.apiKey } });
      if (r.ok) {
        return await r.blob();
      }
    } catch {
      /* give up */
    }
  }
  return null;
}
