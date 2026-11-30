import { useMemo, useState } from "react";
import { useContinentsReportView } from "@/components/dynamic-tables/CampaignContinents/useContinentsReportView";
import { useAdsLevelRecords } from "@/components/reports/AdsCampaignFilter/useAdsLevelRecords";
import type { AdsEntityLevel } from "@/lib/adsEntityLevel";
import type { SharedTableInfo, SharedTablePayload } from "./publicTableApi";
import { SharedAdsSummary } from "./SharedAdsSummary";
import { SharedAnalyticsDaily } from "./SharedAnalyticsDaily";
import {
  PreviousPeriodFailed,
  SharedAdsOtherView,
  SharedReportFooter,
} from "./SharedDataReportParts";
import { makeFormatCurrency } from "./sharedFormat";
import { SharedGenericTable } from "./SharedGenericTable";
import { isAdsPlatform, isAnalyticsPlatform } from "./sharedIntegrationReport";
import { SharedKpiCards } from "./SharedKpiCards";
import { SharedReportHeader } from "./SharedReportHeader";
import { useSharedKpiSummary } from "./useSharedKpiSummary";
import { useSharedPreviousPeriod } from "./useSharedPreviousPeriod";
import type { SharedDateSelection } from "./useSharedTableData";

type Props = {
  shareToken: string;
  data: SharedTablePayload;
  table: SharedTableInfo;
  dates: SharedDateSelection;
  onDatesChange: (dates: SharedDateSelection) => void;
  /** The period's records have loaded (not refetching another window). */
  ready: boolean;
  /** The send capture's summary: no controls and no other views. */
  summaryOnly: boolean;
};

/**
 * An ads, analytics or plain table share: the internal report's header, goal
 * tables and previous-period comparison, with the share's KPI cards.
 */
export function SharedDataReport({
  shareToken,
  data,
  table,
  dates,
  onDatesChange,
  ready,
  summaryOnly,
}: Props) {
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

  return (
    <div
      className="min-h-screen bg-background"
      dir="rtl"
      data-snapshot-ready={ready ? "true" : "false"}
    >
      <div className="w-full max-w-7xl mx-auto p-4 md:p-6 space-y-6">
        <SharedReportHeader
          table={table}
          adAccountLinks={data.ad_account_links}
          dates={summaryOnly ? null : { value: dates, onChange: onDatesChange }}
          views={
            showViews
              ? {
                  value: views.view,
                  onChange: views.setView,
                  hasContinents: views.hasContinentsTab,
                }
              : null
          }
          comparison={
            showViews && showSummary
              ? {
                  on: comparePrevious,
                  onChange: setComparePrevious,
                  period: previousPeriod,
                }
              : null
          }
        />
        {previousPeriod.failed && <PreviousPeriodFailed />}
        {showViews && (
          <SharedAdsOtherView
            view={views.view}
            hasContinents={views.hasContinentsTab}
            shareToken={shareToken}
            table={table}
            records={allRecords}
          />
        )}
        {showSummary && (isAds || isAnalytics) && kpis.summary && (
          <SharedKpiCards
            summary={kpis.summary}
            isAds={isAds}
            isAnalytics={isAnalytics}
            isGoogleAds={integrationType === "google_ads"}
            leadsOnly={kpis.leadsOnly}
            formatCurrency={formatCurrency}
          />
        )}
        {isAds && showSummary && (
          <SharedAdsSummary
            shareToken={shareToken}
            table={table}
            allRecords={allRecords}
            levelRecords={levelRecords}
            previousRecords={previousRecords}
            level={level}
            onLevelChange={setLevel}
            campaignFilter={campaignFilter}
            summaryOnly={summaryOnly}
          />
        )}
        {isAnalytics && levelRecords.length > 0 && (
          <SharedAnalyticsDaily
            records={levelRecords}
            formatCurrency={formatCurrency}
          />
        )}
        {!isAds && !isAnalytics && (
          <SharedGenericTable fields={data.fields} records={levelRecords} />
        )}
        {summaryOnly && <div data-snapshot-end="true" aria-hidden="true" />}
        <SharedReportFooter rows={levelRecords.length} table={table} />
      </div>
    </div>
  );
}
