import { useMemo } from "react";
import { type DateRange } from "./DateRangeFilter";
import {
  useComparisonSessions,
  useSessions,
} from "./dashboard/queries/sessions";
import { useTopPages } from "./dashboard/queries/topPages";
import { useEventTotals } from "./dashboard/queries/events";
import { summarizeComparison, summarizeSessions } from "./dashboard/summarize";
import { SummaryCards } from "./dashboard/sections/SummaryCards";
import { SessionsChartCard } from "./dashboard/sections/SessionsChartCard";
import { TrafficSourcesCard } from "./dashboard/sections/TrafficSourcesCard";
import { DevicesCard } from "./dashboard/sections/DevicesCard";
import { TopPagesCard } from "./dashboard/sections/TopPagesCard";
import { BrowsersCard } from "./dashboard/sections/BrowsersCard";
import { EventsCard } from "./dashboard/sections/EventsCard";
import { EmptyState } from "./dashboard/sections/EmptyState";

interface AnalyticsDashboardProps {
  tenantId: string | null;
  clientId?: string;
  dateRange: DateRange;
  comparisonRange?: DateRange;
  compareEnabled: boolean;
}

/** Site analytics for a tenant (or one client's site) over a date range. */
export function AnalyticsDashboard({
  tenantId,
  clientId,
  dateRange,
  comparisonRange,
  compareEnabled,
}: AnalyticsDashboardProps) {
  const { data: sessionsData, isLoading } = useSessions(
    tenantId,
    clientId,
    dateRange,
  );
  const { data: comparisonSessionsData } = useComparisonSessions(
    tenantId,
    clientId,
    comparisonRange,
  );
  const { data: topPages = [] } = useTopPages(tenantId, clientId, dateRange);
  const { data: eventsData = [] } = useEventTotals(
    tenantId,
    clientId,
    dateRange,
  );

  const processedData = useMemo(
    () => summarizeSessions(sessionsData, dateRange),
    [sessionsData, dateRange],
  );
  const comparisonData = useMemo(
    () => summarizeComparison(comparisonSessionsData),
    [comparisonSessionsData],
  );

  if (isLoading) {
    return <div className="text-center py-8">טוען נתונים...</div>;
  }

  if (!processedData || processedData.totalSessions === 0) {
    return <EmptyState />;
  }

  return (
    <div className="space-y-6" dir="rtl">
      <SummaryCards
        summary={processedData}
        comparison={comparisonData}
        compareEnabled={compareEnabled}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <SessionsChartCard data={processedData.sessionsChart} />
        <TrafficSourcesCard sources={processedData.trafficSources} />
      </div>

      {/* Second Row - Devices first in RTL */}
      <div className="grid gap-4 md:grid-cols-3">
        <DevicesCard devices={processedData.devices} />
        <TopPagesCard pages={topPages} />
      </div>

      <BrowsersCard browsers={processedData.browsers} />
      <EventsCard events={eventsData} />
    </div>
  );
}
