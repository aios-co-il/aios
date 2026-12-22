import { assertEquals } from "jsr:@std/assert@1";
import {
  deriveTopicFromCalendarTitle,
  deriveTopicFromSummaryTitle,
  formatCanonicalMeetingTitle,
  formatMeetingTitleDate,
} from "./canonical-title.ts";

Deno.test("formatMeetingTitleDate renders dd.mm.yy in UTC", () => {
  assertEquals(formatMeetingTitleDate("2026-12-16T15:30:00.000Z"), "16.12.26");
  assertEquals(formatMeetingTitleDate("not-a-date"), null);
});

Deno.test("formatCanonicalMeetingTitle joins client, topic and date", () => {
  assertEquals(
    formatCanonicalMeetingTitle({
      clientName: "בילבי",
      topic: "תוכנית קמפיין",
      meetingStartIso: "2026-11-03T09:00:00.000Z",
    }),
    "בילבי | תוכנית קמפיין | 03.11.26",
  );
  assertEquals(
    formatCanonicalMeetingTitle({
      topic: "סטטוס שבועי",
      meetingStartIso: "2026-11-03T09:00:00.000Z",
    }),
    "סטטוס שבועי | 03.11.26",
  );
});

Deno.test("deriveTopicFromCalendarTitle removes the client prefix", () => {
  assertEquals(
    deriveTopicFromCalendarTitle("אקסיטו | סטטוס חודשי", "אקסיטו"),
    "סטטוס חודשי",
  );
  assertEquals(
    deriveTopicFromCalendarTitle("Weekly call", "Acme"),
    "Weekly call",
  );
});

Deno.test(
  "deriveTopicFromSummaryTitle keeps only the subject after the client",
  () => {
    assertEquals(
      deriveTopicFromSummaryTitle("בילבי — סקירת ביצועים", "בילבי"),
      "סקירת ביצועים",
    );
  },
);

Deno.test("a long client name is clipped before the topic and the date", () => {
  const title = formatCanonicalMeetingTitle({
    clientName: "ל".repeat(90),
    topic: "Status",
    meetingStartIso: "2026-11-03T09:00:00.000Z",
  });
  assertEquals(title.length, 80);
  assertEquals(title.endsWith("… | Status | 03.11.26"), true);
});

Deno.test("a long topic is clipped and the date stays", () => {
  const title = formatCanonicalMeetingTitle({
    topic: "נ".repeat(120),
    meetingStartIso: "2026-11-03T09:00:00.000Z",
  });
  assertEquals(title.length, 80);
  assertEquals(title.endsWith("… | 03.11.26"), true);
});

Deno.test("a client name inside another word stays in the topic", () => {
  assertEquals(
    deriveTopicFromCalendarTitle("Paid campaign review", "AI"),
    "Paid campaign review",
  );
  assertEquals(
    deriveTopicFromSummaryTitle("Paid media - review", "AI"),
    "Paid media - review",
  );
});
