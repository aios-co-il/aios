/**
 * Dual-mode Calendar API.
 * Supports both Direct Google Calendar and Unified.to proxy modes.
 * The mode is determined by the `provider` option.
 */
export type { CalendarProvider } from "./calendarApi/calendarTransport";
export {
  addCalendarEvent,
  deleteCalendarEvent,
  getCalendarEvents,
  updateCalendarEvent,
} from "./calendarApi/calendarEvents";
export {
  checkCalendarConnection,
  disconnectDirectGoogleCalendar,
  getStoredCalendarProvider,
  initDirectGoogleAuth,
  startCalendarOAuth,
} from "./calendarApi/calendarConnection";
export {
  syncTaskCalendarEvent,
  syncTasksToCalendar,
} from "./calendarApi/taskCalendarSync";
