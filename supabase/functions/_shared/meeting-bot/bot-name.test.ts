import { assertEquals } from "jsr:@std/assert@1";
import { DEFAULT_ASSISTANT_NAME } from "../carmen/assistant-name.ts";
import {
  RECALL_BOT_NAME_MAX_LENGTH,
  meetingBotAssistantLabel,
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
    assertEquals(sanitizeMeetingBotAssistantName("a\u200eb"), "ab");
    assertEquals(sanitizeMeetingBotAssistantName("\u200ea\u061c"), "a");
    assertEquals(sanitizeMeetingBotAssistantName("x\u0081y"), "xy");
    assertEquals(
      meetingBotName("כ\r\nר\u2068מ\u2069ן\t"),
      "כרמן · מתמלל ומסכם",
    );
    assertEquals(meetingBotAssistantLabel("   \u200b"), DEFAULT_ASSISTANT_NAME);
    assertEquals(
      meetingBotName("   \u200b"),
      meetingBotName(DEFAULT_ASSISTANT_NAME),
    );
  },
);

Deno.test("bot_name cap splits on graphemes, not UTF-16 code units", () => {
  const combining = "א".repeat(RECALL_BOT_NAME_MAX_LENGTH);
  const name = meetingBotName(combining);
  assertEquals(name.endsWith(" · מתמלל ומסכם"), true);
  assertEquals(name.length <= RECALL_BOT_NAME_MAX_LENGTH, true);
});

Deno.test("bot_name is capped for Recall while keeping the suffix", () => {
  const long = "א".repeat(200);
  const name = meetingBotName(long);
  assertEquals(name.length <= RECALL_BOT_NAME_MAX_LENGTH, true);
  assertEquals(name.endsWith(" · מתמלל ומסכם"), true);
});
