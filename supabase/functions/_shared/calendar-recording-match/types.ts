/** Shapes shared by the calendar recording matcher. */

export interface CalendarEventLike {
  id?: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  hangoutLink?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  attendees?: Array<{ email?: string; responseStatus?: string }>;
  conferenceData?: {
    entryPoints?: Array<{ uri?: string }>;
  };
}

export interface CalendarClient {
  id: string;
  name: string;
  email?: string | null;
}

export interface CalendarRecording {
  id: string;
  tenant_id: string;
  meeting_id?: string | null;
  meeting_topic?: string | null;
  topic_set_manually?: boolean;
  source?: string | null;
  /** The link the meeting bot joined; unset until it is looked up. */
  meeting_url?: string | null;
  start_time: string | null;
  duration?: number | null;
  host_email?: string | null;
  client_id?: string | null;
  calendar_event_id?: string | null;
  /** Who a person filed the meeting under; null or "auto" when nobody chose. */
  summary_scope?: string | null;
}

export interface CalendarRecordingMatch {
  eventId: string;
  eventTitle: string;
  eventStart: string;
  clientId: string | null;
  clientName: string | null;
  startDeltaMinutes: number;
  participantEmails: Array<string>;
  meetingTopic: string;
}

export interface CalendarMatchContext {
  events: Array<CalendarEventLike>;
  clients: Array<CalendarClient>;
}
