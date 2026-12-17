import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import {
  clientTimelineRangeValid,
  isStrictClientTimelineDate,
  parseClientTimelineDateArg,
} from "./client-timeline-date.ts";

describe("client timeline dates", () => {
  it("accepts strict ISO calendar dates", () => {
    assertEquals(isStrictClientTimelineDate("2026-09-01"), true);
    assertEquals(isStrictClientTimelineDate("2026-02-30"), false);
    assertEquals(isStrictClientTimelineDate("01/02/2026"), false);
    assertEquals(isStrictClientTimelineDate("0000-01-01"), false);
  });

  it("clears null, empty and whitespace", () => {
    assertEquals(parseClientTimelineDateArg(null, "end_date"), null);
    assertEquals(parseClientTimelineDateArg("", "end_date"), null);
    assertEquals(parseClientTimelineDateArg("   ", "start_date"), null);
    assertEquals(
      parseClientTimelineDateArg(undefined, "start_date"),
      undefined,
    );
  });

  it("rejects ambiguous or non-ISO strings", () => {
    assertThrows(
      () => parseClientTimelineDateArg("01/02/2026", "start_date"),
      Error,
      "YYYY-MM-DD",
    );
    assertThrows(
      () => parseClientTimelineDateArg("next week", "end_date"),
      Error,
      "YYYY-MM-DD",
    );
  });

  it("compares end against start", () => {
    assertEquals(clientTimelineRangeValid("2026-01-01", "2026-01-31"), true);
    assertEquals(clientTimelineRangeValid("2026-02-01", "2026-01-31"), false);
    assertEquals(clientTimelineRangeValid(null, "2026-01-31"), true);
  });
});
