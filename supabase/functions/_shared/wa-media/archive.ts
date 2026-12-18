/**
 * Keeps the file of one WhatsApp message in the private `wa-media` bucket, under the tenant's
 * folder: downloaded once from the line's provider, only from an address the line allows
 * (`fetchAllowed`), within the bucket's size limit. Later calls reuse the kept file.
 */
import {
  type Fetcher,
  fetchAllowed,
  type PictureFetchRefusal,
  readCapped,
} from "../carmen/whatsapp-picture/fetch.ts";
import { tenantCanUseIntegration } from "../auth/tenant-access.ts";
import type { DbClient } from "../supabase-clients.ts";
import { extensionOf, MAX_WA_MEDIA_BYTES, servedType } from "./media-type.ts";
import { messageMediaSource } from "./source.ts";

/** The private bucket the files are kept in; no storage policy opens it to members. */
export const WA_MEDIA_BUCKET = "wa-media";

/** A kept file. */
export type KeptMedia = { path: string; mime: string; size: number };

/** Why a message's file could not be kept. */
export type ArchiveRefusal =
  "message_not_found" | "no_media" | "store_failed" | PictureFetchRefusal;

export type ArchiveResult =
  | { ok: true; media: KeptMedia; bytes?: Uint8Array }
  | { ok: false; refusal: ArchiveRefusal };

/** The message's kept file, downloading and keeping it first when it is not kept yet. */
export async function archiveMessageMedia(
  sb: DbClient,
  tenantId: string,
  messageId: string,
  fetcher?: Fetcher,
): Promise<ArchiveResult> {
  const kept = await keptMedia(sb, tenantId, messageId);
  if (kept) {
    return { ok: true, media: kept };
  }

  const message = await sb
    .from("chat_messages")
    .select("provider, integration_id, raw_provider_data")
    .eq("tenant_id", tenantId)
    .eq("id", messageId)
    .maybeSingle();
  if (message.error) {
    throw new Error(`chat_messages lookup failed: ${message.error.message}`);
  }
  if (!message.data) {
    return { ok: false, refusal: "message_not_found" };
  }

  const apiKey = await lineApiKey(sb, tenantId, message.data);
  const source = messageMediaSource(message.data, apiKey);
  if (!source) {
    return { ok: false, refusal: "no_media" };
  }

  const download = await downloadFile(
    source.url,
    source.line,
    source.headers,
    fetcher,
  );
  if (!download.ok) {
    return download;
  }

  return await keepMessageMedia(
    sb,
    tenantId,
    messageId,
    download.bytes,
    download.mime,
  );
}

/** The file already kept for the message, or null. */
async function keptMedia(
  sb: DbClient,
  tenantId: string,
  messageId: string,
): Promise<KeptMedia | null> {
  const { data, error } = await sb
    .from("wa_message_media")
    .select("bucket_path, mime_type, file_size")
    .eq("tenant_id", tenantId)
    .eq("message_id", messageId)
    .maybeSingle();
  if (error) {
    throw new Error(`wa_message_media lookup failed: ${error.message}`);
  }

  return data
    ? { path: data.bucket_path, mime: data.mime_type, size: data.file_size }
    : null;
}

/**
 * The API key of the Manus line that received the message; Green API files need none. A
 * message row names its line, but only a line the tenant owns or that is shared with it
 * (tenant_can_use_integration) lends its key: a forged row cannot borrow another org's.
 */
async function lineApiKey(
  sb: DbClient,
  tenantId: string,
  message: { provider: string | null; integration_id: string | null },
): Promise<string | null> {
  if (message.provider !== "manus_wa" || !message.integration_id) {
    return null;
  }
  if (!(await tenantCanUseIntegration(sb, tenantId, message.integration_id))) {
    console.warn("[wa-media] line not usable by the message's tenant");
    return null;
  }
  // tenant-scope: tenant_can_use_integration allowed this line for the tenant just above
  const { data, error } = await sb
    .from("tenant_integrations")
    .select("api_key")
    .eq("id", message.integration_id)
    .maybeSingle();
  if (error) {
    throw new Error(`tenant_integrations lookup failed: ${error.message}`);
  }

  return data?.api_key ?? null;
}

/** The file's bytes and the type it is kept as. */
async function downloadFile(
  url: string,
  line: Parameters<typeof fetchAllowed>[1],
  headers: Record<string, string>,
  fetcher?: Fetcher,
): Promise<
  | { ok: true; bytes: Uint8Array; mime: string }
  | { ok: false; refusal: PictureFetchRefusal }
> {
  const response = await fetchAllowed(url, line, { headers, fetcher });
  if ("refusal" in response) {
    return { ok: false, refusal: response.refusal };
  }
  const declared = (response.response.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  const body = await readCapped(response.response, MAX_WA_MEDIA_BYTES);
  if ("refusal" in body) {
    return { ok: false, refusal: body.refusal };
  }

  return { ok: true, bytes: body.bytes, mime: servedType(declared) };
}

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
