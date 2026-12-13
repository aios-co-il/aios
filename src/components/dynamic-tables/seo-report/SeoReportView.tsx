import { OrganicKeywordsTable } from "./OrganicKeywordsTable";
import { ReportHtmlFallback } from "./ReportHtmlFallback";
import { SeoReportHeader } from "./SeoReportHeader";
import { SnapshotMetricsGrid } from "./SnapshotMetricsGrid";
import { TrafficHistoryChart } from "./TrafficHistoryChart";
import type { SeoReportDialogState } from "./useSeoReportDialog";

/** The latest report of the chosen domain: numbers, chart, keywords, HTML. */
export function SeoReportView({ state }: { state: SeoReportDialogState }) {
  const { sections, reportData } = state;
  return (
    <>
      <SeoReportHeader state={state} />
      {sections.snapshotMetrics.length > 0 && (
        <SnapshotMetricsGrid metrics={sections.snapshotMetrics} />
      )}
      {sections.chartData.length > 0 && (
        <TrafficHistoryChart data={sections.chartData} />
      )}
      {sections.organicKeywords.length > 0 && (
        <OrganicKeywordsTable keywords={sections.organicKeywords} />
      )}
      {reportData?.html && <ReportHtmlFallback html={reportData.html} />}
    </>
  );
}
