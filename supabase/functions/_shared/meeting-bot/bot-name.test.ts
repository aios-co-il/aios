import { assertEquals } from "jsr:@std/assert@1";
import { DEFAULT_ASSISTANT_NAME } from "../carmen/assistant-name.ts";
import { defaultBotTopic } from "../meeting-url.ts";
import {
  defaultMeetingBotTopic,
  isAutoMeetingBotTopic,
  meetingBotNameIsWellFormed,
  RECALL_BOT_NAME_MAX_LENGTH,
  meetingBotAssistantLabel,
  meetingBotName,
  resetMeetingBotGraphemeSegmenterForTests,
  sanitizeMeetingBotAssistantName,
} from "./bot-name.ts";

const SUFFIX = " · מתמלל ומסכם";

function assertRecallBotName(name: string): void {
  assertEquals(name.endsWith(SUFFIX), true);
  assertEquals(name.length <= RECALL_BOT_NAME_MAX_LENGTH, true);
  assertEquals(meetingBotNameIsWellFormed(name), true);
}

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
  assertRecallBotName(name);
});

Deno.test("bot_name is capped for Recall while keeping the suffix", () => {
  const long = "א".repeat(200);
  const name = meetingBotName(long);
  assertRecallBotName(name);
});

Deno.test(
  "bot_name caps code units when many combining marks stack on one base",
  () => {
    const combiningMarks = "\u0301".repeat(5000);
    const name = meetingBotName(`א${combiningMarks}`);
    assertRecallBotName(name);
  },
);

Deno.test("sanitizing keeps ZWJ inside emoji sequences", () => {
  const family = "👩\u200d👩\u200d👧";
  assertEquals(sanitizeMeetingBotAssistantName(family), family);
});

Deno.test(
  "auto meeting bot topic matches dispatch default after sanitizing",
  () => {
    const platform = "teams";
    const raw = "  מיני  מי ";
    const topic = defaultMeetingBotTopic(platform, raw);
    assertEquals(isAutoMeetingBotTopic(topic, platform, raw), true);
    assertEquals(isAutoMeetingBotTopic("Custom name", platform, raw), false);
  },
);

Deno.test(
  "default meeting bot topic uses the sanitized assistant label",
  () => {
    assertEquals(
      defaultMeetingBotTopic("zoom", "  מיני  מי "),
      defaultBotTopic("zoom", "מיני מי"),
    );
    assertEquals(
      defaultMeetingBotTopic("zoom", "מיני\u202eמי"),
      defaultBotTopic("zoom", "מינימי"),
    );
  },
);

Deno.test("meetingBotName works without Intl.Segmenter", () => {
  resetMeetingBotGraphemeSegmenterForTests();
  const intl = Intl as typeof Intl & {
    Segmenter?: typeof Intl.Segmenter;
  };
  const segmenter = intl.Segmenter;
  try {
    Reflect.deleteProperty(intl, "Segmenter");
    resetMeetingBotGraphemeSegmenterForTests();
    assertRecallBotName(meetingBotName("מיני מי"));
  } finally {
    if (segmenter !== undefined) {
      intl.Segmenter = segmenter;
    }
    resetMeetingBotGraphemeSegmenterForTests();
  }
});

Deno.test("bot_name keeps suffix for long emoji and flag runs", () => {
  assertRecallBotName(meetingBotName("😀".repeat(500)));
  assertRecallBotName(meetingBotName("🇮🇱".repeat(100)));
});

Deno.test(
  "bot_name trims Hebrew plus emoji without breaking suffix or UTF-16",
  () => {
    const hebrewPlusEmoji = meetingBotName("א".repeat(85) + "😀");
    assertRecallBotName(hebrewPlusEmoji);
    assertEquals(hebrewPlusEmoji.endsWith(SUFFIX), true);
    assertEquals(hebrewPlusEmoji.includes("מתמלל ומסכם"), true);

    const asciiPlusEmoji = meetingBotName("a" + "😀".repeat(85));
    assertRecallBotName(asciiPlusEmoji);
  },
);

Deno.test("bot_name respects ZWJ family emoji at the UTF-16 boundary", () => {
  const family = "👩\u200d👩\u200d👧";
  const filler = "א".repeat(
    Math.max(0, RECALL_BOT_NAME_MAX_LENGTH - SUFFIX.length - family.length - 1),
  );
  const name = meetingBotName(filler + family);
  assertRecallBotName(name);
  assertEquals(name.includes("\u200d"), name.includes("👩"));
});

Deno.test("bot_name handles mixed Hebrew and emoji", () => {
  const mixed = meetingBotName(
    "כרמן 😀 " + "שלום ".repeat(20) + "🎉".repeat(10),
  );
  assertRecallBotName(mixed);
});

Deno.test("the meeting bot joins as Lilo and falls back to the default name", () => {
  assertEquals(meetingBotName("לילו"), "לילו · מתמלל ומסכם");
  assertEquals(
    meetingBotName(""),
    `${DEFAULT_ASSISTANT_NAME} · מתמלל ומסכם`,
  );
});
