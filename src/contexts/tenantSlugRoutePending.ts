interface TenantSlugRouteState {
  tenantSlug: string | null;
  isLoadingSlug: boolean;
  tenantFromSlug: { slug: string; id?: string } | null | undefined;
  isBootstrapTimedOut?: boolean;
  slugLookupRetrying?: boolean;
}

/** True while the URL tenant slug is not yet matched by the resolved slug row. */
export function isTenantSlugRoutePending({
  tenantSlug,
  isLoadingSlug,
  tenantFromSlug,
  isBootstrapTimedOut = false,
  slugLookupRetrying = false,
}: TenantSlugRouteState): boolean {
  if (!tenantSlug) {
    return false;
  }
  if (isBootstrapTimedOut || slugLookupRetrying) {
    return false;
  }
  if (isLoadingSlug) {
    return true;
  }
  return Boolean(tenantFromSlug && tenantFromSlug.slug !== tenantSlug);
}
