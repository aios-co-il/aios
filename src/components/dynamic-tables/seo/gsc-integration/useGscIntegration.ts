import { useEffect, useRef, useState } from "react";
import { resolveGscSite } from "./resolveGscSite";
import { addBrokenId } from "./selectGscIntegration";
import { useGscConnect } from "./useGscConnect";
import { useGscIntegrationChoice } from "./useGscIntegrationChoice";
import { useGscKeywordQueries } from "./useGscKeywordQueries";
import { useGscRefresh } from "./useGscRefresh";
import { useGscSites } from "./useGscSites";
import { useGscSiteUpdate } from "./useGscSiteUpdate";
import type { GscIntegrationProps } from "./gscIntegrationProps";
import type { GscDateRange } from "./gscTypes";

/**
 * State of the Search Console card: the chosen connection, its properties,
 * the property in use, keyword rows and the card's actions.
 */
export function useGscIntegration(props: GscIntegrationProps) {
  const { tenantId, clientId, onDataLoaded } = props;
  const hideTable = props.hideTable ?? false;
  const forceLiveRef = useRef(false);
  const [selectedSite, setSelectedSite] = useState<string>("");
  const [sitePopoverOpen, setSitePopoverOpen] = useState(false);
  // Connections whose OAuth token broke; skipped so the org fallback is used.
  const [brokenIds, setBrokenIds] = useState<Set<string>>(new Set());
  const [internalDateRange, setInternalDateRange] =
    useState<GscDateRange>("28d");
  const effectiveDateRange: GscDateRange = props.dateRange ?? internalDateRange;

  const choice = useGscIntegrationChoice({
    tenantId,
    tenantIds: props.tenantIds,
    clientId,
    resolvedFallback: props.resolvedFallback,
    selectedIntegrationId: props.selectedIntegrationId,
    brokenIds,
  });
  const { gscIntegration, isFallbackIntegration, settings } = choice;
  const sites = useGscSites({
    gscIntegration,
    settings,
    clientId,
    isFallbackIntegration,
    resolvedFallback: props.resolvedFallback,
    brokenIds,
    setBrokenIds,
  });
  const clientSites = settings?.client_sites || {};
  const site = resolveGscSite({
    selectedSite,
    initialSiteUrl: props.initialSiteUrl,
    storedClientSite: clientSites[clientId],
    availableSites: sites.availableSites,
    usableSites: sites.usableSites,
    isFallback: isFallbackIntegration,
    domain: props.domain,
  });
  const { effectiveSiteUrl } = site;

  // Clear the parent's rows only when there is truly no connection, not
  // while the property is still resolving between renders.
  useEffect(() => {
    if (!gscIntegration?.id) {
      onDataLoaded?.([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gscIntegration?.id, clientId]);

  const queries = useGscKeywordQueries({
    gscIntegration,
    isFallbackIntegration,
    effectiveSiteUrl,
    effectiveDateRange,
    clientId,
    keywords: props.keywords,
    hideTable,
    forceLiveRef,
    markBroken: (id) => setBrokenIds((prev) => addBrokenId(prev, id)),
    onDataLoaded,
    onMultiPeriodLoaded: props.onMultiPeriodLoaded,
  });
  const connect = useGscConnect(tenantId, props.domain);
  const updateSite = useGscSiteUpdate({
    gscIntegration,
    isFallbackIntegration,
    settings,
    clientSites,
    clientId,
    tenantId,
    availableSites: sites.availableSites,
    matchedSiteUrl: site.matchedSite?.siteUrl,
    storedClientSiteIsUsable: site.storedClientSiteIsUsable,
    onSiteSelected: props.onSiteSelected,
  });
  const refresh = useGscRefresh({
    forceLiveRef,
    isFallbackIntegration,
    enableMultiPeriod: queries.enableMultiPeriod,
    integrationId: gscIntegration?.id,
    effectiveSiteUrl,
    refetchSites: sites.refetchSites,
    refetchMulti: queries.multi.refetch,
    refetchData: queries.single.refetch,
  });

  return {
    props,
    hideTable,
    choice,
    sites,
    effectiveSiteUrl,
    effectiveDateRange,
    setInternalDateRange,
    setSelectedSite,
    sitePopoverOpen,
    setSitePopoverOpen,
    queries,
    connect,
    updateSite,
    refresh,
  };
}

/** Everything the Search Console card renders from. */
export type GscIntegrationView = ReturnType<typeof useGscIntegration>;
