/** Workshop pages whose files sit in the private creative-video bucket, and their signed links. */

import type { WorkshopArtifact } from "./workshopFeedModel";

function isStoragePath(url: string | null): url is string {
  return !!url && !/^(https?:|data:|blob:)/i.test(url);
}

/** Files in the private creative-video bucket are stored as paths and need a signed link to show. */
export function storagePathsIn(artifacts: Array<WorkshopArtifact>) {
  return [
    ...new Set(
      artifacts.flatMap((a) => [a.url, a.thumb_url]).filter(isStoragePath),
    ),
  ];
}

export function withSignedUrls(
  artifacts: Array<WorkshopArtifact>,
  signed: Record<string, string>,
): Array<WorkshopArtifact> {
  return artifacts.map((a) => ({
    ...a,
    url: isStoragePath(a.url) ? (signed[a.url] ?? null) : a.url,
    thumb_url: isStoragePath(a.thumb_url)
      ? (signed[a.thumb_url] ?? null)
      : a.thumb_url,
  }));
}
