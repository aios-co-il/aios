import { assertEquals } from "jsr:@std/assert@1";

import {
  meetingBotRetranscribeScribeEnabled,
  MEETING_BOT_RETRANSCRIBE_SCRIBE_ENV,
  transcribeMeetingBotWithScribe,
} from "./scribe-retranscribe.ts";

Deno.test("meetingBotRetranscribeScribeEnabled", async (t) => {
  await t.step("is off unless explicitly enabled", () => {
    Deno.env.delete(MEETING_BOT_RETRANSCRIBE_SCRIBE_ENV);
    assertEquals(meetingBotRetranscribeScribeEnabled(), false);
    Deno.env.set(MEETING_BOT_RETRANSCRIBE_SCRIBE_ENV, "false");
    assertEquals(meetingBotRetranscribeScribeEnabled(), false);
  });

  await t.step("accepts true or 1", () => {
    Deno.env.set(MEETING_BOT_RETRANSCRIBE_SCRIBE_ENV, "true");
    assertEquals(meetingBotRetranscribeScribeEnabled(), true);
    Deno.env.set(MEETING_BOT_RETRANSCRIBE_SCRIBE_ENV, "1");
    assertEquals(meetingBotRetranscribeScribeEnabled(), true);
    Deno.env.delete(MEETING_BOT_RETRANSCRIBE_SCRIBE_ENV);
  });
});

Deno.test("transcribeMeetingBotWithScribe", async (t) => {
  const realFetch = globalThis.fetch;

  await t.step("uses Recall when Scribe returns no segments", async () => {
    Deno.env.delete("ELEVENLABS_API_KEY");
    const result = await transcribeMeetingBotWithScribe(
      new Blob(["audio"]),
      "Recall text",
    );
    assertEquals(result, { text: "Recall text", via: "recall" });
  });

  await t.step("prefers Scribe diarized text when available", async () => {
    Deno.env.set("ELEVENLABS_API_KEY", "xi-test");
    globalThis.fetch = () =>
      Promise.resolve(
        Response.json({
          words: [
            { text: "שלום", start: 0, end: 1, speaker_id: "speaker_0" },
            { text: " Dana", start: 1, end: 2, speaker_id: "speaker_1" },
          ],
        }),
      );
    try {
      const result = await transcribeMeetingBotWithScribe(
        new Blob(["audio"]),
        "Recall text",
      );
      assertEquals(result.via, "scribe");
      assertEquals(result.text?.includes("דובר 1"), true);
      assertEquals(result.text?.includes("שלום"), true);
    } finally {
      globalThis.fetch = realFetch;
      Deno.env.delete("ELEVENLABS_API_KEY");
    }
  });
});
