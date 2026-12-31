import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { israelClock } from "./israel-clock.ts";

describe("the present time in the prompts", () => {
  it("states winter's and summer's gap from UTC", () => {
    assertEquals(
      israelClock(new Date("2026-12-31T15:56:10Z")),
      "17:56 (באותו רגע ב-UTC: 2026-12-31T15:56Z. שעון ישראל היום הוא UTC+2)",
    );
    assertEquals(
      israelClock(new Date("2026-07-01T15:56:10Z")),
      "18:56 (באותו רגע ב-UTC: 2026-07-01T15:56Z. שעון ישראל היום הוא UTC+3)",
    );
  });
});
