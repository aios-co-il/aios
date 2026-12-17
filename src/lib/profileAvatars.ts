import { supabase } from "@/integrations/supabase/client";

const BUCKET = "entity-attachments";
const EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

export type SkinAvatarMap = Record<string, { avatarPath?: string }>;

export function readSkinAvatars(metadata: unknown): SkinAvatarMap {
  const vi = (metadata as Record<string, unknown> | null)?.visual_identity;
  const skins = (vi as Record<string, unknown> | null | undefined)?.skins;
  if (!skins || typeof skins !== "object") {
    return {};
  }
  const out: SkinAvatarMap = {};
  for (const [slug, v] of Object.entries(skins as Record<string, unknown>)) {
    const p = (v as Record<string, unknown> | null)?.avatarPath;
    if (typeof p === "string") {
      out[slug] = { avatarPath: p };
    }
  }
  return out;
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

const SIGNED_URL_TTL_SEC = 3600;
/** Re-sign before expiry so polling does not fetch a new URL every minute. */
const SIGNED_URL_REFRESH_BUFFER_MS = 5 * 60 * 1000;

const signedProfileUrlCache = new Map<
  string,
  { url: string; expiresAtMs: number }
>();

function signedProfileCacheKey(tenantId: string, path: string) {
  return `${tenantId}:${path}`;
}

/** @internal Tests reset the in-memory cache between cases. */
export function resetSignedProfileImageCacheForTests() {
  signedProfileUrlCache.clear();
}

export async function signProfileImage(
  tenantId: string,
  path: string | undefined | null,
): Promise<string | undefined> {
  if (!path || !path.startsWith(`${tenantId}/agent-avatars/`)) {
    return undefined;
  }
  const cacheKey = signedProfileCacheKey(tenantId, path);
  const cached = signedProfileUrlCache.get(cacheKey);
  if (
    cached &&
    cached.expiresAtMs - Date.now() > SIGNED_URL_REFRESH_BUFFER_MS
  ) {
    return cached.url;
  }
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL_SEC);
  if (error || !data?.signedUrl) {
    return undefined;
  }
  signedProfileUrlCache.set(cacheKey, {
    url: data.signedUrl,
    expiresAtMs: Date.now() + SIGNED_URL_TTL_SEC * 1000,
  });
  return data.signedUrl;
}
