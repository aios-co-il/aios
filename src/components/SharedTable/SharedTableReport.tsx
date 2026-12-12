import { useState } from "react";
import { SharedDataReport } from "./SharedDataReport";
import { SharedSeoReport } from "./SharedSeoReport";
import {
  InvalidLink,
  LoadingReport,
  RangeRefusedReport,
} from "./table-report/ReportStates";
import {
  type SharedDateSelection,
  useSharedTableData,
} from "./useSharedTableData";

type Props = {
  shareToken: string;
  /** The window the report opens on; the viewer can change it. */
  initialDateFilter?: string;
  /** The window, when the host holds it: the client card's live view and its send capture. */
  dates?: SharedDateSelection;
  onDatesChange?: (dates: SharedDateSelection) => void;
  /**
   * The summary the client card photographs on send: no controls, and a
   * `data-snapshot-end` marker after the summary tables.
   */
  summaryOnly?: boolean;
};

/**
 * A single report as its share link shows it, with the internal report's
 * tables. It takes the token as a prop so the client card can embed it too.
 */
export function SharedTableReport({
  shareToken,
  initialDateFilter = "last_7_days",
  dates: hostDates,
  onDatesChange,
  summaryOnly = false,
}: Props) {
  const [ownDates, setOwnDates] = useState<SharedDateSelection>({
    filter: initialDateFilter,
  });
  const dates = hostDates ?? ownDates;
  const setDates = onDatesChange ?? setOwnDates;
  const {
    data,
    isLoading,
    isFetching,
    error,
    rangeRefused,
    lastTable,
    gscLoading,
  } = useSharedTableData(shareToken, dates);

  if (isLoading) {
    return <LoadingReport />;
  }
  if (rangeRefused && lastTable) {
    return (
      <RangeRefusedReport
        table={lastTable}
        dates={summaryOnly ? null : { value: dates, onChange: setDates }}
      />
    );
  }
  if (error || data?.error) {
    return <InvalidLink detail={error instanceof Error ? error.message : ""} />;
  }
  if (!data?.table) {
    return null;
  }
  if (data.table.integration_type === "ahrefs") {
    return (
      <SharedSeoReport
        data={data}
        table={data.table}
        gscLoading={gscLoading}
        ready={!isFetching && !gscLoading}
        summaryOnly={summaryOnly}
      />
    );
  }
  return (
    <SharedDataReport
      shareToken={shareToken}
      data={data}
      table={data.table}
      dates={dates}
      onDatesChange={setDates}
      ready={!isFetching}
      summaryOnly={summaryOnly}
    />
  );
}
