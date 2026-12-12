import { supabase } from "@/integrations/supabase/client";
import type { ClientUpdateAttachment } from "./attachmentRules";
import { ATTACHMENT_BUCKET as BUCKET } from "./attachmentBucket";

/** How long a picture's preview link lives. */
const PREVIEW_URL_SECONDS = 10 * 60;

/** How long a link opened from a click lives. */
const OPEN_URL_SECONDS = 60;

/**
 * Removes an entry's files from storage before the entry is deleted (the
 * storage policy needs the attachment rows, which the delete cascades away).
 */
export async function removeClientUpdateAttachmentFiles(
  paths: Array<string>,
): Promise<void> {
  if (!paths.length) {
    return;
  }
  const { data, error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) {
    throw error;
  }
  if ((data?.length ?? 0) < paths.length) {
    console.warn(
      `client update attachments: removed ${data?.length ?? 0} of ${paths.length} files`,
      paths,
    );
  }
}

/** Short-lived preview links for pictures, keyed by storage path. */
export async function signAttachmentPreviews(
  paths: Array<string>,
): Promise<Record<string, string>> {
  if (!paths.length) {
    return {};
  }
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(paths, PREVIEW_URL_SECONDS);
  if (error) {
    throw error;
  }
  return Object.fromEntries(
    (data ?? []).flatMap((item) =>
      item.path && item.signedUrl ? [[item.path, item.signedUrl]] : [],
    ),
  );
}

/**
 * A one-minute link to a document: a PDF opens in the browser, any other file
 * downloads under its original name.
 */
export async function signAttachmentOpenUrl(
  attachment: ClientUpdateAttachment,
): Promise<string> {
  const options =
    attachment.mime_type === "application/pdf"
      ? undefined
      : { download: attachment.file_name };
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(attachment.storage_path, OPEN_URL_SECONDS, options);
  if (error || !data?.signedUrl) {
    throw error ?? new Error("client update attachment: no signed URL");
  }
  return data.signedUrl;
}
