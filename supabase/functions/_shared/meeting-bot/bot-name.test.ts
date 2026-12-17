import { assertEquals } from "jsr:@std/assert@1";
import {
  RECALL_BOT_NAME_MAX_LENGTH,
  meetingBotName,
  sanitizeMeetingBotAssistantName,
} from "./bot-name.ts";

Deno.test("the meeting bot joins under the assistant's name", () => {
  assertEquals(meetingBotName("מיני מי"), "מיני מי · מתמלל ומסכם");
  assertEquals(meetingBotName("כרמן"), "כרמן · מתמלל ומסכם");
});

Deno.test(
  "bot_name sanitizing strips control characters and bidi overrides",
  () => {
    assertEquals(sanitizeMeetingBotAssistantName("  foo \n bar "), "foo bar");
    assertEquals(sanitizeMeetingBotAssistantName("a\u202eb"), "ab");
    assertEquals(
      meetingBotName("כ\r\nר\u2068מ\u2069ן\t"),
      "כרמן · מתמלל ומסכם",
    );
  },
);

Deno.test("bot_name is capped for Recall while keeping the suffix", () => {
  const long = "א".repeat(200);
  const name = meetingBotName(long);
  assertEquals(name.length <= RECALL_BOT_NAME_MAX_LENGTH, true);
  assertEquals(name.endsWith(" · מתמלל ומסכם"), true);
});
