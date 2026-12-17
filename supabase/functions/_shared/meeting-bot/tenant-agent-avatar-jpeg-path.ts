/**
 * Validates a storage path for the org's Carmen JPEG avatar before a service-role download
 * (dispatch-meeting-bot). Only paths under the trusted tenant's agent-avatars folder count.
 */

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** True when `path` must not be passed to storage download. */
export function tenantAgentAvatarJpegPathRejected(path: string): boolean {
  return (
    path.startsWith("/") ||
    path.includes("\\") ||
    path.includes("%") ||
    path.includes("..") ||
    path.includes("//")
  );
}

/**
 * The path to download, or null when `avatarPath` is missing or unsafe for this tenant.
 * Allows only JPEGs under `agent-avatars`, with safe single path segments throughout.
 */
export function tenantAgentAvatarJpegPath(
  tenantId: string,
  avatarPath: string | undefined,
): string | null {
  if (!tenantId || !avatarPath) {
    return null;
  }
  if (tenantAgentAvatarJpegPathRejected(avatarPath)) {
    return null;
  }
  const pattern = new RegExp(
    `^${escapeRegex(tenantId)}/agent-avatars/(?:[A-Za-z0-9._-]+/)*[A-Za-z0-9._-]+\\.(?:jpg|jpeg)$`,
    "i",
  );
  if (!pattern.test(avatarPath)) {
    return null;
  }
  return avatarPath;
}
