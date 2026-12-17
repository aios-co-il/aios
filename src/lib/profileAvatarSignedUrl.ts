import { supabase } from "@/integrations/supabase/client";

export const SIGNED_PROFILE_URL_TTL_SEC = 3600;
/** Re-sign before expiry so polling does not fetch a new URL every minute. */
export const SIGNED_PROFILE_URL_REFRESH_BUFFER_MS = 5 * 60 * 1000;

/** React Query stale/refetch cadence: refresh before the signed URL expires. */
export const SIGNED_PROFILE_IMAGE_STALE_MS =
  (SIGNED_PROFILE_URL_TTL_SEC - 300) * 1000;

const BUCKET = "entity-attachments";
const MAX_SIGNED_PROFILE_CACHE_ENTRIES = 128;

const signedProfileUrlCache = new Map<
  string,
  { url: string; expiresAtMs: number; touchedAtMs: number }
>();

const signedProfileInFlight = new Map<string, Promise<string | null>>();

/** Avoid hammering storage when an object is permanently missing. */
const signedProfileMissingUntil = new Map<string, number>();
const SIGNED_PROFILE_MISSING_CACHE_MS = SIGNED_PROFILE_URL_REFRESH_BUFFER_MS;

function signedProfileCacheKey(tenantId: string, path: string) {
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

function evictSignedProfileCache(nowMs: number) {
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

export function signedProfileImageQueryOptions() {
  return {
    staleTime: SIGNED_PROFILE_IMAGE_STALE_MS,
    refetchInterval: SIGNED_PROFILE_IMAGE_STALE_MS,
    refetchIntervalInBackground: false as const,
  };
}

async function createSignedProfileUrl(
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
      return null;
    }
    throw error ?? new Error("missing signed URL");
  }
  signedProfileUrlCache.set(cacheKey, {
    url: data.signedUrl,
    expiresAtMs: nowMs + SIGNED_PROFILE_URL_TTL_SEC * 1000,
    touchedAtMs: nowMs,
  });
  evictSignedProfileCache(nowMs);
  return data.signedUrl;
}

export async function signProfileImage(
  tenantId: string,
  path: string | undefined | null,
  options?: { force?: boolean },
): Promise<string | null> {
  if (!tenantId) {
    return null;
  }
  if (!path) {
    return null;
  }
  const cacheKey = signedProfileCacheKey(tenantId, path);
  if (options?.force) {
    invalidateSignedProfileImageCache(tenantId, path);
  } else {
    const inflight = signedProfileInFlight.get(cacheKey);
    if (inflight) {
      return inflight;
    }
  }
  const promise = createSignedProfileUrl(tenantId, path, options).finally(
    () => {
      signedProfileInFlight.delete(cacheKey);
    },
  );
  signedProfileInFlight.set(cacheKey, promise);
  return promise;
}
