/** A timed Google or Microsoft calendar event shown on the board's grid. */
export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  colorId?: string;
  calendarId?: string;
}
