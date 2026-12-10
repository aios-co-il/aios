/**
 * Where the file of a stored WhatsApp message lives at its provider: the address its webhook
 * payload named, the line it is checked against (`pictureUrlProblem`), and the headers the
 * line reads it with. Green API names it in `messageData.fileMessageData.downloadUrl`; a Manus
 * line in one of the payload's media fields, read with the line's API key.
 */
import type { PictureLine } from "../carmen/whatsapp-picture/media-host.ts";
import { pickAudioUrlFromContainers } from "../wa-voice-resolve.ts";

/** The parts of a `chat_messages` row this module reads. */
export type StoredMessage = {
  provider: string | null;
  raw_provider_data: unknown;
};

/** A file to download for a message. */
export type MediaSource = {
  url: string;
  line: PictureLine;
  headers: Record<string, string>;
};

/** The file this message carries at its provider, or null when it names none. */
export function messageMediaSource(
  message: StoredMessage,
  lineApiKey: string | null,
): MediaSource | null {
  const raw = asObject(message.raw_provider_data);
  if (!raw) {
    return null;
  }
  if (message.provider === "green_api") {
    return greenSource(raw);
  }
  if (message.provider === "manus_wa") {
    return manusSource(raw, lineApiKey);
  }
  return null;
}

/** A Green API file: under the receiving instance's own id at Green API's media hosts. */
function greenSource(raw: Record<string, unknown>): MediaSource | null {
  const messageData = asObject(raw.messageData);
  const fetched = asObject(raw.fetchedMessageContent);
  const url = [
    asObject(messageData?.fileMessageData)?.downloadUrl,
    fetched?.downloadUrl,
  ].find((value) => typeof value === "string" && value !== "");
  const instanceId = asObject(raw.instanceData)?.idInstance;
  if (typeof url !== "string" || instanceId == null) {
    return null;
  }

  return {
    url,
    line: { provider: "green_api", instanceId: String(instanceId) },
    headers: {},
  };
}

/** A Manus file: from the gateway, in any of the media fields its payloads use. */
function manusSource(
  raw: Record<string, unknown>,
  lineApiKey: string | null,
): MediaSource | null {
  const message = asObject(raw.message) ?? {};
  const url = pickAudioUrlFromContainers([
    message.imageMessage,
    message.videoMessage,
    message.documentMessage,
    message.audioMessage,
    message.stickerMessage,
    raw.media,
    raw.file,
    raw.attachment,
    raw,
  ]);
  if (!url) {
    return null;
  }

  return {
    url,
    line: { provider: "manus_wa" },
    headers: lineApiKey ? { "X-Api-Key": lineApiKey } : {},
  };
}

/** The value as a plain object, or null. */
function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
