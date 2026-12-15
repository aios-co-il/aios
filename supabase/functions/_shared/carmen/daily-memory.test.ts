import { assertEquals } from "jsr:@std/assert@1";
import { dailyItems, fitContent } from "./daily-memory.ts";

Deno.test("fitContent keeps whole lines under the table's limit", () => {
  const short = "שורה אחת";
  assertEquals(fitContent(`  ${short}  `), short);
  const long = Array.from(
    { length: 80 },
    (_, i) => `שורה ${i} ${"x".repeat(20)}`,
  ).join("\n");
  const fitted = fitContent(long);
  assertEquals(fitted.length <= 1000, true);
  assertEquals(fitted.endsWith("\n…"), true);
  assertEquals(long.startsWith(fitted.slice(0, -2)), true);
});

Deno.test("dailyItems keeps the daily keys, newest first", () => {
  const item = (key: string, updated_at: string) => ({
    scope: "short" as const,
    key,
    content: key,
    source_label: "כרמן",
    updated_at,
  });
  assertEquals(
    dailyItems([
      item("daily.pulse", "2026-12-10T05:00:00Z"),
      item("prefs.format", "2026-12-10T07:00:00Z"),
      item("daily.morning-brief", "2026-12-10T06:00:00Z"),
    ]).map((entry) => entry.key),
    ["daily.morning-brief", "daily.pulse"],
  );
});
