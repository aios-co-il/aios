import { supabase } from "@/integrations/supabase/client";

export const SIGNED_PROFILE_URL_TTL_SEC = 3600;
/** Re-sign before expiry so polling does not fetch a new URL every minute. */
export const SIGNED_PROFILE_URL_REFRESH_BUFFER_MS = 5 * 60 * 1000;

const BUCKET = "entity-attachments";
const MAX_SIGNED_PROFILE_CACHE_ENTRIES = 128;
const MAX_SIGNED_PROFILE_MISSING_CACHE_ENTRIES = 128;

const signedProfileUrlCache = new Map<
  string,
  { url: string; expiresAtMs: number; touchedAtMs: number }
>();

export const signedProfileInFlight = new Map<string, Promise<string | null>>();

const signedProfileMissingUntil = new Map<string, number>();
const SIGNED_PROFILE_MISSING_CACHE_MS = SIGNED_PROFILE_URL_REFRESH_BUFFER_MS;

export function signedProfileCacheKey(tenantId: string, path: string) {
  return `${tenantId}:${path}`;
}

function isMissingStorageObject(error: unknown) {
  if (!error || typeof error !== "object") {
    return false;
  }
  const message =
    "message" in error &&
    typeof (error as { message?: unknown }).message === "string"
      ? (error as { message: string }).message.toLowerCase()
      : "";
  return message.includes("not found");
}

function isAllowedProfileImagePath(tenantId: string, path: string) {
  if (path.includes("..")) {
    return false;
  }
  return path.startsWith(`${tenantId}/agent-avatars/`);
}

function evictSignedProfileCaches(nowMs: number) {
  for (const [key, entry] of signedProfileUrlCache) {
    if (entry.expiresAtMs <= nowMs) {
      signedProfileUrlCache.delete(key);
    }
  }
  while (signedProfileUrlCache.size > MAX_SIGNED_PROFILE_CACHE_ENTRIES) {
    let oldestKey: string | undefined;
    let oldestTouch = Infinity;
    for (const [key, entry] of signedProfileUrlCache) {
      if (entry.touchedAtMs < oldestTouch) {
        oldestTouch = entry.touchedAtMs;
        oldestKey = key;
      }
    }
    if (!oldestKey) {
      break;
    }
    signedProfileUrlCache.delete(oldestKey);
  }
  for (const [key, until] of signedProfileMissingUntil) {
    if (until <= nowMs) {
      signedProfileMissingUntil.delete(key);
    }
  }
  while (
    signedProfileMissingUntil.size > MAX_SIGNED_PROFILE_MISSING_CACHE_ENTRIES
  ) {
    const oldestKey = signedProfileMissingUntil.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    signedProfileMissingUntil.delete(oldestKey);
  }
}

/** Drops one cached signed URL so the next sign issues a fresh link. */
export function invalidateSignedProfileImageCache(
  tenantId: string,
  path: string,
) {
  const cacheKey = signedProfileCacheKey(tenantId, path);
  signedProfileUrlCache.delete(cacheKey);
  signedProfileMissingUntil.delete(cacheKey);
}

/** @internal Tests reset the in-memory cache between cases. */
export function resetSignedProfileImageCacheForTests() {
  signedProfileUrlCache.clear();
  signedProfileInFlight.clear();
  signedProfileMissingUntil.clear();
}

export async function createSignedProfileUrl(
  tenantId: string,
  path: string,
  options?: { force?: boolean },
): Promise<string | null> {
  if (!isAllowedProfileImagePath(tenantId, path)) {
    return null;
  }
  const cacheKey = signedProfileCacheKey(tenantId, path);
  const nowMs = Date.now();
  if (!options?.force) {
    evictSignedProfileCaches(nowMs);
    const missingUntil = signedProfileMissingUntil.get(cacheKey);
    if (missingUntil && missingUntil > nowMs) {
      return null;
    }
    const cached = signedProfileUrlCache.get(cacheKey);
    if (
      cached &&
      cached.expiresAtMs - nowMs > SIGNED_PROFILE_URL_REFRESH_BUFFER_MS
    ) {
      cached.touchedAtMs = nowMs;
      return cached.url;
    }
  } else {
    signedProfileMissingUntil.delete(cacheKey);
  }
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, SIGNED_PROFILE_URL_TTL_SEC);
  if (error || !data?.signedUrl) {
    if (error && isMissingStorageObject(error)) {
      signedProfileMissingUntil.set(
        cacheKey,
        nowMs + SIGNED_PROFILE_MISSING_CACHE_MS,
      );
      evictSignedProfileCaches(nowMs);
      return null;
    }
    throw error ?? new Error("missing signed URL");
  }
  signedProfileUrlCache.set(cacheKey, {
    url: data.signedUrl,
    expiresAtMs: nowMs + SIGNED_PROFILE_URL_TTL_SEC * 1000,
    touchedAtMs: nowMs,
  });
  evictSignedProfileCaches(nowMs);
  return data.signedUrl;
}
