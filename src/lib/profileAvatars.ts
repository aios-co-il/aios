import { supabase } from "@/integrations/supabase/client";
import {
  readSkinUploads,
  type SkinUploadOwner,
} from "../../supabase/functions/_shared/carmen/skin-uploads.ts";

export {
  invalidateSignedProfileImageCache,
  resetSignedProfileImageCacheForTests,
  signProfileImage,
  signedProfileImageQueryOptions,
  SIGNED_PROFILE_IMAGE_STALE_MS,
  SIGNED_PROFILE_URL_REFRESH_BUFFER_MS,
  SIGNED_PROFILE_URL_TTL_SEC,
} from "./profileAvatarSignedUrl";

const BUCKET = "entity-attachments";
const EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

export type SkinAvatarMap = Record<string, { avatarPath?: string }>;

/** The uploaded skin images of one character (Carmen unless a Mini Me pack is named). */
export function readSkinAvatars(
  metadata: unknown,
  owner: SkinUploadOwner = "carmen",
): SkinAvatarMap {
  return readSkinUploads(metadata, owner);
}

export function validateAvatarFile(file: File): string | null {
  if (!EXT[file.type]) {
    return "יש לבחור PNG, JPG או WebP";
  }
  if (file.size > AVATAR_MAX_BYTES) {
    return "גודל מקסימלי 5MB";
  }
  return null;
}

/** Uploads under `<tenant>/agent-avatars/<folder>/`, which the bucket policy scopes to the caller's tenant. */
export async function uploadProfileImage(
  tenantId: string,
  folder: string,
  file: File,
): Promise<string> {
  const invalid = validateAvatarFile(file);
  if (invalid) {
    throw new Error(invalid);
  }
  const path = `${tenantId}/agent-avatars/${folder}/${crypto.randomUUID()}.${EXT[file.type]}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) {
    throw error;
  }
  return path;
}
