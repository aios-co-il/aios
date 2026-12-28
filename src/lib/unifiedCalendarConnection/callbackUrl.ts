export function getUnifiedCallbackUrl() {
  const tenantSlugMatch = window.location.pathname.match(/^\/t\/([^/]+)/);
  const callbackPath = tenantSlugMatch
    ? `/t/${tenantSlugMatch[1]}/unified-callback`
    : "/unified-callback";

  return new URL(callbackPath, window.location.origin);
}
