import { useEffect, useState } from "react";
import { tenantProviderRenderState } from "./tenantProviderRenderState";
import { isTenantSlugRoutePending } from "./tenantSlugRoutePending";

interface TenantProviderBootstrapInput {
  tenantSlug: string | null;
  isLoadingSlug: boolean;
  tenantFromSlug: { id: string; slug: string } | null | undefined;
  currentTenantId: string | null;
  isActiveTenantSynced: boolean;
  isLoading: boolean;
  slugLookupRetrying: boolean;
  isSlugLookupError: boolean;
  currentTenant: unknown;
  userTenant: unknown;
}

/** Slug-route deadline and shell gating for TenantProvider. */
export function useTenantProviderBootstrap(
  input: TenantProviderBootstrapInput,
) {
  const [isBootstrapTimedOut, setIsBootstrapTimedOut] = useState(false);

  const slugRouteUnresolved =
    !!input.tenantSlug &&
    isTenantSlugRoutePending({
      tenantSlug: input.tenantSlug,
      isLoadingSlug: input.isLoadingSlug,
      tenantFromSlug: input.tenantFromSlug,
      isBootstrapTimedOut: false,
      slugLookupRetrying: false,
    });

  useEffect(() => {
    const waitingForBootstrap =
      (!input.currentTenantId && input.isLoading) || slugRouteUnresolved;

    if (!waitingForBootstrap) {
      setIsBootstrapTimedOut(false);
      return;
    }

    const timeoutId = window.setTimeout(() => {
      console.warn("⚠️ Tenant bootstrap timed out after 8s, unblocking UI");
      setIsBootstrapTimedOut(true);
    }, 8000);

    return () => window.clearTimeout(timeoutId);
  }, [input.currentTenantId, input.isLoading, slugRouteUnresolved]);

  const shell = tenantProviderRenderState({
    ...input,
    isBootstrapTimedOut,
  });

  return {
    ...shell,
    slugLookupStalled: isBootstrapTimedOut && slugRouteUnresolved,
  };
}
