import { isTenantSlugRoutePending } from "./tenantSlugRoutePending";

interface TenantProviderRenderInput {
  tenantSlug: string | null;
  isLoadingSlug: boolean;
  tenantFromSlug: { id: string; slug: string } | null | undefined;
  currentTenantId: string | null;
  isActiveTenantSynced: boolean;
  isLoading: boolean;
  isBootstrapTimedOut: boolean;
  slugLookupRetrying: boolean;
  isSlugLookupError: boolean;
  currentTenant: unknown;
  userTenant: unknown;
}

/** Spinner gating and tenant id for TenantProvider once the URL slug is settled. */
export function tenantProviderRenderState(input: TenantProviderRenderInput) {
  const slugRoutePending = isTenantSlugRoutePending(input);

  const slugMatchesUrl =
    !input.tenantSlug || input.tenantFromSlug?.slug === input.tenantSlug;

  const bootstrapping =
    slugRoutePending ||
    (input.currentTenantId && !input.isActiveTenantSynced) ||
    (input.isLoading &&
      !input.isBootstrapTimedOut &&
      !input.currentTenant &&
      !input.userTenant &&
      !(
        input.tenantSlug &&
        (input.slugLookupRetrying || input.isSlugLookupError)
      ));

  const effectiveTenantId =
    input.tenantSlug && input.tenantFromSlug?.slug === input.tenantSlug
      ? input.tenantFromSlug.id
      : input.tenantSlug
        ? null
        : input.tenantFromSlug?.id || input.currentTenantId;

  const tenantContextReady =
    !input.tenantSlug ||
    slugMatchesUrl ||
    (!input.isLoadingSlug && input.tenantFromSlug == null) ||
    (input.isBootstrapTimedOut && !!input.tenantSlug);

  return { bootstrapping, effectiveTenantId, tenantContextReady };
}
