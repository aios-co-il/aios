/**
 * The picture of a Manus WhatsApp message (AIO-683), not downloaded yet: Carmen's turn reads
 * it only once the message is going to her brain, only from the Manus gateway, with the
 * receiving line's own API key. Our gateway sends the bytes inline, so those are read as they
 * are. Voice notes keep their own path (`fetchMedia`).
 */
import {
  type Fetcher,
  fetchInboundPicture,
  type PictureFetchResult,
} from "../_shared/carmen/whatsapp-picture/fetch.ts";
import type { InboundPicture } from "../_shared/carmen/whatsapp-picture/turn.ts";
import { pickAudioUrlFromContainers } from "../_shared/wa-voice-resolve.ts";
import { MAX_PICTURE_BYTES } from "../run-ai-agent/attachments/contract.ts";
import { sniffImageMime } from "../_shared/image-data-url.ts";
import { inlineMedia } from "./inline-media.ts";

/** The parts of a Manus payload this module reads; the gateway's shape varies. */
type ManusPictureFields = {
  hasMedia?: unknown;
  type?: unknown;
  messageType?: unknown;
  mediaType?: unknown;
  mimeType?: unknown;
  mime_type?: unknown;
  media?: unknown;
  file?: unknown;
  attachment?: unknown;
};

/** The message container a Manus payload may wrap its media in. */
type ManusPictureContainer = { imageMessage?: unknown };

/**
 * The picture this message carries, or null when it carries none. A picture without a
 * download address is still one: its read fails, so Carmen says it was not read.
 */
export function manusPicture(
  payload: ManusPictureFields,
  msgContainer: ManusPictureContainer,
  apiKey: string | null | undefined,
  fetcher?: Fetcher,
): InboundPicture | null {
  if (!isPicture(payload, msgContainer)) {
    return null;
  }
  // Our gateway sends the picture's bytes with the message: nothing to download.
  const inline = inlineMedia(payload);
  if (inline) {
    return { read: () => Promise.resolve(inlinePicture(inline.bytes)) };
  }
  // The same field names voice notes use (`url`, `mediaUrl`, `downloadUrl`, …).
  const url = pickAudioUrlFromContainers([
    msgContainer.imageMessage,
    payload.media,
    payload.file,
    payload.attachment,
    payload,
  ]);
  const headers: Record<string, string> = apiKey ? { "X-Api-Key": apiKey } : {};

  return {
    read: () =>
      url
        ? fetchInboundPicture(
            url,
            { provider: "manus_wa" },
            { headers, fetcher },
          )
        : Promise.resolve({ ok: false, refusal: "download_failed" }),
  };
}

/** The picture in the bytes our gateway sent, checked like a downloaded one. */
function inlinePicture(bytes: Uint8Array): PictureFetchResult {
  if (bytes.length > MAX_PICTURE_BYTES) {
    return { ok: false, refusal: "too_large" };
  }
  const mime = sniffImageMime(bytes);
  return mime
    ? { ok: true, bytes, mime }
    : { ok: false, refusal: "not_a_picture" };
}

/** Whether the payload says it is a picture: an `imageMessage`, an image type or an image MIME. */
function isPicture(
  payload: ManusPictureFields,
  msgContainer: ManusPictureContainer,
): boolean {
  if (msgContainer.imageMessage) {
    return true;
  }
  if (!payload.hasMedia) {
    return false;
  }
  const type = [payload.type, payload.messageType, payload.mediaType].find(
    (value) => typeof value === "string",
  );
  const mime = [
    payload.mimeType,
    payload.mime_type,
    mimeOf(payload.media),
  ].find((value) => typeof value === "string");

  return (
    type === "image" || (typeof mime === "string" && mime.startsWith("image/"))
  );
}

/** The `mimetype` of a media object, when the payload nests one. */
function mimeOf(media: unknown): unknown {
  return typeof media === "object" && media !== null && "mimetype" in media
    ? media.mimetype
    : undefined;
}
