import { useState } from "react";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { addDays, endOfDay, format } from "date-fns";
import { toast } from "sonner";

import {
  checkCalendarConnection,
  getStoredCalendarProvider,
  startCalendarOAuth,
} from "@/lib/calendarApi";

import type { BoardDateRange } from "./boardDates";
import type { CalendarEvent } from "./boardTypes";
import type { ViewMode } from "./viewMode";

/**
 * Loads the user's calendar events for the visible range and the calendar
 * connection status, and connects a calendar on request.
 */
export function useBoardCalendar(
  tenantId: string | null | undefined,
  userId: string | undefined,
  viewMode: ViewMode,
  dateRange: BoardDateRange,
) {
  const queryClient = useQueryClient();

  const { data: calendarEvents = [] } = useQuery({
    queryKey: [
      "calendar-events-weekly",
      format(dateRange.start, "yyyy-MM-dd"),
      format(dateRange.end, "yyyy-MM-dd"),
      tenantId,
    ],
    queryFn:
      userId && tenantId && viewMode !== "monthly" && viewMode !== "chat"
        ? () => fetchTimedCalendarEvents(tenantId, dateRange)
        : skipToken,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  const calendarProvider = getStoredCalendarProvider();
  const { data: calendarStatus } = useQuery({
    queryKey: ["calendar-status", tenantId, calendarProvider],
    queryFn:
      tenantId && viewMode !== "chat"
        ? () =>
            checkCalendarConnection({
              tenantId,
              provider: calendarProvider,
            })
        : skipToken,
    staleTime: 1000 * 60,
  });
  const calendarConnected = Boolean(calendarStatus?.connected);
  const [connectingCalendar, setConnectingCalendar] = useState(false);

  /** Connects the user's calendar, then reloads its status and events. */
  async function handleConnectCalendar() {
    if (!tenantId || connectingCalendar) {
      return;
    }
    setConnectingCalendar(true);
    try {
      await startCalendarOAuth(tenantId, calendarProvider);
      await queryClient.invalidateQueries({ queryKey: ["calendar-status"] });
      await queryClient.invalidateQueries({
        queryKey: ["calendar-events-weekly"],
      });
      toast.success("היומן חובר");
    } catch (error) {
      console.error("[connectCalendar] failed", error);
      toast.error((error as Error).message || "שגיאה בחיבור ליומן");
    } finally {
      setConnectingCalendar(false);
    }
  }

  return {
    calendarEvents,
    calendarStatus,
    calendarConnected,
    connectingCalendar,
    handleConnectCalendar,
  };
}

/** An event as the calendar proxy returns it. */
interface ProviderEvent {
  id: string;
  summary?: string;
  start?: { dateTime?: string };
  end?: { dateTime?: string };
  colorId?: string;
  calendarId?: string;
}

/**
 * Timed events of the range (all-day events are skipped). A user without a
 * connected calendar gets an empty list.
 */
async function fetchTimedCalendarEvents(
  tenantId: string,
  dateRange: BoardDateRange,
): Promise<Array<CalendarEvent>> {
  try {
    const { getCalendarEvents, getStoredCalendarProvider } =
      await import("@/lib/calendarApi");
    const data = await getCalendarEvents(
      dateRange.start.toISOString(),
      endOfDay(addDays(dateRange.end, 1)).toISOString(),
      { tenantId, provider: getStoredCalendarProvider() },
    );

    // Transform to our CalendarEvent format
    // Only include timed events (with dateTime), skip all-day events (with date only)
    const events = (data?.events || [])
      .filter(
        (event: ProviderEvent) => event.start?.dateTime && event.end?.dateTime,
      )
      .map((event: ProviderEvent) => ({
        id: event.id,
        title: event.summary || "ללא כותרת",
        start: event.start?.dateTime,
        end: event.end?.dateTime,
        colorId: event.colorId,
        calendarId: event.calendarId,
      }));

    return events as Array<CalendarEvent>;
  } catch {
    // User might not have connected calendar - that's ok
    return [];
  }
}
