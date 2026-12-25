import { assertEquals } from "jsr:@std/assert@1";
import { VOICE_NOTE_VOICES, voiceByNameOrId } from "./voice-names.ts";

Deno.test("a voice is found by its id, its name and its full label", () => {
  for (const voice of VOICE_NOTE_VOICES) {
    assertEquals(voiceByNameOrId(voice.id), voice);
    assertEquals(voiceByNameOrId(` ${voice.label} `), voice);
  }
  assertEquals(voiceByNameOrId("דלית")?.label.startsWith("דלית"), true);
  assertEquals(voiceByNameOrId("אין קול כזה"), undefined);
});
