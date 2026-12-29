/** Stores a WhatsApp message's file in the private `wa-media` bucket and records it. */
import type { ArchiveResult } from "./archive.ts";
import type { StreamState } from "./capped-stream.ts";
import type { DbClient } from "../supabase-clients.ts";
import { extensionOf } from "./media-type.ts";

/** The private bucket the files are kept in; no storage policy opens it to members. */
export const WA_MEDIA_BUCKET = "wa-media";

/**
 * Uploads the file and records it; the row is written only after the file is stored. `file` is
 * its bytes, or a stream of them whose `state` counts what was sent and names its own refusal.
 */
export async function keepMessageMedia(
  sb: DbClient,
  tenantId: string,
  messageId: string,
  file: Uint8Array | { stream: ReadableStream<Uint8Array>; state: StreamState },
  mime: string,
): Promise<ArchiveResult> {
  const path = `${tenantId}/${messageId}.${extensionOf(mime)}`;
  const options = { contentType: mime, upsert: true };
  const bucket = sb.storage.from(WA_MEDIA_BUCKET);
  const upload = await (file instanceof Uint8Array
    ? bucket.upload(path, file, options)
    : bucket.upload(path, file.stream, { ...options, duplex: "half" }));
  const sent = file instanceof Uint8Array ? file.length : file.state.size;
  if (upload.error) {
    const refusal =
      (file instanceof Uint8Array ? null : file.state.refusal) ??
      "store_failed";
    console.error(
      `[wa-media] upload failed: ${refusal} after ${sent} bytes: ${upload.error.message}`,
    );
    return { ok: false, refusal };
  }

  const { error } = await sb.from("wa_message_media").upsert(
    {
      tenant_id: tenantId,
      message_id: messageId,
      bucket_path: path,
      mime_type: mime,
      file_size: sent,
    },
    { onConflict: "tenant_id,message_id" },
  );
  if (error) {
    console.error(`[wa-media] record failed: ${error.message}`);
    return { ok: false, refusal: "store_failed" };
  }

  return { ok: true, media: { path, mime, size: sent } };
}
