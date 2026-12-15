import { useEffect, type MutableRefObject } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchGscKeywords } from "./fetchGscKeywords";
import { fetchGscPeriods } from "./fetchGscPeriods";
import type {
  GscDateRange,
  GscIntegrationRow,
  GscKeywordData,
  GscMultiPeriodData,
} from "./gscTypes";

/** Inputs for the single-range and multi-period keyword queries. */
export interface GscKeywordQueriesInput {
  gscIntegration: GscIntegrationRow | null;
  isFallbackIntegration: boolean;
  effectiveSiteUrl: string;
  effectiveDateRange: GscDateRange;
  clientId: string;
  keywords?: Array<string>;
  hideTable: boolean;
  forceLiveRef: MutableRefObject<boolean>;
  markBroken: (id: string) => void;
  onDataLoaded?: (data: Array<GscKeywordData>) => void;
  onMultiPeriodLoaded?: (data: GscMultiPeriodData) => void;
}

/**
 * Keyword rows for the chosen property. In the SEO dashboard (hideTable with
 * onMultiPeriodLoaded) the multi-period fetch is the only source, so the
 * 28-day fetch is skipped and cannot overwrite it. Results are also pushed
 * to the parent when React Query serves them from cache.
 */
export function useGscKeywordQueries(input: GscKeywordQueriesInput) {
  const { gscIntegration, isFallbackIntegration, effectiveSiteUrl } = input;
  const { onDataLoaded, onMultiPeriodLoaded, forceLiveRef } = input;
  const enableMultiPeriod = !!onMultiPeriodLoaded && input.hideTable;
  const enableSinglePeriod =
    !!gscIntegration?.id && !!effectiveSiteUrl && !enableMultiPeriod;
  function onNeedsReconnect() {
    if (gscIntegration?.id && !isFallbackIntegration) {
      input.markBroken(gscIntegration.id);
    }
  }

  const single = useQuery({
    queryKey: [
      "gsc-keyword-data",
      gscIntegration?.id,
      effectiveSiteUrl,
      input.effectiveDateRange,
      input.keywords?.join(","),
    ],
    queryFn: () =>
      fetchGscKeywords({
        clientId: input.clientId,
        integrationId: gscIntegration.id,
        siteUrl: effectiveSiteUrl,
        keywords: input.keywords,
        dateRange: input.effectiveDateRange,
        forceLiveRef,
        hideTable: input.hideTable,
        onDataLoaded,
        onNeedsReconnect,
      }),
    enabled: enableSinglePeriod,
  });
  const multi = useQuery({
    queryKey: ["gsc-multi-period", gscIntegration?.id, effectiveSiteUrl],
    queryFn: () =>
      fetchGscPeriods({
        clientId: input.clientId,
        integrationId: gscIntegration.id,
        siteUrl: effectiveSiteUrl,
        forceLiveRef,
        onMultiPeriodLoaded,
        onNeedsReconnect,
      }),
    enabled: !!gscIntegration?.id && !!effectiveSiteUrl && enableMultiPeriod,
    staleTime: 10 * 60 * 1000,
  });

  useEffect(() => {
    if (single.data && Array.isArray(single.data)) {
      onDataLoaded?.(single.data);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [single.data]);
  useEffect(() => {
    if (multi.data) {
      onMultiPeriodLoaded?.(multi.data);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [multi.data]);

  return { enableMultiPeriod, single, multi };
}
