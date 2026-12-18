import {
  addAdsFigures,
  emptyReportFigures,
  type ReportFigures,
} from "../metrics/reportFigures";

/** Adds the row's figures to its day. */
export function addToDay(
  days: Map<string, ReportFigures>,
  date: string,
  figures: ReportFigures,
) {
  days.set(
    date,
    addAdsFigures(days.get(date) ?? emptyReportFigures(), figures),
  );
}

/** The dated days, oldest first. */
export function datedDays(
  days: Map<string, ReportFigures>,
): Array<{ date: string; figures: ReportFigures }> {
  return [...days]
    .filter(([date]) => date !== "")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, figures]) => ({ date, figures }));
}
