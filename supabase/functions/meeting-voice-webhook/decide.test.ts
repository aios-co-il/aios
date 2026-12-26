import { assertEquals } from "jsr:@std/assert";
import { decideVoiceAction, type VoiceState } from "./decide.ts";

const base: VoiceState = {
  muted: false,
  assistantName: "לילו",
  replyCount: 0,
  maxReplies: 5,
  secondsSinceReply: null,
};

Deno.test("answers only when named", () => {
  assertEquals(decideVoiceAction("לילו מה הסטטוס של הקמפיין", base), "reply");
  assertEquals(decideVoiceAction("אז מה הסטטוס של הקמפיין", base), "ignore");
});

Deno.test("mute then silence until asked to speak again", () => {
  assertEquals(decideVoiceAction("לילו תשתקי", base), "mute");
  const muted = { ...base, muted: true };
  assertEquals(decideVoiceAction("לילו מה הסטטוס", muted), "ignore");
  assertEquals(decideVoiceAction("לילו תדברי", muted), "unmute");
});

Deno.test("polite mute: finished", () => {
  assertEquals(decideVoiceAction("לילו סיימנו", base), "mute");
  assertEquals(decideVoiceAction("סיימנו להיום", base), "ignore");
});

Deno.test("cap and minimum gap", () => {
  assertEquals(
    decideVoiceAction("לילו מה נשמע", { ...base, replyCount: 5 }),
    "ignore",
  );
  assertEquals(
    decideVoiceAction("לילו מה נשמע", { ...base, secondsSinceReply: 2 }),
    "ignore",
  );
});

Deno.test("short follow-up after a reply needs no name", () => {
  assertEquals(
    decideVoiceAction("ומה לגבי התקציב החודש", {
      ...base,
      secondsSinceReply: 8,
    }),
    "reply",
  );
});
