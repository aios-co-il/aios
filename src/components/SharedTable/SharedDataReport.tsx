import type { SharedTableInfo, SharedTablePayload } from "./publicTableApi";
import { SharedAdsSummary } from "./SharedAdsSummary";
import { useSharedDataReport } from "./data-report/useSharedDataReport";
import { SharedAnalyticsDaily } from "./SharedAnalyticsDaily";
import {
  PreviousPeriodFailed,
  SharedAdsOtherView,
  SharedReportFooter,
} from "./SharedDataReportParts";
import { SharedGenericTable } from "./SharedGenericTable";
import { SharedKpiCards } from "./SharedKpiCards";
import { SharedReportHeader } from "./SharedReportHeader";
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
  const {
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
  } = useSharedDataReport({
    shareToken,
    data,
    table,
    dates,
    ready,
    summaryOnly,
  });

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
