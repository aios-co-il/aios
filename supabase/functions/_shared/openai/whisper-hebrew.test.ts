import { assertEquals } from "jsr:@std/assert@1";

import {
  WHISPER_HEBREW_CODE_SWITCH_PROMPT,
  withWhisperHebrewHints,
} from "./whisper-hebrew.ts";

Deno.test("withWhisperHebrewHints", async (t) => {
  await t.step("adds the code-switch prompt for Hebrew", () => {
    assertEquals(
      withWhisperHebrewHints({ model: "whisper-1", language: "he" }),
      {
        model: "whisper-1",
        language: "he",
        prompt: WHISPER_HEBREW_CODE_SWITCH_PROMPT,
      },
    );
  });

  await t.step("defaults language to Hebrew", () => {
    const fields = withWhisperHebrewHints({ model: "whisper-1" });
    assertEquals(fields.language, "he");
    assertEquals(fields.prompt, WHISPER_HEBREW_CODE_SWITCH_PROMPT);
  });

  await t.step("does not override an explicit prompt", () => {
    assertEquals(
      withWhisperHebrewHints({
        model: "whisper-1",
        language: "he",
        prompt: "custom",
      }).prompt,
      "custom",
    );
  });

  await t.step("skips the hint for non-Hebrew language", () => {
    const fields = withWhisperHebrewHints({
      model: "whisper-1",
      language: "en",
    });
    assertEquals(fields.language, "en");
    assertEquals(fields.prompt, undefined);
  });
});
