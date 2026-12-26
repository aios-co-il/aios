import { assertEquals } from "jsr:@std/assert@1";
import { fitContent } from "./daily-memory.ts";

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
