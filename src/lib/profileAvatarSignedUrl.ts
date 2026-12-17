import {
  createSignedProfileUrl,
  invalidateSignedProfileImageCache,
  resetSignedProfileImageCacheForTests,
  signedProfileCacheKey,
  signedProfileInFlight,
  SIGNED_PROFILE_URL_REFRESH_BUFFER_MS,
  SIGNED_PROFILE_URL_TTL_SEC,
} from "./profileAvatarSignedUrlCache";

export {
  invalidateSignedProfileImageCache,
  resetSignedProfileImageCacheForTests,
  SIGNED_PROFILE_URL_REFRESH_BUFFER_MS,
  SIGNED_PROFILE_URL_TTL_SEC,
};

/** React Query stale/refetch cadence: refresh before the signed URL expires. */
export const SIGNED_PROFILE_IMAGE_STALE_MS =
  (SIGNED_PROFILE_URL_TTL_SEC - 300) * 1000;

export function signedProfileImageQueryOptions() {
  return {
    staleTime: SIGNED_PROFILE_IMAGE_STALE_MS,
    refetchInterval: SIGNED_PROFILE_IMAGE_STALE_MS,
    refetchIntervalInBackground: false as const,
  };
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
