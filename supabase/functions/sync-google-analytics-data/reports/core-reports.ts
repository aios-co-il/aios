import {
  channelGroupRequest,
  dailyRequest,
  dailySourceRequest,
  pagesRequest,
  trafficSourceRequest,
} from "./core-requests.ts";
import type { DateRange } from "./date-range.ts";
import { type GaReport, runReport } from "./run-report.ts";

/** The reports a sync cannot do without. */
export type CoreReports = {
  traffic: GaReport;
  daily: GaReport;
  dailySource: GaReport;
  channelGroup: GaReport;
  pages: GaReport;
};

/**
 * Runs the core reports one after another. An error on any of them except
 * channel groups fails the sync; the traffic report fails it before the
 * others run.
 */
export async function fetchCoreReports(
  propertyId: string,
  accessToken: string,
  range: DateRange,
): Promise<CoreReports> {
  const traffic = await runReport(
    propertyId,
    accessToken,
    trafficSourceRequest(range),
  );
  throwOnError(traffic);
  const daily = await runReport(propertyId, accessToken, dailyRequest(range));
  const dailySource = await runReport(
    propertyId,
    accessToken,
    dailySourceRequest(range),
  );
  const channelGroup = await runReport(
    propertyId,
    accessToken,
    channelGroupRequest(range),
  );
  const pages = await runReport(propertyId, accessToken, pagesRequest(range));

  throwOnError(daily);
  throwOnError(dailySource);
  throwOnError(pages);
  return { traffic, daily, dailySource, channelGroup, pages };
}

/** Fails the sync with GA's message when the report answered an error. */
function throwOnError(report: GaReport): void {
  if (report.error) {
    throw new Error(report.error.message);
  }
}
