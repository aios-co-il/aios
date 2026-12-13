// Characterization of the ElevenLabs sound calls: voices, speech with timestamps, music and
// sound effects, with their requests, answers and errors. The digest pins 600 seeded runs, so
// moving this code cannot change it.
import { createHash } from "node:crypto";
import { afterEach, expect, test, vi } from "vitest";
import { composeMusic, musicBody } from "../src/providers/elevenlabsMusic.ts";
import {
  defaultVoiceId,
  generateSoundEffect,
  soundEffectBody,
  speechBody,
  synthesizeSpeech,
} from "../src/providers/elevenlabsSound.ts";

const DIGEST =
  "9d9dced58506a37c0ac88325223d3a4bd3f5ce30440f0ffa00ef54fe3483ce3c";

function rng(seed: number) {
  let state = Math.imul(seed + 1, 2654435761) >>> 0;
  return <T>(list: ReadonlyArray<T>): T => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return list[(state >>> 16) % list.length];
  };
}

async function outcome<T>(run: () => Promise<T> | T) {
  try {
    const value = await run();
    return {
      ok: value instanceof Uint8Array ? [...value] : value,
    };
  } catch (error) {
    return { error: (error as Error).message };
  }
}

afterEach(() => {
  vi.unstubAllEnvs();
});

async function runSeed(seed: number) {
  const pick = rng(seed);
  for (const name of [
    "ELEVENLABS_API_BASE",
    "ELEVENLABS_TTS_MODEL",
    "ELEVENLABS_MUSIC_MODEL",
    "ELEVENLABS_SFX_MODEL",
    "ELEVENLABS_VOICE_ID",
  ]) {
    vi.stubEnv(name, pick(["", "", `x-${name.slice(11).toLowerCase()}/`]));
  }
  const calls: Array<unknown> = [];
  const status = pick([200, 200, 200, 401, 500]);
  const answer = pick([
    "{}",
    '{"voices":[{"voice_id":"v1","category":"cloned"},{"voice_id":"v2","category":"premade"}]}',
    '{"voices":[{"voice_id":"v9"}]}',
    '{"voices":[]}',
    '{"audio_base64":"AAEC","alignment":{"characters":["a"]}}',
    '{"audio_base64":""}',
    '{"audio_base64":"AAEC"}',
    "not json",
    "",
  ]);
  const cost = pick([null, "", " ", "0", "12", "-1", "abc", "3.5"]);
  async function fetchImpl(url: string | URL | Request, init?: RequestInit) {
    calls.push([String(url), init?.method ?? "GET", init?.headers, init?.body]);
    const headers = new Headers();
    if (cost !== null) {
      headers.set("character-cost", cost);
    }
    return new Response(answer, { status, headers });
  }
  const apiKey = pick(["xi", "xi", "", null, undefined]);
  return {
    bodies: [
      speechBody("שלום", pick([undefined, "m"])),
      musicBody({ prompt: "calm", musicLengthMs: pick([0, 3000]) }),
      soundEffectBody({
        text: "air",
        durationS: pick([undefined, 0, 0.2, 1, 2.5, 31, "4", "x"]),
        ...(pick([true, false]) ? { promptInfluence: pick([0, 0.7]) } : {}),
      }),
    ],
    voice: await outcome(() => defaultVoiceId(apiKey, fetchImpl)),
    speech: await outcome(() =>
      synthesizeSpeech({
        apiKey,
        voiceId: pick([null, "", "voice 1"]),
        text: pick(["hi", "שלום עולם"]),
        fetchImpl,
      }),
    ),
    music: await outcome(() =>
      composeMusic({ apiKey, prompt: "bed", musicLengthMs: 9000, fetchImpl }),
    ),
    effect: await outcome(() =>
      generateSoundEffect({
        apiKey,
        text: "boom",
        durationS: pick([1, "2"]),
        promptInfluence: pick([undefined, 0.6]),
        fetchImpl,
      }),
    ),
    calls,
  };
}

test("ElevenLabs sound calls stay the same over 600 seeded runs", async () => {
  const hash = createHash("sha256");
  for (let seed = 0; seed < 600; seed++) {
    hash.update(JSON.stringify(await runSeed(seed)));
  }
  expect(hash.digest("hex")).toBe(DIGEST);
});
