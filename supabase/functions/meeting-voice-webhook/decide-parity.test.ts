// The live page's decide.js must give the same answers as decide.ts.
import { assertEquals } from "jsr:@std/assert@1";
import { decideVoiceAction, type VoiceState } from "./decide.ts";
const pagePath = "../../../public/meeting-live/decide.js";
const { decideVoiceAction: pageDecide } = await import(pagePath);

const texts = [
  "לילו מה הסטטוס של הקמפיין",
  "אז מה הסטטוס של הקמפיין",
  "לילו תשתקי",
  "לילו תדברי",
  "לילו סיימנו",
  "סיימנו להיום",
  "תשתקי",
  "ומה לגבי התקציב החודש",
  "א",
  "",
  "לילו",
];
const states: Array<VoiceState> = [
  {
    muted: false,
    assistantName: "לילו",
    replyCount: 0,
    maxReplies: 5,
    secondsSinceReply: null,
  },
  {
    muted: true,
    assistantName: "לילו",
    replyCount: 0,
    maxReplies: 5,
    secondsSinceReply: null,
  },
  {
    muted: false,
    assistantName: "לילו",
    replyCount: 5,
    maxReplies: 5,
    secondsSinceReply: null,
  },
  {
    muted: false,
    assistantName: "לילו",
    replyCount: 1,
    maxReplies: 5,
    secondsSinceReply: 2,
  },
  {
    muted: false,
    assistantName: "לילו",
    replyCount: 1,
    maxReplies: 5,
    secondsSinceReply: 8,
  },
  {
    muted: false,
    assistantName: "כרמן",
    replyCount: 1,
    maxReplies: 5,
    secondsSinceReply: 30,
  },
];

Deno.test("page and server decide the same", () => {
  for (const text of texts) {
    for (const state of states) {
      assertEquals(
        pageDecide(text, state),
        decideVoiceAction(text, state),
        `${text} / ${JSON.stringify(state)}`,
      );
    }
  }
});
