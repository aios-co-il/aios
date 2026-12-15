// Saves one file into the tenant's marketing media library (carmen-media bucket and
// marketing_media_library row).
import type { DbClient } from "../_shared/supabase-clients.ts";
import { reply } from "./reply.ts";
import type { MediaFile, SaveMediaBody } from "./handler.ts";

const SUPPORTED_AD_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
]);

/** Uploads the file under the tenant's carmen-media folder and records it in the library. */
export async function saveToLibrary(
  sb: DbClient,
  tenantId: string,
  body: SaveMediaBody,
  file: MediaFile,
): Promise<Response> {
  const mime =
    body.mime_type || file.mime || file.blob.type || "application/octet-stream";
  const clientId = body.client_id || file.clientId || null;
  const leadId = body.lead_id || file.leadId || null;
  const caption = body.caption || file.caption;
  const ext =
    (mime.split("/")[1] || "bin").replace(/[^a-z0-9]/gi, "").slice(0, 8) ||
    "bin";

  // Build path: {tenant_id}/{client_or_lead}/{timestamp}-{rand}.ext
  const subDir = clientId
    ? `clients/${clientId}`
    : leadId
      ? `leads/${leadId}`
      : "unassigned";
  const fileName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const bucketPath = `${tenantId}/${subDir}/${fileName}`;

  const { error: upErr } = await sb.storage
    .from("carmen-media")
    .upload(bucketPath, file.blob, { contentType: mime, upsert: false });
  if (upErr) {
    return reply({ error: "upload_failed", details: upErr.message }, 500);
  }

  const { data: row, error: insErr } = await sb
    .from("marketing_media_library")
    .insert({
      tenant_id: tenantId,
      client_id: clientId,
      lead_id: leadId,
      bucket_path: bucketPath,
      mime_type: mime,
      file_size: file.blob.size,
      source: "whatsapp",
      source_message_id: file.sourceMessageId || null,
      caption: caption ? String(caption).slice(0, 1000) : null,
      tags: Array.isArray(body.tags) ? body.tags.slice(0, 20) : [],
      ad_ready: SUPPORTED_AD_MIME.has(mime.toLowerCase()),
      created_by: body.created_by || null,
    })
    .select(
      "id, bucket_path, mime_type, file_size, ad_ready, client_id, lead_id",
    )
    .single();
  if (insErr) {
    const { error: rmErr } = await sb.storage
      .from("carmen-media")
      .remove([bucketPath]);
    if (rmErr) {
      console.error(`[carmen-save-media] cleanup failed: ${rmErr.message}`);
    }
    return reply({ error: "insert_failed", details: insErr.message }, 500);
  }

  return reply(
    {
      success: true,
      media_id: row.id,
      bucket_path: row.bucket_path,
      mime_type: row.mime_type,
      file_size: row.file_size,
      ad_ready: row.ad_ready,
      client_id: row.client_id,
      lead_id: row.lead_id,
    },
    200,
  );
}
