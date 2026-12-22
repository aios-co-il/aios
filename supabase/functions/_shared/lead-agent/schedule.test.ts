import { assertEquals } from "jsr:@std/assert@1";
import {
  dueFollowUp,
  isBookingSettled,
  isSendingHour,
  meetingDay,
  reminderDates,
} from "./schedule.ts";

const HOUR = 60 * 60_000;

/** 2026-12-20 is a Sunday; Israel is at +02:00 in December. */
function at(day: number, time: string): number {
  return Date.parse(`2026-12-${day}T${time}:00+02:00`);
}

Deno.test("isSendingHour keeps nights and Shabbat quiet", () => {
  const cases: Array<[number, string, boolean]> = [
    [20, "08:29", false],
    [20, "08:30", true],
    [24, "19:59", true],
    [24, "20:00", false],
    [25, "13:59", true],
    [25, "14:00", false],
    [26, "11:00", false],
  ];
  assertEquals(
    cases.map(([day, time]) => isSendingHour(at(day, time))),
    cases.map(([, , expected]) => expected),
  );
});

Deno.test("dueFollowUp", async (t) => {
  const all = ["a", "b", "c"];
  const cases: Array<
    [string, Array<string | null>, [number, number, number], number | null]
  > = [
    // [hours since the first message, hours since the last one, steps done]
    ["nothing before an hour", all, [0.9, 0.9, 0], null],
    ["the first after an hour", all, [1, 1, 0], 1],
    ["the first only once", all, [5, 4, 1], null],
    ["the second after a day", all, [24, 23, 1], 2],
    ["the third after three days", all, [72, 48, 2], 3],
    ["only the latest when two came due", all, [33, 33, 0], 2],
    ["not right after one that was held", all, [24, 11, 1], null],
    ["nothing after the last", all, [80, 8, 3], null],
    ["not more than two days late", all, [121, 90, 2], null],
    ["an empty text is skipped", [null, "b", "c"], [5, 5, 0], null],
    [
      "the first still goes out late when the second is empty",
      ["a", null, "c"],
      [30, 30, 0],
      1,
    ],
  ];
  for (const [name, texts, [first, last, done], expected] of cases) {
    await t.step(name, () => {
      const now = at(22, "10:00");
      const lead = {
        done,
        firstSentAt: now - first * HOUR,
        lastSentAt: now - last * HOUR,
      };
      assertEquals(dueFollowUp(texts, lead, now), expected);
    });
  }
});

Deno.test("a Sunday meeting is reminded of on Friday", () => {
  assertEquals(reminderDates(at(22, "10:00")), ["2026-12-23"]);
  assertEquals(reminderDates(at(25, "10:00")), ["2026-12-26", "2026-12-27"]);
  assertEquals(
    meetingDay("2026-12-23", at(22, "10:00")),
    "מחר, יום רביעי 23.12",
  );
  assertEquals(meetingDay("2026-12-27", at(25, "10:00")), "ביום ראשון 27.12");
});

Deno.test("a meeting set less than three hours ago waits", () => {
  const now = at(22, "10:00");
  function minutesAgo(minutes: number) {
    return new Date(now - minutes * 60_000).toISOString();
  }
  assertEquals(isBookingSettled(minutesAgo(179), now), false);
  assertEquals(isBookingSettled(minutesAgo(180), now), true);
  assertEquals(isBookingSettled(null, now), true);
});
