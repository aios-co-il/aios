import { assertEquals } from "jsr:@std/assert@1";
import {
  chooseElevenLabsVoice,
  ELEVENLABS_VOICES,
  voiceInAccount,
} from "./elevenlabs-voices.ts";

Deno.test("the user's pick wins over Carmen's configured voice", () => {
  assertEquals(chooseElevenLabsVoice("zina", "danit").id, "zina");
});

Deno.test(
  "without a pick, Carmen speaks her configured ElevenLabs voice",
  () => {
    assertEquals(chooseElevenLabsVoice(undefined, "danit").id, "danit");
  },
);

Deno.test(
  "an unknown pick or an OpenAI voice falls back to the first voice",
  () => {
    assertEquals(
      chooseElevenLabsVoice("robot", "shimmer"),
      ELEVENLABS_VOICES[0],
    );
    assertEquals(chooseElevenLabsVoice(undefined, null), ELEVENLABS_VOICES[0]);
  },
);

Deno.test("an org's account speaks only with the voices it has", () => {
  const [yael] = ELEVENLABS_VOICES;
  assertEquals(voiceInAccount(yael, { yael: "own" }).voiceId, "own");
  assertEquals(voiceInAccount(yael, { zina: "z", dalit: "d" }).id, "dalit");
  assertEquals(voiceInAccount(yael, { zina: "z" }).voiceId, "z");
});
