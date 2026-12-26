import { assertEquals } from "jsr:@std/assert@1";
import {
  elevenLabsBody,
  elevenLabsVoiceNote,
  isOggFile,
  voiceNoteSpeaker,
} from "./voice-note-speaker.ts";
import { DEFAULT_SPEECH_VOICE } from "./voice-choice.ts";

const OGG = new Uint8Array([0x4f, 0x67, 0x67, 0x53, 0, 1]);
const MP3 = new Uint8Array([0x49, 0x44, 0x33, 4, 0, 0]);
const signal = new AbortController().signal;

function recorder(elevenResult: Uint8Array | null) {
  const calls: Array<string> = [];
  const speaker = voiceNoteSpeaker({
    eleven: (_text, voiceId) => {
      calls.push(`eleven:${voiceId}`);
      return Promise.resolve(elevenResult);
    },
    openai: (_text, options) => {
      calls.push(`openai:${options?.voice}`);
      return Promise.resolve(MP3);
    },
  });
  return { calls, speaker };
}

Deno.test("isOggFile checks the OggS capture pattern", () => {
  assertEquals(isOggFile(OGG), true);
  assertEquals(isOggFile(MP3), false);
  assertEquals(isOggFile(new Uint8Array([0x4f, 0x67])), false);
});

Deno.test("an ElevenLabs voice speaks through ElevenLabs", async () => {
  const { calls, speaker } = recorder(OGG);
  assertEquals(await speaker("שלום", signal, "yael"), OGG);
  assertEquals(calls, ["eleven:d4eLZ8u5dfBCsjp4YPyz"]);
});

Deno.test("a failed ElevenLabs voice falls back to OpenAI", async () => {
  const { calls, speaker } = recorder(null);
  assertEquals(await speaker("שלום", signal, "yael"), MP3);
  assertEquals(calls, [
    "eleven:d4eLZ8u5dfBCsjp4YPyz",
    `openai:${DEFAULT_SPEECH_VOICE}`,
  ]);
});

Deno.test("an unknown or empty voice speaks the default voice", async () => {
  const { calls, speaker } = recorder(OGG);
  await speaker("שלום", signal, "no_such_voice");
  await speaker("שלום", signal, null);
  assertEquals(calls, [
    `openai:${DEFAULT_SPEECH_VOICE}`,
    `openai:${DEFAULT_SPEECH_VOICE}`,
  ]);
});

Deno.test(
  "elevenLabsVoiceNote keeps only Ogg audio and needs a key",
  async () => {
    const reply = (bytes: Uint8Array) => () =>
      Promise.resolve(new Response(bytes.slice().buffer, { status: 200 }));
    assertEquals(
      await elevenLabsVoiceNote("x", "v", signal, "key", reply(OGG)),
      OGG,
    );
    assertEquals(
      await elevenLabsVoiceNote("x", "v", signal, "key", reply(MP3)),
      null,
    );
    assertEquals(
      await elevenLabsVoiceNote("x", "v", signal, "", reply(OGG)),
      null,
    );
    const failed = () => Promise.resolve(new Response("no", { status: 401 }));
    assertEquals(
      await elevenLabsVoiceNote("x", "v", signal, "key", failed),
      null,
    );
  },
);

Deno.test(
  "elevenLabsBody asks v4 for a quick, casual pace, and marks Hebrew text as Hebrew",
  () => {
    assertEquals(elevenLabsBody("שלום דוד"), {
      text: "[fast-paced, casual, warm] שלום דוד",
      model_id: "eleven_v4",
      language_code: "he",
    });
    assertEquals(elevenLabsBody("Hello"), {
      text: "[fast-paced, casual, warm] Hello",
      model_id: "eleven_v4",
    });
  },
);

Deno.test("ElevenLabs audio cut off midway speaks nothing", async () => {
  const cutOff = new ReadableStream({
    start: (controller) => controller.error(new Error("connection reset")),
  });
  const bytes = await elevenLabsVoiceNote("שלום", "v", signal, "k", () =>
    Promise.resolve(new Response(cutOff)),
  );
  assertEquals(bytes, null);
});

Deno.test(
  "an org on its own keys is never spoken for with AIOS's",
  async () => {
    const keys: Array<string | undefined> = [];
    const speaker = voiceNoteSpeaker({
      eleven: (_text, _voiceId, _signal, key) => {
        keys.push(key);
        return Promise.resolve(null);
      },
      openai: (_text, options) => {
        keys.push(options?.key);
        return Promise.resolve(OGG);
      },
    });

    await speaker("שלום", signal, "dalit", { elevenLabs: "e", openai: "o" });
    assertEquals(keys.splice(0), ["e", "o"]);

    const none = { elevenLabs: null, openai: null };
    assertEquals(await speaker("שלום", signal, "dalit", none), null);
    assertEquals(keys, [""]);
  },
);
