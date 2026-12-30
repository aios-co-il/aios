import { assertEquals } from "jsr:@std/assert@1";
import { zonedToUtc } from "./zoned-to-utc.ts";

Deno.test("Israel winter time is two hours ahead of UTC", () => {
  assertEquals(
    zonedToUtc("2026-12-06 10:54:00.123456", "Asia/Jerusalem"),
    "2026-12-06T08:54:00.000Z",
  );
});

Deno.test("Israel summer time is three hours ahead of UTC", () => {
  assertEquals(
    zonedToUtc("2026-07-01 10:00:00", "Asia/Jerusalem"),
    "2026-07-01T07:00:00.000Z",
  );
});

Deno.test("an unreadable time gives null", () => {
  assertEquals(zonedToUtc("yesterday", "Asia/Jerusalem"), null);
});
