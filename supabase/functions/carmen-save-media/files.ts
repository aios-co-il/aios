// The file carmen-save-media saves: a stored WhatsApp message's own, or one at a direct address.
import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  archiveMessageMedia,
  WA_MEDIA_BUCKET,
} from "../_shared/wa-media/archive.ts";
import type { MediaFile, SaveMediaDeps } from "./handler.ts";

/** The file of a stored WhatsApp message of the tenant, kept in wa-media on the way. */
export async function messageFile(
  deps: SaveMediaDeps,
  tenantId: string,
  messageId: string,
): Promise<MediaFile | { error: Record<string, unknown>; status: number }> {
  const { data: msg, error } = await deps.sb
    .from("chat_messages")
    .select("id, client_id, lead_id, message_text, raw_provider_data")
    .eq("id", messageId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw new Error(`chat_messages lookup failed: ${error.message}`);
  }
  if (!msg) {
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
      ? {
          error: {
            error: "no_media_url",
            message: "לא נמצא קישור מדיה בהודעה",
          },
          status: 400,
        }
      : {
          error: { error: "download_failed", reason: archived.refusal },
          status: 502,
        };
  }
  const bytes =
    archived.bytes ?? (await keptBytes(deps.sb, archived.media.path));

  return {
    blob: new Blob([bytes], { type: archived.media.mime }),
    mime: archived.media.mime,
    caption: captionOf(msg.raw_provider_data) ?? msg.message_text ?? undefined,
    clientId: msg.client_id,
    leadId: msg.lead_id,
    sourceMessageId: msg.id,
  };
}

/** The bytes of a file already kept in wa-media. */
async function keptBytes(sb: DbClient, path: string): Promise<Uint8Array> {
  const { data, error } = await sb.storage.from(WA_MEDIA_BUCKET).download(path);
  if (error || !data) {
    throw new Error(`wa-media download failed: ${error?.message ?? "empty"}`);
  }

  return new Uint8Array(await data.arrayBuffer());
}

/** The file at a direct address the trusted caller gave. */
export async function urlFile(
  deps: SaveMediaDeps,
  url: unknown,
): Promise<MediaFile | { error: Record<string, unknown>; status: number }> {
  if (typeof url !== "string" || !url) {
    return {
      error: { error: "no_media_url", message: "לא נמצא קישור מדיה בהודעה" },
      status: 400,
    };
  }
  const fileRes = await (deps.fetcher ?? fetch)(url, {});
  if (!fileRes.ok) {
    return {
      error: { error: "download_failed", status: fileRes.status },
      status: 502,
    };
  }

  return { blob: await fileRes.blob() };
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
