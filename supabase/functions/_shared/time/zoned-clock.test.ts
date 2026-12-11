import { assertStrictEquals } from "jsr:@std/assert@1";
import { timeZoneOffsetMs, zonedClock } from "./zoned-clock.ts";

Deno.test("zonedClock reads midnight in Israel as hour 0", () => {
  const clock = zonedClock(new Date("2026-12-10T22:00:00Z"));
  assertStrictEquals(clock.day, 11);
  assertStrictEquals(clock.hour, 0);
  assertStrictEquals(clock.minute, 0);
});

Deno.test("timeZoneOffsetMs follows Israel summer and winter time", () => {
  const hour = 60 * 60 * 1000;
  assertStrictEquals(
    timeZoneOffsetMs(new Date("2026-07-01T12:00:00.750Z"), "Asia/Jerusalem"),
    3 * hour,
  );
  assertStrictEquals(
    timeZoneOffsetMs(new Date("2026-12-01T12:00:00Z"), "Asia/Jerusalem"),
    2 * hour,
  );
  assertStrictEquals(timeZoneOffsetMs(new Date(0), "UTC"), 0);
});
