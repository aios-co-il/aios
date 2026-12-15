import { useEffect, useMemo, type Dispatch, type SetStateAction } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchGscSites } from "./fetchGscSites";
import { isAccessibleSite } from "./resolveGscSite";
import { addBrokenId } from "./selectGscIntegration";
import type {
  GscIntegrationRow,
  GscResolvedFallback,
  GscSite,
} from "./gscTypes";

/** Inputs for loading the connection's Search Console properties. */
export interface GscSitesInput {
  gscIntegration: GscIntegrationRow | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- integration settings JSON is untyped
  settings: any;
  clientId: string;
  isFallbackIntegration: boolean;
  resolvedFallback?: GscResolvedFallback | null;
  brokenIds: Set<string>;
  setBrokenIds: Dispatch<SetStateAction<Set<string>>>;
}

/**
 * Live properties of the chosen connection, falling back to the cached list.
 * When the connection needs a reconnect and an org fallback exists, it is
 * marked broken so the choice switches to the fallback.
 */
export function useGscSites({
  gscIntegration,
  settings,
  clientId,
  isFallbackIntegration,
  resolvedFallback,
  brokenIds,
  setBrokenIds,
}: GscSitesInput) {
  const {
    data: sitesResult,
    isLoading: isLoadingSites,
    isFetching: isFetchingSites,
    refetch: refetchSites,
  } = useQuery({
    queryKey: ["gsc-sites", gscIntegration?.id],
    queryFn: () =>
      fetchGscSites(gscIntegration?.id, clientId, settings?.google_email),
    enabled: !!gscIntegration?.id && !isFallbackIntegration,
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    const id = gscIntegration?.id;
    if (!id || isFallbackIntegration || !sitesResult?.needsReconnect) {
      return;
    }
    if (!resolvedFallback?.integrationId || brokenIds.has(id)) {
      return;
    }
    setBrokenIds((prev) => addBrokenId(prev, id));
  }, [
    sitesResult?.needsReconnect,
    gscIntegration?.id,
    isFallbackIntegration,
    resolvedFallback?.integrationId,
    brokenIds,
    setBrokenIds,
  ]);

  const cachedSites: Array<GscSite> = useMemo(
    () =>
      Array.isArray(settings?.available_sites)
        ? (settings.available_sites as Array<GscSite>)
        : [],
    [settings],
  );
  const liveSites = sitesResult?.sites || [];
  const availableSites: Array<GscSite> =
    liveSites.length > 0 ? liveSites : cachedSites;
  const usableSites = useMemo(
    () => availableSites.filter(isAccessibleSite),
    [availableSites],
  );
  return {
    isLoadingSites,
    isFetchingSites,
    refetchSites,
    cachedSites,
    availableSites,
    usableSites,
    needsReconnect: !!sitesResult?.needsReconnect,
    reconnectOwnerEmail:
      sitesResult?.ownerEmail || settings?.google_email || null,
  };
}
