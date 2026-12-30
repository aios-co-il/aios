/** Lists the events that changed in the user's primary Google calendar. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

const BASE_URL =
  "https://www.googleapis.com/calendar/v3/calendars/primary/events";

/** At most this many list requests per sync token, and again for the window. */
const MAX_ATTEMPTS = 20;

/** A Google Calendar event, as far as the sync reads it. */
export type CalendarEvent = {
  id?: string;
  status?: string;
  summary?: unknown;
  start?: { dateTime?: string };
  end?: { dateTime?: string };
};

/** One page of Google's event list. */
type EventPage = {
  items?: Array<CalendarEvent>;
  nextPageToken?: string;
  nextSyncToken?: string;
};

/** The changed events and the token for the next sync, or Google's error. */
export type EventChanges =
  | { ok: true; events: Array<CalendarEvent>; nextSyncToken: string | null }
  | { ok: false; status: number };

/** The list URL: changes since the sync token, else a -7..+60 day window. */
function listUrl(syncToken: string | null, pageToken?: string): string {
  const url = new URL(BASE_URL);
  url.searchParams.set("singleEvents", "true");
  if (syncToken) {
    url.searchParams.set("syncToken", syncToken);
  } else {
    // No sync token yet: bootstrap with a reasonable window so we get a syncToken
    const past = new Date();
    past.setDate(past.getDate() - 7);
    const future = new Date();
    future.setDate(future.getDate() + 60);
    url.searchParams.set("timeMin", past.toISOString());
    url.searchParams.set("timeMax", future.toISOString());
  }
  if (pageToken) {
    url.searchParams.set("pageToken", pageToken);
  }
  return url.toString();
}

/**
 * Every changed event, page by page. An expired sync token (410), or one with
 * more changes than MAX_ATTEMPTS pages, starts over with the window, which
 * ends in a new token; any other error is saved on the token row and returned.
 */
export async function listChangedEvents(
  serviceClient: SupabaseClient,
  userId: string,
  accessToken: string,
  startSyncToken: string | null,
): Promise<EventChanges> {
  let syncToken = startSyncToken;
  let pageToken: string | undefined = undefined;
  const events: Array<CalendarEvent> = [];
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const r: Response = await fetch(listUrl(syncToken, pageToken), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (r.status === 410) {
      console.log("sync token expired, doing full resync");
      syncToken = null;
      pageToken = undefined;
      continue;
    }
    if (!r.ok) {
      const errText = await r.text();
      await serviceClient
        .from("calendar_tokens")
        .update({
          sync_status: "error",
          sync_error: `${r.status}: ${errText.slice(0, 300)}`,
        })
        .eq("user_id", userId);
      return { ok: false, status: r.status };
    }
    const data: EventPage = await r.json();
    if (Array.isArray(data.items)) {
      events.push(...data.items);
    }
    if (data.nextPageToken) {
      pageToken = data.nextPageToken;
      continue;
    }
    return { ok: true, events, nextSyncToken: data.nextSyncToken || null };
  }
  if (!syncToken) {
    console.error("calendar sync: the event window did not end, no sync token");
    return { ok: true, events, nextSyncToken: null };
  }
  console.warn(
    "calendar sync: too many changes, starting over with the window",
  );
  const window = await listChangedEvents(
    serviceClient,
    userId,
    accessToken,
    null,
  );
  return window.ok
    ? { ...window, events: [...events, ...window.events] }
    : window;
}
