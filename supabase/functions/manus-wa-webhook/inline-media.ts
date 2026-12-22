/**
 * Media messages from our WhatsApp gateway carry their file inline
 * (`media: { kind, mimetype, fileName?, ptt?, seconds?, base64 }`), because the gateway hosts
 * no media. A voice note is transcribed from those bytes; every file is kept in the private
 * wa-media bucket once the message row exists, and never stored in raw_provider_data.
 */
import { keepMessageMedia } from "../_shared/wa-media/keep.ts";
import {
  MAX_WA_MEDIA_BYTES,
  servedType,
} from "../_shared/wa-media/media-type.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { Json, TablesInsert } from "../_shared/database.types.ts";

/** The decoded file of a media message. */
export type InlineMedia = { bytes: Uint8Array<ArrayBuffer>; mime: string };

function mediaOf(payload: unknown): Record<string, unknown> | null {
  const media = (payload as { media?: unknown } | null)?.media;
  return media && typeof media === "object" && !Array.isArray(media)
    ? (media as Record<string, unknown>)
    : null;
}

/** The payload's inline file, or null when it has none or it cannot be decoded. */
export function inlineMedia(payload: unknown): InlineMedia | null {
  const media = mediaOf(payload);
  const base64 = media?.base64;
  if (typeof base64 !== "string" || !base64) {
    return null;
  }
  const mime = String(media?.mimetype || "application/octet-stream")
    .split(";")[0]
    .trim()
    .toLowerCase();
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

/** The payload's inline audio, or null when its file is not audio. */
export function inlineAudio(payload: unknown): InlineMedia | null {
  const media = inlineMedia(payload);
  return media?.mime.startsWith("audio/") ? media : null;
}

/** The payload as it is stored: the inline file's bytes left out. */
export function withoutInlineMedia<T>(payload: T): T {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return payload;
  }
  const copy: Record<string, unknown> = {
    ...(payload as Record<string, unknown>),
  };
  // The gateway may also wrap the message in `data`, with its own copy of the file.
  if (copy.data && typeof copy.data === "object" && !Array.isArray(copy.data)) {
    copy.data = withoutInlineMedia(copy.data);
  }
  const media = mediaOf(payload);
  if (media && "base64" in media) {
    const rest: Record<string, unknown> = { ...media, inline: true };
    delete rest.base64;
    copy.media = rest;
  }
  return copy as T;
}

/** The payload's inline audio as a file to transcribe, or null. */
export function voiceBlob(payload: unknown): Blob | null {
  const audio = inlineAudio(payload);
  return audio ? new Blob([audio.bytes], { type: audio.mime }) : null;
}

/** The start of the payload for the media debug log, without the file's bytes. */
export function storedPreview(payload: unknown): string {
  return JSON.stringify(withoutInlineMedia(payload) ?? {}).slice(0, 1500);
}

const MEDIA_LABELS: Record<string, string> = {
  image: "📷 [תמונה]",
  video: "🎬 [סרטון]",
  sticker: "[מדבקה]",
};

/**
 * The text stored for the message: labelled with the kind of file our gateway sent with it,
 * so a picture without a caption no longer reads as an empty "[מדיה]". Only the stored row
 * carries the label: routing, Carmen's address check and echo matching keep the caption.
 * Voice notes and payloads that name no media type keep their text as it is.
 */
export function mediaMessageText(
  payload: unknown,
  text: string | null | undefined,
): string {
  const kind =
    typeof (payload as { mediaType?: unknown } | null)?.mediaType === "string"
      ? String((payload as { mediaType: string }).mediaType)
      : "";
  const body = (text ?? "").trim();
  if (!kind || kind === "audio") {
    return body;
  }
  const media = mediaOf(payload);
  const fileName = typeof media?.fileName === "string" ? media.fileName : "";
  const label =
    kind === "document"
      ? `📎 [קובץ${fileName ? `: ${fileName}` : ""}]`
      : (MEDIA_LABELS[kind] ?? "[מדיה]");
  const note = media?.error === "too_large" ? " · גדול מדי, לא נשמר" : "";
  const caption =
    body && body !== fileName && body !== "[מדיה]" ? ` ${body}` : "";
  return `${label}${note}${caption}`;
}

/**
 * Saves the message to chat_messages: raw_provider_data is the payload without its inline
 * file, plus the row's own raw_provider_data. Then keeps the file for the saved row.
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
    ...(withoutInlineMedia(payload) || {}),
    ...row.raw_provider_data,
  };
  const { data, error } = await sb
    .from("chat_messages")
    .insert({
      ...row,
      message_text: mediaMessageText(payload, row.message_text),
      raw_provider_data: raw,
    })
    .select("id")
    .maybeSingle();
  if (!error) {
    await keepInlineMedia(sb, row.tenant_id, data?.id, inlineMedia(payload));
  }
  return { error };
}

/** Keeps the file in wa-media for the stored message. Never throws. */
export async function keepInlineMedia(
  sb: DbClient,
  tenantId: string,
  messageId: string | null | undefined,
  media: InlineMedia | null,
): Promise<void> {
  if (!media || !messageId) {
    return;
  }
  try {
    const kept = await keepMessageMedia(
      sb,
      tenantId,
      messageId,
      media.bytes,
      servedType(media.mime),
    );
    if (!kept.ok) {
      console.warn("[manus-wa] media not kept", {
        messageId,
        refusal: kept.refusal,
      });
    }
  } catch (err) {
    console.warn("[manus-wa] media not kept", {
      messageId,
      err: String(err),
    });
  }
}
