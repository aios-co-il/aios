// Match a recording to a Google Calendar Zoom event by time, then use the
// event's title as the recording name and (when unambiguous) assign its client.
//
// This is deliberately deterministic: calendar + time + an explicit client
// name is strong enough for auto-assignment without asking an LLM.
// Moved to calendar-recording-match/; this path stays for its importers.
export type {
  CalendarClient,
  CalendarEventLike,
  CalendarMatchContext,
  CalendarRecording,
  CalendarRecordingMatch,
} from "./calendar-recording-match/types.ts";
export {
  isZoomCalendarEvent,
  matchClientFromCalendarTitle,
  normalizeCalendarMatchText,
} from "./calendar-recording-match/match-text.ts";
export { withBotMeetingUrls } from "./calendar-recording-match/bot-meeting-url.ts";
export { chooseCalendarRecordingMatch } from "./calendar-recording-match/choose-match.ts";
export { loadCalendarMatchContext } from "./calendar-recording-match/context.ts";
export { enrichRecordingFromCalendar } from "./calendar-recording-match/enrich.ts";
