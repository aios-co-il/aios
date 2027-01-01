/** The files behind the media library: copying a client's file in, and checking what is stored. */
import { mediaTypeOf, safeFileName } from "../_shared/agent-uploads/path.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { asUuidOrNull } from "../_shared/uuid.ts";

/** The gateway's own bucket. It is public-read: a WhatsApp line fetches media by URL. */
export const LIBRARY_BUCKET = "wa-gateway-media";
const CLIENT_MEDIA_BUCKET = "carmen-media";

/**
 * Copies a file of the org's client media; its fixed place makes a repeat the same file. The
 * private original is checked first, so a file that would be refused never becomes public.
 */
export async function copyClientMedia(
  sb: Pick<DbClient, "storage" | "from">,
  tenantId: string,
  folder: string,
  givenId: string,
): Promise<{ path: string; copied: boolean }> {
  const mediaId = asUuidOrNull(givenId);
  if (!mediaId) {
    throw new Error("media_id is not valid");
  }
  const { data: media, error } = await sb
    .from("marketing_media_library")
    .select("bucket_path")
    .eq("tenant_id", tenantId)
    .eq("id", mediaId)
    .maybeSingle();
  if (error) {
    throw new Error(`client media not read: ${error.message}`);
  }
  if (!media) {
    throw new Error("no such client media");
  }

  const name = requireSafeName(fileNameOf(media.bucket_path));
  await storedFile(sb, CLIENT_MEDIA_BUCKET, media.bucket_path);
  const path = `${folder}${mediaId}/${name}`;
  const { data: exists } = await sb.storage.from(LIBRARY_BUCKET).exists(path);
  if (exists) {
    return { path, copied: false };
  }

  const { error: copyError } = await sb.storage
    .from(CLIENT_MEDIA_BUCKET)
    .copy(media.bucket_path, path, { destinationBucket: LIBRARY_BUCKET });
  if (copyError) {
    // A call running beside this one may have just made the same copy.
    const { data: madeMeanwhile } = await sb.storage
      .from(LIBRARY_BUCKET)
      .exists(path);
    if (madeMeanwhile) {
      return { path, copied: false };
    }
    throw new Error(`the file was not copied: ${copyError.message}`);
  }
  return { path, copied: true };
}

/** Takes a copy out of the public bucket again when it could not be listed. */
export async function removeCopy(
  sb: Pick<DbClient, "storage">,
  path: string,
): Promise<void> {
  const { error } = await sb.storage.from(LIBRARY_BUCKET).remove([path]);
  if (error) {
    console.error(`[media-library] ${path} stays public: ${error.message}`);
  }
}

/**
 * The stored file's type and size. The link is public and served with the stored type, so a
 * file whose type is not the one its name says is refused.
 */
export async function storedFile(
  sb: Pick<DbClient, "storage">,
  bucket: string,
  path: string,
): Promise<{ type: string; size: number }> {
  const { data, error } = await sb.storage.from(bucket).info(path);
  if (error || !data) {
    throw new Error("the file is not in storage: upload it first");
  }
  if (!data.size) {
    throw new Error("the file is empty");
  }
  const type = mediaTypeOf(path);
  // carmen-save-media also stores pictures as image/jpg, which browsers read as image/jpeg.
  const stored = data.contentType
    ?.split(";")[0]
    .trim()
    .replace("image/jpg", "image/jpeg");
  if (!type || stored !== type) {
    throw new Error(
      `the file is stored as ${stored}, not ${type}: upload it with a new link and that Content-Type`,
    );
  }
  return { type, size: data.size };
}

/** The name a file is stored under; throws for a type that isn't taken. */
export function requireSafeName(name: string): string {
  const safe = safeFileName(name);
  if (!safe) {
    throw new Error(`${name}: only png, jpg, webp, gif, mp4 and pdf files`);
  }
  return safe;
}

/** The last part of a path. */
export function fileNameOf(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}
