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

function signedProfileCacheKey(tenantId: string, path: string) {
  return `${tenantId}:${path}`;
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
  signedProfileUrlCache.delete(signedProfileCacheKey(tenantId, path));
}

/** @internal Tests reset the in-memory cache between cases. */
export function resetSignedProfileImageCacheForTests() {
  signedProfileUrlCache.clear();
  signedProfileInFlight.clear();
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
    const cached = signedProfileUrlCache.get(cacheKey);
    if (
      cached &&
      cached.expiresAtMs - nowMs > SIGNED_PROFILE_URL_REFRESH_BUFFER_MS
    ) {
      cached.touchedAtMs = nowMs;
      return cached.url;
    }
  }
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, SIGNED_PROFILE_URL_TTL_SEC);
  if (error || !data?.signedUrl) {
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
