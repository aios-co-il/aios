// The file carmen-save-media saves: a stored WhatsApp message's own, or one at a direct address.
import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  archiveMessageMedia,
  WA_MEDIA_BUCKET,
} from "../_shared/wa-media/archive.ts";
import { servedType } from "../_shared/wa-media/media-type.ts";
import type { MediaFile, SaveMediaDeps } from "./handler.ts";

/** A file that could not be read, as the answer the caller gets. */
type FileRefusal = { error: Record<string, unknown>; status: number };

/** What a stored message lends the saved file, and the file type it declares. */
type MessageDetails = Omit<MediaFile, "blob" | "mime"> & {
  declaredMime?: string;
};

const NO_MEDIA_URL: FileRefusal = {
  error: { error: "no_media_url", message: "לא נמצא קישור מדיה בהודעה" },
  status: 400,
};

/** The file of a stored WhatsApp message of the tenant, kept in wa-media on the way. */
export async function messageFile(
  deps: SaveMediaDeps,
  tenantId: string,
  messageId: string | undefined,
): Promise<MediaFile | FileRefusal> {
  if (!messageId) {
    return NO_MEDIA_URL;
  }
  const details = await messageDetails(deps.sb, tenantId, messageId);
  if (!details) {
    return { error: { error: "message_not_found" }, status: 404 };
  }

  const archived = await archiveMessageMedia(
    deps.sb,
    tenantId,
    messageId,
    deps.fetcher,
  );
  if (!archived.ok) {
    return archived.refusal === "no_media"
      ? NO_MEDIA_URL
      : {
          error: { error: "download_failed", reason: archived.refusal },
          status: 502,
        };
  }
  const bytes =
    archived.bytes ?? (await keptBytes(deps.sb, archived.media.path));

  return {
    ...details,
    blob: new Blob([bytes], { type: archived.media.mime }),
    mime: archived.media.mime,
  };
}

/** What a stored message of the tenant says about its file, or null when there is none. */
async function messageDetails(
  sb: DbClient,
  tenantId: string,
  messageId: string,
): Promise<MessageDetails | null> {
  const { data: msg, error } = await sb
    .from("chat_messages")
    .select("id, client_id, lead_id, message_text, raw_provider_data")
    .eq("id", messageId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw new Error(`chat_messages lookup failed: ${error.message}`);
  }

  return msg
    ? {
        caption:
          captionOf(msg.raw_provider_data) ?? msg.message_text ?? undefined,
        clientId: msg.client_id,
        declaredMime: declaredMimeOf(msg.raw_provider_data),
        leadId: msg.lead_id,
        sourceMessageId: msg.id,
      }
    : null;
}

/** The file type a WhatsApp payload declares, lower-cased, if any. */
function declaredMimeOf(raw: unknown): string | undefined {
  if (!raw || typeof raw !== "object") {
    return undefined;
  }
  const r = raw as {
    mimeType?: unknown;
    mime_type?: unknown;
    message?: Record<string, { mimetype?: unknown } | undefined>;
    messageData?: { fileMessageData?: { mimeType?: unknown } };
  };
  const containers = [
    "imageMessage",
    "videoMessage",
    "audioMessage",
    "documentMessage",
  ];
  const declared = [
    r.messageData?.fileMessageData?.mimeType,
    r.mimeType,
    r.mime_type,
    ...containers.map((key) => r.message?.[key]?.mimetype),
  ].find((value) => typeof value === "string" && value !== "");

  return typeof declared === "string"
    ? declared.split(";")[0].trim().toLowerCase()
    : undefined;
}

/** The bytes of a file already kept in wa-media. */
async function keptBytes(sb: DbClient, path: string): Promise<Uint8Array> {
  const { data, error } = await sb.storage.from(WA_MEDIA_BUCKET).download(path);
  if (error || !data) {
    throw new Error(`wa-media download failed: ${error?.message ?? "empty"}`);
  }

  return new Uint8Array(await data.arrayBuffer());
}

/** The file at a direct address the trusted caller gave, with the named message's details. */
export async function urlFile(
  deps: SaveMediaDeps,
  url: string,
  tenantId: string,
  messageId: string | undefined,
): Promise<MediaFile | FileRefusal> {
  const details: MessageDetails | null = messageId
    ? await messageDetails(deps.sb, tenantId, messageId)
    : {};
  if (!details) {
    return { error: { error: "message_not_found" }, status: 404 };
  }
  const fileRes = await (deps.fetcher ?? fetch)(url, {});
  if (!fileRes.ok) {
    return {
      error: { error: "download_failed", status: fileRes.status },
      status: 502,
    };
  }

  const blob = await fileRes.blob();
  const own = servedType(blob.type.split(";")[0].trim().toLowerCase());
  const mime =
    own === "application/octet-stream" && details.declaredMime
      ? servedType(details.declaredMime)
      : own;

  return { ...details, blob, mime };
}

/** The caption a WhatsApp payload carries, if any. */
function captionOf(raw: unknown): string | undefined {
  if (!raw || typeof raw !== "object") {
    return undefined;
  }
  const r = raw as {
    caption?: unknown;
    message?: { caption?: unknown };
    messageData?: { fileMessageData?: { caption?: unknown } };
  };
  const caption = [
    r.messageData?.fileMessageData?.caption,
    r.caption,
    r.message?.caption,
  ].find((value) => typeof value === "string" && value !== "");

  return typeof caption === "string" ? caption : undefined;
}
