import { useMemo, useState } from "react";
import { useContinentsReportView } from "@/components/dynamic-tables/CampaignContinents/useContinentsReportView";
import { useAdsLevelRecords } from "@/components/reports/AdsCampaignFilter/useAdsLevelRecords";
import type { AdsEntityLevel } from "@/lib/adsEntityLevel";
import type { SharedTableInfo, SharedTablePayload } from "../publicTableApi";
import { makeFormatCurrency } from "../sharedFormat";
import { isAdsPlatform, isAnalyticsPlatform } from "../sharedIntegrationReport";
import { useSharedKpiSummary } from "../useSharedKpiSummary";
import { useSharedPreviousPeriod } from "../useSharedPreviousPeriod";
import type { SharedDateSelection } from "../useSharedTableData";

/**
 * What a data share shows: its kind (ads, analytics or plain), the entity
 * level and its records, the report views, the previous period (fetched
 * only while compared on the summary) and the KPI summary.
 */
export function useSharedDataReport({
  shareToken,
  data,
  table,
  dates,
  ready,
  summaryOnly,
}: {
  shareToken: string;
  data: SharedTablePayload;
  table: SharedTableInfo;
  dates: SharedDateSelection;
  ready: boolean;
  summaryOnly: boolean;
}) {
  const integrationType = table.integration_type || "";
  const isAds = isAdsPlatform(integrationType);
  const isAnalytics = isAnalyticsPlatform(integrationType);
  const [comparePrevious, setComparePrevious] = useState(false);
  const allRecords = useMemo(() => data.records || [], [data.records]);
  const [level, setLevel] = useState<AdsEntityLevel>("campaign");
  // The edge function applies the date window the internal report uses.
  const { levelRecords, campaignFilter, previousAtLevel } = useAdsLevelRecords(
    allRecords,
    level,
    isAds,
  );
  const views = useContinentsReportView({
    integrationType,
    records: allRecords,
    ready,
  });
  const showViews = isAds && !summaryOnly;
  const showSummary = !showViews || views.view === "summary";
  const previousPeriod = useSharedPreviousPeriod(
    shareToken,
    dates,
    comparePrevious && showViews && showSummary,
  );
  // Both windows must be loaded before they are compared. The share has no
  // search, so the previous window is only cut to the entity level and the
  // picked campaign.
  const previousRecords =
    previousPeriod.records && ready
      ? previousAtLevel(previousPeriod.records)
      : undefined;
  const kpis = useSharedKpiSummary(table, allRecords, levelRecords, level);
  const formatCurrency = makeFormatCurrency(
    table.integration_settings?.currency,
  );

  return {
    integrationType,
    isAds,
    isAnalytics,
    comparePrevious,
    setComparePrevious,
    allRecords,
    level,
    setLevel,
    levelRecords,
    campaignFilter,
    views,
    showViews,
    showSummary,
    previousPeriod,
    previousRecords,
    kpis,
    formatCurrency,
  };
}
