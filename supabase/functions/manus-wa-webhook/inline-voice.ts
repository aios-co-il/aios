/**
 * Voice notes from our WhatsApp gateway carry their audio inline
 * (`media: { mimetype, ptt, seconds, base64 }`), because the gateway hosts no media.
 * The audio is transcribed from those bytes, kept in the private wa-media bucket once
 * the message row exists, and never stored in raw_provider_data.
 */
import { keepMessageMedia } from "../_shared/wa-media/keep.ts";
import {
  MAX_WA_MEDIA_BYTES,
  servedType,
} from "../_shared/wa-media/media-type.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { Json, TablesInsert } from "../_shared/database.types.ts";

/** The decoded audio of a voice note. */
export type InlineAudio = { bytes: Uint8Array<ArrayBuffer>; mime: string };

function mediaOf(payload: unknown): Record<string, unknown> | null {
  const media = (payload as { media?: unknown } | null)?.media;
  return media && typeof media === "object" && !Array.isArray(media)
    ? (media as Record<string, unknown>)
    : null;
}

/** The payload's inline audio, or null when it has none or it cannot be decoded. */
export function inlineAudio(payload: unknown): InlineAudio | null {
  const media = mediaOf(payload);
  const base64 = media?.base64;
  if (typeof base64 !== "string" || !base64) {
    return null;
  }
  const mime = String(media?.mimetype || "audio/ogg")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (!mime.startsWith("audio/")) {
    return null;
  }
  try {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    if (!bytes.length || bytes.length > MAX_WA_MEDIA_BYTES) {
      return null;
    }
    return { bytes, mime };
  } catch {
    return null;
  }
}

/** The payload as it is stored: the inline audio's bytes left out. */
export function withoutInlineAudio<T>(payload: T): T {
  const media = mediaOf(payload);
  if (!media || !("base64" in media)) {
    return payload;
  }
  const rest: Record<string, unknown> = { ...media, inline: true };
  delete rest.base64;
  return { ...(payload as object), media: rest } as T;
}

/** The payload's inline audio as a file to transcribe, or null. */
export function voiceBlob(payload: unknown): Blob | null {
  const audio = inlineAudio(payload);
  return audio ? new Blob([audio.bytes], { type: audio.mime }) : null;
}

/** The start of the payload for the media debug log, without the audio's bytes. */
export function storedPreview(payload: unknown): string {
  return JSON.stringify(withoutInlineAudio(payload) ?? {}).slice(0, 1500);
}

/**
 * Saves the message to chat_messages: raw_provider_data is the payload without its inline
 * audio, plus the row's own raw_provider_data. Then keeps the voice note for the saved row.
 */
export async function saveChatMessage(
  sb: DbClient,
  payload: unknown,
  row: Omit<TablesInsert<"chat_messages">, "raw_provider_data"> & {
    tenant_id: string;
    raw_provider_data: Record<string, Json>;
  },
): Promise<{ error: { message: string } | null }> {
  const raw = {
    ...(withoutInlineAudio(payload) || {}),
    ...row.raw_provider_data,
  };
  const { data, error } = await sb
    .from("chat_messages")
    .insert({ ...row, raw_provider_data: raw })
    .select("id")
    .maybeSingle();
  if (!error) {
    await keepInlineVoice(sb, row.tenant_id, data?.id, inlineAudio(payload));
  }
  return { error };
}

/** Keeps the voice note in wa-media for the stored message. Never throws. */
export async function keepInlineVoice(
  sb: DbClient,
  tenantId: string,
  messageId: string | null | undefined,
  audio: InlineAudio | null,
): Promise<void> {
  if (!audio || !messageId) {
    return;
  }
  try {
    const kept = await keepMessageMedia(
      sb,
      tenantId,
      messageId,
      audio.bytes,
      servedType(audio.mime),
    );
    if (!kept.ok) {
      console.warn("[manus-wa] voice note not kept", {
        messageId,
        refusal: kept.refusal,
      });
    }
  } catch (err) {
    console.warn("[manus-wa] voice note not kept", {
      messageId,
      err: String(err),
    });
  }
}
