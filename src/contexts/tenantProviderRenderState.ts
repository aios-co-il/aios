import { isTenantSlugRoutePending } from "./tenantSlugRoutePending";

interface TenantProviderRenderInput {
  tenantSlug: string | null;
  isLoadingSlug: boolean;
  tenantFromSlug: { id: string; slug: string } | null | undefined;
  currentTenantId: string | null;
  isActiveTenantSynced: boolean;
  isLoading: boolean;
  isBootstrapTimedOut: boolean;
  currentTenant: unknown;
  userTenant: unknown;
}

/** Spinner gating and tenant id for TenantProvider once the URL slug is settled. */
export function tenantProviderRenderState(input: TenantProviderRenderInput) {
  const slugRoutePending = isTenantSlugRoutePending(input);

  const bootstrapping =
    slugRoutePending ||
    (input.currentTenantId && !input.isActiveTenantSynced) ||
    (input.isLoading &&
      !input.isBootstrapTimedOut &&
      !input.currentTenant &&
      !input.userTenant);

  const effectiveTenantId =
    input.tenantSlug && input.tenantFromSlug?.slug === input.tenantSlug
      ? input.tenantFromSlug.id
      : input.tenantFromSlug?.id || input.currentTenantId;

  return { bootstrapping, effectiveTenantId };
}
