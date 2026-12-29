/**
 * Keeps the file of one WhatsApp message in the private `wa-media` bucket, under the tenant's
 * folder: downloaded once from the line's provider, only from an address the line allows
 * (`fetchAllowed`), within the bucket's size limit. Later calls reuse the kept file.
 */
import {
  fetchAllowed,
  type Fetcher,
  type PictureFetchRefusal,
} from "../carmen/whatsapp-picture/fetch.ts";
import { tenantCanUseIntegration } from "../auth/tenant-access.ts";
import type { DbClient } from "../supabase-clients.ts";
import { type CappedFile, cappedStream } from "./capped-stream.ts";
import { MAX_WA_MEDIA_BYTES, servedType } from "./media-type.ts";
import { messageMediaSource } from "./source.ts";
import { keepMessageMedia } from "./keep.ts";
import { pairedGreenMedia } from "./green-pair.ts";

export { WA_MEDIA_BUCKET } from "./keep.ts";

/** How long a file may take into the bucket: as long as the insert trigger waits for an answer. */
const TRANSFER_TIMEOUT_MS = 30_000;

/** A kept file. */
export type KeptMedia = { path: string; mime: string; size: number };

/** Why a message's file could not be kept. */
export type ArchiveRefusal =
  "message_not_found" | "no_media" | "store_failed" | PictureFetchRefusal;

export type ArchiveResult =
  { ok: true; media: KeptMedia } | { ok: false; refusal: ArchiveRefusal };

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
    return await pairedGreenMedia(sb, tenantId, messageId, message.data, (id) =>
      archiveMessageMedia(sb, tenantId, id, fetcher),
    );
  }

  const download = await openDownload(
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
    download.file,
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

/**
 * The file as a stream and the type it is kept as. Only the headers are read here: the upload
 * pulls the body through, so a file near the limit takes a chunk of memory and not its size.
 */
async function openDownload(
  url: string,
  line: Parameters<typeof fetchAllowed>[1],
  headers: Record<string, string>,
  fetcher?: Fetcher,
): Promise<
  | { ok: true; file: CappedFile; mime: string }
  | { ok: false; refusal: PictureFetchRefusal }
> {
  const answer = await fetchAllowed(url, line, {
    headers,
    fetcher,
    timeoutMs: TRANSFER_TIMEOUT_MS,
  });
  if ("refusal" in answer) {
    return { ok: false, refusal: answer.refusal };
  }
  const { body, headers: responseHeaders } = answer.response;
  const length = Number(responseHeaders.get("content-length") ?? "0");
  if (length > MAX_WA_MEDIA_BYTES || !body) {
    await body?.cancel();
    const refusal = body ? "too_large" : "download_failed";
    console.warn(`[wa-media] not downloaded: ${refusal}, ${length} bytes`);
    return { ok: false, refusal };
  }
  const declared = (responseHeaders.get("content-type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();

  return {
    ok: true,
    file: cappedStream(body, MAX_WA_MEDIA_BYTES),
    mime: servedType(declared),
  };
}
