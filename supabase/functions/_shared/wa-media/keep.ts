/** Stores a WhatsApp message's file in the private `wa-media` bucket and records it. */
import type { ArchiveResult } from "./archive.ts";
import type { DbClient } from "../supabase-clients.ts";
import { extensionOf } from "./media-type.ts";

/** The private bucket the files are kept in; no storage policy opens it to members. */
export const WA_MEDIA_BUCKET = "wa-media";

/** Uploads the file and records it; the row is written only after the file is stored. */
export async function keepMessageMedia(
  sb: DbClient,
  tenantId: string,
  messageId: string,
  bytes: Uint8Array,
  mime: string,
): Promise<ArchiveResult> {
  const path = `${tenantId}/${messageId}.${extensionOf(mime)}`;
  const upload = await sb.storage
    .from(WA_MEDIA_BUCKET)
    .upload(path, bytes, { contentType: mime, upsert: true });
  if (upload.error) {
    console.error(`[wa-media] upload failed: ${upload.error.message}`);
    return { ok: false, refusal: "store_failed" };
  }

  const media = { path, mime, size: bytes.length };
  const { error } = await sb.from("wa_message_media").upsert(
    {
      tenant_id: tenantId,
      message_id: messageId,
      bucket_path: path,
      mime_type: mime,
      file_size: bytes.length,
    },
    { onConflict: "tenant_id,message_id" },
  );
  if (error) {
    console.error(`[wa-media] record failed: ${error.message}`);
    return { ok: false, refusal: "store_failed" };
  }

  return { ok: true, media, bytes };
}
