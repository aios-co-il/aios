import { assertEquals } from "jsr:@std/assert@1";
import {
  LONG_TRANSCRIPT_THRESHOLD,
  meetingSummarySkipCursorThreshold,
  shouldSkipCursorDispatch,
} from "./long-transcript.ts";

Deno.test(
  "the skip-Cursor default matches the long-transcript chunk threshold",
  () => {
    const previous = Deno.env.get("MEETING_SUMMARY_SKIP_CURSOR_CHARS");
    Deno.env.delete("MEETING_SUMMARY_SKIP_CURSOR_CHARS");
    try {
      assertEquals(
        meetingSummarySkipCursorThreshold(),
        LONG_TRANSCRIPT_THRESHOLD,
      );
    } finally {
      if (previous === undefined) {
        Deno.env.delete("MEETING_SUMMARY_SKIP_CURSOR_CHARS");
      } else {
        Deno.env.set("MEETING_SUMMARY_SKIP_CURSOR_CHARS", previous);
      }
    }
  },
);

Deno.test("MEETING_SUMMARY_SKIP_CURSOR_CHARS overrides the threshold", () => {
  const previous = Deno.env.get("MEETING_SUMMARY_SKIP_CURSOR_CHARS");
  Deno.env.set("MEETING_SUMMARY_SKIP_CURSOR_CHARS", "12000");
  try {
    assertEquals(meetingSummarySkipCursorThreshold(), 12_000);
    assertEquals(shouldSkipCursorDispatch("x".repeat(12_001)), true);
    assertEquals(shouldSkipCursorDispatch("x".repeat(12_000)), false);
  } finally {
    if (previous === undefined) {
      Deno.env.delete("MEETING_SUMMARY_SKIP_CURSOR_CHARS");
    } else {
      Deno.env.set("MEETING_SUMMARY_SKIP_CURSOR_CHARS", previous);
    }
  }
});
