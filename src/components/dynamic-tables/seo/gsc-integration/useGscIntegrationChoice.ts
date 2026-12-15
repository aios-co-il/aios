import { useMemo } from "react";
import { hasIntegrationId } from "@/lib/integrationIdentity";
import { useUserIntegrations } from "@/hooks/useUserIntegrations";
import { selectGscIntegration } from "./selectGscIntegration";
import type { GscIntegrationRow, GscResolvedFallback } from "./gscTypes";

/** Inputs for loading and choosing the report's GSC connection. */
export interface GscIntegrationChoiceInput {
  tenantId: string;
  tenantIds?: Array<string>;
  clientId: string;
  resolvedFallback?: GscResolvedFallback | null;
  selectedIntegrationId?: string;
  brokenIds: Set<string>;
}

/**
 * Loads the user's own and shared GSC connections across the shared-agency
 * tenant scope (RLS still applies) and picks the one this report uses.
 */
export function useGscIntegrationChoice({
  tenantId,
  tenantIds,
  clientId,
  resolvedFallback,
  selectedIntegrationId,
  brokenIds,
}: GscIntegrationChoiceInput) {
  const lookupTenants =
    Array.isArray(tenantIds) && tenantIds.length > 0 ? tenantIds : tenantId;
  const { data: integrationRows, isLoading: isLoadingIntegration } =
    useUserIntegrations(lookupTenants, "google_search_console");
  const gscIntegrations = useMemo(
    () => integrationRows?.filter(hasIntegrationId) ?? [],
    [integrationRows],
  );
  const gscIntegration: GscIntegrationRow | null = useMemo(
    () =>
      selectGscIntegration({
        integrations: gscIntegrations,
        clientId,
        resolvedFallback,
        brokenIds,
        selectedIntegrationId,
      }),
    [
      gscIntegrations,
      clientId,
      resolvedFallback,
      brokenIds,
      selectedIntegrationId,
    ],
  );
  const isFallbackIntegration = !!gscIntegration?._isFallback;
  const settings = gscIntegration?.settings || {};
  return {
    gscIntegrations,
    gscIntegration,
    isLoadingIntegration,
    isFallbackIntegration,
    settings,
  };
}
