/** Stores a WhatsApp message's file in the private `wa-media` bucket and records it. */
import type { ArchiveRefusal, ArchiveResult } from "./archive.ts";
import type { CappedFile } from "./capped-stream.ts";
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
  file: Uint8Array | CappedFile,
  mime: string,
): Promise<ArchiveResult> {
  const path = `${tenantId}/${messageId}.${extensionOf(mime)}`;
  const options = { contentType: mime, upsert: true };
  const bucket = sb.storage.from(WA_MEDIA_BUCKET);
  let size: number;
  if (file instanceof Uint8Array) {
    const { error } = await bucket.upload(path, file, options);
    size = file.length;
    if (error) {
      return notKept("store_failed", size, error.message);
    }
  } else {
    const { error } = await bucket.upload(path, file.stream, {
      ...options,
      duplex: "half",
    });
    size = file.state.size;
    if (error) {
      await file.close();
      return notKept(file.state.refusal ?? "store_failed", size, error.message);
    }
  }

  const { error } = await sb.from("wa_message_media").upsert(
    {
      tenant_id: tenantId,
      message_id: messageId,
      bucket_path: path,
      mime_type: mime,
      file_size: size,
    },
    { onConflict: "tenant_id,message_id" },
  );
  if (error) {
    return notKept("store_failed", size, `record failed: ${error.message}`);
  }

  return { ok: true, media: { path, mime, size } };
}

/** The refusal of a file, logged with how many of its bytes were read and what went wrong. */
function notKept(
  refusal: ArchiveRefusal,
  size: number,
  cause: string,
): ArchiveResult {
  console.error(
    `[wa-media] not kept: ${refusal} after ${size} bytes: ${cause}`,
  );
  return { ok: false, refusal };
}
