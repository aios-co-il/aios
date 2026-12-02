import { assert, assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { stub } from "jsr:@std/testing@1/mock";
import { tryCreateCalendarEventForTask } from "./task-calendar.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

describe("task calendar durations", () => {
  for (const duration of [0, null, 15]) {
    it(`uses ${duration ?? "the default"} minutes in the calendar payload`, async () => {
      const fixture = executorClient([
        { id: "profile" },
        {
          access_token: "test-token",
          refresh_token: "unused",
          expires_at: "2099-01-01T00:00:00Z",
        },
        null,
      ]);
      const send = stub(globalThis, "fetch", () =>
        Promise.resolve(new Response(JSON.stringify({ id: "event" }))),
      );

      try {
        await tryCreateCalendarEventForTask(
          fixture.context.supabase,
          "task",
          "Task",
          "2098-01-01",
          "10:00",
          duration,
          "campaigner",
        );

        assertEquals(send.calls.length, 1);
        assertEquals(
          String(send.calls[0].args[0]),
          "https://www.googleapis.com/calendar/v3/calendars/primary/events",
        );
        const body = send.calls[0].args[1]?.body;
        assert(typeof body === "string");
        const payload = JSON.parse(body);
        assertEquals(
          new Date(payload.end.dateTime).getTime() -
            new Date(payload.start.dateTime).getTime(),
          (duration ?? 30) * 60_000,
        );
        assertEquals(fixture.calls[2].body, {
          google_calendar_event_id: "event",
        });
      } finally {
        send.restore();
      }
    });
  }
});
