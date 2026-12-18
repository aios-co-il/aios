import { assertEquals } from "jsr:@std/assert@1";

import { taskEvent } from "./task-event.ts";

const TASK = {
  id: "task-1",
  title: "פגישה",
  due_date: "2026-12-14",
  due_time: "09:30:00",
  duration_minutes: 45,
  google_calendar_event_id: null,
};

Deno.test("the event keeps the task's Israel wall-clock time", () => {
  const event = taskEvent(TASK);

  assertEquals(event.start, {
    dateTime: "2026-12-14T09:30:00",
    timeZone: "Asia/Jerusalem",
  });
  assertEquals(event.end, {
    dateTime: "2026-12-14T10:15:00",
    timeZone: "Asia/Jerusalem",
  });
});

Deno.test(
  "an event without a length lasts 30 minutes, past midnight too",
  () => {
    const event = taskEvent({
      ...TASK,
      due_time: "23:45:00",
      duration_minutes: null,
    });

    assertEquals(event.end.dateTime, "2026-12-15T00:15:00");
  },
);
