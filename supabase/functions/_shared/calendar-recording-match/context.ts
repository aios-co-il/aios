/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase Edge client is dynamically imported. */
import { fetchEventsForToken } from "./fetch-events.ts";
import { refreshCalendarToken } from "./refresh-token.ts";
import { calendarTokenCandidates } from "./token-candidates.ts";
import type {
  CalendarClient,
  CalendarEventLike,
  CalendarMatchContext,
} from "./types.ts";

/** The tenant's clients and the calendar events its users' tokens can see. */
// deno-lint-ignore no-explicit-any
export async function loadCalendarMatchContext(
  admin: any,
  opts: {
    tenantId: string;
    timeMin: string;
    timeMax: string;
    preferredUserId?: string | null;
    hostEmail?: string | null;
  },
): Promise<CalendarMatchContext> {
  try {
    const [{ data: clients }, tokens] = await Promise.all([
      admin
        .from("clients")
        .select("id, name, email")
        .eq("tenant_id", opts.tenantId),
      calendarTokenCandidates(admin, opts),
    ]);

    const allEvents: Array<CalendarEventLike> = [];
    for (const token of tokens) {
      const accessToken = await refreshCalendarToken(admin, token);
      if (!accessToken) {
        continue;
      }
      try {
        allEvents.push(
          ...(await fetchEventsForToken(
            accessToken,
            opts.timeMin,
            opts.timeMax,
          )),
        );
      } catch (error) {
        console.warn(
          "[calendar-recording-match] calendar fetch failed",
          token.user_id,
          error,
        );
      }
    }

    const eventMap = new Map<string, CalendarEventLike>();
    for (const event of allEvents) {
      if (event.id) {
        eventMap.set(event.id, event);
      }
    }
    return {
      events: [...eventMap.values()],
      clients: (clients || []) as Array<CalendarClient>,
    };
  } catch (error) {
    console.warn("[calendar-recording-match] context load failed", error);
    return { events: [], clients: [] };
  }
}
