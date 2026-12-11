import { eventSourcesRequest } from "../event-sources.ts";
import type { DateRange } from "./date-range.ts";
import { type GaReport, postReport } from "./run-report.ts";

/** The event reports; each is empty when GA could not answer it. */
export type EventReports = {
  events: GaReport;
  aggregateEvents: GaReport;
  eventSources: GaReport;
};

/**
 * Runs the three event reports together: totals by day (for phone call
 * tracking), totals by event name, and events by day and source / medium.
 * Errors are logged and leave that report empty; they never fail the sync.
 */
export async function fetchEventReports(
  propertyId: string,
  accessToken: string,
  range: DateRange,
): Promise<EventReports> {
  let events: GaReport = { rows: [] };
  let aggregateEvents: GaReport = { rows: [] };
  let eventSources: GaReport = { rows: [] };
  try {
    const [eventsResponse, aggregateEventsResponse, eventSourcesResponse] =
      await Promise.all([
        postReport(propertyId, accessToken, eventsRequest(range)),
        postReport(propertyId, accessToken, aggregateEventsRequest(range)),
        postReport(
          propertyId,
          accessToken,
          eventSourcesRequest(range.startDate, range.endDate),
        ),
      ]);
    // Read one by one: a report read before a failing one keeps its rows.
    events = await eventsResponse.json();
    aggregateEvents = await aggregateEventsResponse.json();
    eventSources = await eventSourcesResponse.json();
    if (eventSources.error) {
      console.error("Event sources report error:", eventSources.error);
      eventSources = { rows: [] };
    }
    if (events.error) {
      console.error("Events report error:", events.error);
      events = { rows: [] };
    }
    if (aggregateEvents.error) {
      console.error("Aggregate events report error:", aggregateEvents.error);
      aggregateEvents = { rows: [] };
    }
  } catch (e) {
    console.error("Events report fetch error:", e);
  }
  return { events, aggregateEvents, eventSources };
}

/** REPORT 6: event totals by day. */
function eventsRequest(range: DateRange) {
  return {
    dateRanges: [range],
    dimensions: [{ name: "date" }, { name: "eventName" }],
    metrics: [{ name: "eventCount" }, { name: "keyEvents" }],
    orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
    limit: 5000,
  };
}

/** REPORT 7: key events by event name, with no date dimension for accurate totals. */
function aggregateEventsRequest(range: DateRange) {
  return {
    dateRanges: [range],
    dimensions: [{ name: "eventName" }],
    metrics: [{ name: "eventCount" }, { name: "keyEvents" }],
    orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
    limit: 500,
  };
}
