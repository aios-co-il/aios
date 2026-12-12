import { format, subDays, differenceInDays } from "date-fns";
import { he } from "date-fns/locale";
import type { DateRange } from "../DateRangeFilter";

type SessionTotals = {
  duration_seconds: number | null;
  page_count: number | null;
  is_bounce: boolean | null;
};

type SessionRow = SessionTotals & {
  started_at: string;
  utm_source: string | null;
  referrer: string | null;
  device_type: string | null;
  browser: string | null;
};

/** Count of rows per key, in first-seen order. */
function countBy<T>(rows: Array<T>, keyOf: (row: T) => string) {
  const counts = new Map<string, number>();
  rows.forEach((row) => {
    const key = keyOf(row);
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  return Array.from(counts.entries()).map(([name, value]) => ({
    name,
    value,
  }));
}

/** Sessions per day of the range, every day present, labelled dd/MM. */
function sessionsChartOf(sessions: Array<SessionRow>, dateRange: DateRange) {
  const daysInRange = differenceInDays(dateRange.end, dateRange.start) + 1;
  const sessionsByDay = new Map<string, number>();
  for (let i = 0; i < daysInRange; i++) {
    const date = format(
      subDays(dateRange.end, daysInRange - 1 - i),
      "yyyy-MM-dd",
    );
    sessionsByDay.set(date, 0);
  }

  sessions.forEach((session) => {
    const date = format(new Date(session.started_at), "yyyy-MM-dd");
    sessionsByDay.set(date, (sessionsByDay.get(date) || 0) + 1);
  });

  return Array.from(sessionsByDay.entries()).map(([date, count]) => ({
    date: format(new Date(date), "dd/MM", { locale: he }),
    sessions: count,
  }));
}

/** Session count, average duration, pages per session and bounce rate. */
function averagesOf(sessions: Array<SessionTotals>) {
  const totalSessions = sessions.length;
  const totalDuration = sessions.reduce(
    (sum, s) => sum + (s.duration_seconds || 0),
    0,
  );
  const totalPages = sessions.reduce((sum, s) => sum + (s.page_count || 0), 0);
  const bounces = sessions.filter((s) => s.is_bounce).length;
  return {
    avgDuration: totalSessions ? Math.round(totalDuration / totalSessions) : 0,
    pagesPerSession: totalSessions ? totalPages / totalSessions : null,
    bounceRate: totalSessions ? Math.round((bounces / totalSessions) * 100) : 0,
    totalSessions,
  };
}

/** What the dashboard shows for the range's sessions, or null before load. */
export function summarizeSessions(
  sessions: Array<SessionRow> | undefined,
  dateRange: DateRange,
) {
  if (!sessions) {
    return null;
  }
  const trafficSources = countBy(
    sessions,
    (session) =>
      session.utm_source ||
      (session.referrer ? new URL(session.referrer).hostname : "ישיר"),
  )
    .sort((a, b) => b.value - a.value)
    .slice(0, 7);
  const browsers = countBy(
    sessions,
    (session) => session.browser || "unknown",
  ).sort((a, b) => b.value - a.value);
  const { pagesPerSession, ...averages } = averagesOf(sessions);
  return {
    sessionsChart: sessionsChartOf(sessions, dateRange),
    trafficSources,
    devices: countBy(sessions, (session) => session.device_type || "unknown"),
    browsers,
    ...averages,
    avgPages: pagesPerSession === null ? "0" : pagesPerSession.toFixed(1),
  };
}

/** The comparison range's averages, or null when it has no sessions. */
export function summarizeComparison(
  sessions: Array<SessionTotals> | undefined,
) {
  if (!sessions || sessions.length === 0) {
    return null;
  }
  const { pagesPerSession, ...averages } = averagesOf(sessions);
  return {
    ...averages,
    avgPages:
      pagesPerSession === null ? 0 : parseFloat(pagesPerSession.toFixed(1)),
  };
}

export type SessionSummary = NonNullable<ReturnType<typeof summarizeSessions>>;
export type ComparisonSummary = NonNullable<
  ReturnType<typeof summarizeComparison>
>;
