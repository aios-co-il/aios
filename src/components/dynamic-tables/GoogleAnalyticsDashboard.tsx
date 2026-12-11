import { useEffect, useMemo, useState } from "react";
import { Globe } from "lucide-react";
import type { AnalyticsReportMode } from "@/lib/analyticsReportMode";
import { GaChannelBreakdown } from "./GaReport/GaChannelBreakdown";
import { GaDailyTrendChart } from "./GaReport/GaDailyTrendChart";
import { GaDateFilters, type GaCustomRange } from "./GaReport/GaDateFilters";
import { GaKpiStrip } from "./GaReport/GaKpiStrip";
import { GaPhoneCallsCard } from "./GaReport/GaPhoneCallsCard";
import { GaReportModeToggle } from "./GaReport/GaReportModeToggle";
import { GaSourcesBarChart } from "./GaReport/GaSourcesBarChart";
import { GaSourcesPie } from "./GaReport/GaSourcesPie";
import { GaSourcesTable } from "./GaReport/GaSourcesTable";
import { GaTopPagesTable } from "./GaReport/GaTopPagesTable";
import { buildGaDashboardData } from "./GaReport/gaDashboardData";
import {
  mapExternalGaPreset,
  type GaDatePreset,
} from "./GaReport/gaDatePreset";
import { resolveGaRange } from "./GaReport/gaRange";
import {
  formatGaCurrency,
  formatGaNumber,
  previousGaRange,
  type GaRecord,
} from "./GaReport/gaRecord";
import { useGaReportMode } from "./GaReport/useGaReportMode";

interface GoogleAnalyticsDashboardProps {
  records: Array<GaRecord>;
  externalDateFilter?: string;
  externalCustomDateRange?: { from: Date | undefined; to: Date | undefined };
  tableId?: string;
  /** Extra GA table ids to keep in sync when the mode toggle is changed. */
  relatedTableIds?: Array<string>;
  dashboardId?: string;
  defaultReportMode?: AnalyticsReportMode;
}

/**
 * The Analytics report: period filters, ecommerce/leads mode, KPIs,
 * organic/paid breakdown, phone calls, source charts and tables, top pages.
 */
export function GoogleAnalyticsDashboard({
  records,
  externalDateFilter,
  externalCustomDateRange,
  tableId,
  relatedTableIds,
  dashboardId,
  defaultReportMode,
}: GoogleAnalyticsDashboardProps) {
  const usesExternalFilter = typeof externalDateFilter === "string";
  const [datePreset, setDatePreset] = useState<GaDatePreset>(
    mapExternalGaPreset(externalDateFilter),
  );
  const [customDateRange, setCustomDateRange] = useState<GaCustomRange>({
    from: undefined,
    to: undefined,
  });
  // Sync with external date filter when it changes
  useEffect(() => {
    if (externalDateFilter) {
      setDatePreset(mapExternalGaPreset(externalDateFilter));
    }
  }, [externalDateFilter]);
  const [showComparison, setShowComparison] = useState(false);
  const { reportMode, changeReportMode } = useGaReportMode({
    defaultReportMode,
    tableId,
    relatedTableIds,
    dashboardId,
  });
  const [calendarOpen, setCalendarOpen] = useState(false);

  const currentRange = resolveGaRange(datePreset, {
    usesExternalFilter,
    external: externalCustomDateRange,
    own: customDateRange,
  });
  const previousRange = previousGaRange(currentRange);
  const data = useMemo(
    () =>
      buildGaDashboardData({
        records,
        currentRange,
        previousRange,
        showComparison,
        datePreset,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the range dates, as before the split
    [
      records,
      currentRange.start,
      currentRange.end,
      previousRange.start,
      previousRange.end,
      showComparison,
      datePreset,
    ],
  );

  if (records.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <Globe className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p>
          אין נתונים להצגה. לחץ על "סנכרון" כדי למשוך נתונים מ-Google Analytics.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6" dir="rtl">
      <GaDateFilters
        usesExternalFilter={usesExternalFilter}
        datePreset={datePreset}
        onDatePresetChange={setDatePreset}
        customDateRange={customDateRange}
        onCustomDateRangeChange={setCustomDateRange}
        showComparison={showComparison}
        onShowComparisonChange={setShowComparison}
        previousRange={previousRange}
        calendarOpen={calendarOpen}
        onCalendarOpenChange={setCalendarOpen}
      />
      <GaReportModeToggle reportMode={reportMode} onChange={changeReportMode} />
      <GaKpiStrip
        totals={data.totals}
        previous={data.prevTotals}
        reportMode={reportMode}
        formatNumber={formatGaNumber}
        formatCurrency={formatGaCurrency}
      />
      <GaChannelBreakdown
        breakdown={data.trafficBreakdown}
        formatNumber={formatGaNumber}
      />
      {data.phoneCallEvents.length > 0 && (
        <GaPhoneCallsCard events={data.phoneCallEvents} />
      )}
      <div className="grid lg:grid-cols-2 gap-6">
        <GaSourcesPie sources={data.trafficSources} />
        <GaDailyTrendChart dailyData={data.dailyData} reportMode={reportMode} />
      </div>
      <GaSourcesBarChart
        sources={data.trafficSources}
        reportMode={reportMode}
      />
      <GaSourcesTable sources={data.trafficSources} reportMode={reportMode} />
      {data.topPages.length > 0 && <GaTopPagesTable pages={data.topPages} />}
    </div>
  );
}
