import { expect, test } from "vitest";
import {
  isTalkingScene,
  narrationLine,
  talkingLine,
} from "../src/narration.ts";
import {
  getLipsyncProvider,
  lipsyncProviderNames,
} from "../src/providers/index.ts";
import { higgsfieldTalkingBody } from "../src/providers/higgsfield.ts";
import { audioMime, lipsyncCandidates } from "../src/providers/lipsync.ts";
import { elevenLabsLipsyncBody } from "../src/providers/lipsync-elevenlabs.ts";
import { higgsfieldLipsyncBody } from "../src/providers/lipsync-higgsfield.ts";
import { klingLipsyncProvider } from "../src/providers/lipsync-kling.ts";
import { fakeFetch, headerOf, jsonBodyOf, runOf } from "./fakes.ts";
import type { FetchCall } from "./fakes.ts";
import { LINE, MP3, PNG, talkingMeta } from "./lipsync.test-fixture.ts";

test("a talking scene speaks its dialogue, else its voiceover, and is left out of the narration", () => {
  const scene = { voiceover_text: " קריינות ", meta: talkingMeta };
  expect(isTalkingScene(scene)).toBe(true);
  expect(talkingLine(scene)).toBe(LINE);
  expect(narrationLine(scene)).toBe("");
  expect(
    talkingLine({ voiceover_text: " רק קריינות\n", meta: { lipsync: true } }),
  ).toBe("רק קריינות");
  expect(talkingLine({ voiceover_text: "x", meta: {} })).toBe("");
  expect(narrationLine({ voiceover_text: " x ", meta: {} })).toBe("x");
});

test("ElevenLabs lip sync sends Creatify Aurora the still and the voice line inline", () => {
  const body = elevenLabsLipsyncBody({ imageBytes: PNG, audioBytes: MP3 });
  expect(body.model_id).toBe("creatify-aurora");
  expect(body.image.type).toBe("inline_base64");
  expect(body.image.mime_type).toBe("image/png");
  expect(body.audio.mime_type).toBe("audio/mpeg");
  expect(Buffer.from(body.audio.content_base64, "base64").length).toBe(
    MP3.length,
  );
  expect(body.resolution).toBe("720p");
  expect(audioMime(new Uint8Array([0x52, 0x49, 0x46, 0x46]))).toBe("audio/wav");
  expect(() => elevenLabsLipsyncBody({ imageBytes: PNG })).toThrow(
    /voice line/,
  );
});

test("Kling lip sync posts audio2video with the clip and audio urls, and reads the task back", async () => {
  process.env.KLING_ACCESS_KEY = "ak";
  process.env.KLING_SECRET_KEY = "sk";
  const calls: Array<FetchCall> = [];
  const fetchImpl = fakeFetch(async (url, init) => {
    calls.push({ url, init });
    const body =
      init.method === "POST"
        ? { code: 0, data: { task_id: "k-1" } }
        : {
            code: 0,
            data: {
              task_status: "succeed",
              task_result: { videos: [{ url: "https://cdn/x.mp4" }] },
            },
          };
    return new Response(JSON.stringify(body), { status: 200 });
  });
  try {
    const provider = klingLipsyncProvider({ fetchImpl });
    expect(provider.needs).toBe("video");
    const { jobId } = await provider.submit({
      videoUrl: "https://p.supabase.co/v.mp4",
      audioUrl: "https://p.supabase.co/a.mp3",
    });
    expect(jobId).toBe("k-1");
    expect(calls[0].url).toMatch(/\/v1\/videos\/lip-sync$/);
    expect(jsonBodyOf(calls[0].init)).toStrictEqual({
      input: {
        video_url: "https://p.supabase.co/v.mp4",
        mode: "audio2video",
        audio_type: "url",
        audio_url: "https://p.supabase.co/a.mp3",
      },
    });
    expect(headerOf(calls[0].init, "Authorization")).toMatch(/^Bearer /);
    expect(await provider.poll("k-1")).toStrictEqual({
      status: "succeeded",
      url: "https://cdn/x.mp4",
    });
    expect(calls[1].url).toMatch(/\/v1\/videos\/lip-sync\/k-1$/);
  } finally {
    delete process.env.KLING_ACCESS_KEY;
    delete process.env.KLING_SECRET_KEY;
  }
});

test("Kling lip sync signs with the tenant's own Kling keys before the worker's", async () => {
  process.env.KLING_ACCESS_KEY = "env-ak";
  process.env.KLING_SECRET_KEY = "env-sk";
  const realFetch = globalThis.fetch;
  let auth = "";
  globalThis.fetch = fakeFetch(async (_url, init) => {
    auth = headerOf(init, "Authorization") ?? "";
    return new Response(JSON.stringify({ code: 0, data: { task_id: "k-1" } }));
  });
  try {
    const provider = getLipsyncProvider("kling", {
      klingAccessKey: "tenant-ak",
      klingSecretKey: "tenant-sk",
    });
    await provider.submit({
      videoUrl: "https://p.supabase.co/v.mp4",
      audioUrl: "https://p.supabase.co/a.mp3",
    });
    const [, payload] = auth.replace("Bearer ", "").split(".");
    expect(JSON.parse(Buffer.from(payload, "base64url").toString()).iss).toBe(
      "tenant-ak",
    );
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.KLING_ACCESS_KEY;
    delete process.env.KLING_SECRET_KEY;
  }
  // A tenant with its own pair is offered Kling on a worker without Kling keys.
  expect(
    lipsyncCandidates(
      { klingAccessKey: "tenant-ak", klingSecretKey: "tenant-sk" },
      {},
    ),
  ).toStrictEqual(["kling"]);
});

test("Higgsfield lip sync and talking clips use the documented Seedance 2.5 fields", () => {
  const body = higgsfieldLipsyncBody({
    imageUrl: "https://p.supabase.co/s.png",
    audioUrl: "https://p.supabase.co/a.mp3",
    prompt: "p",
    durationS: 2,
    aspect: "9:16",
  });
  expect(body.image_urls).toStrictEqual(["https://p.supabase.co/s.png"]);
  expect(body.audio_urls).toStrictEqual(["https://p.supabase.co/a.mp3"]);
  expect(body.duration).toBe(4);
  const talking = higgsfieldTalkingBody({
    prompt: "p",
    imageUrl: "https://p.supabase.co/s.png",
    durationS: 40,
  });
  expect(Object.keys(talking).sort()).toStrictEqual([
    "duration",
    "generate_audio",
    "image_url",
    "prompt",
    "resolution",
  ]);
  expect(talking.duration).toBe(30);
  expect(talking.generate_audio).toBe(true);
});

test("lip-sync providers follow the keys; a saved job only resumes its own provider", () => {
  expect(lipsyncCandidates({}, {})).toStrictEqual([]);
  expect(
    lipsyncCandidates(
      { elevenLabsKey: "xi", higgsfieldKeyId: "a", higgsfieldKeySecret: "b" },
      { KLING_ACCESS_KEY: "k", KLING_SECRET_KEY: "s" },
    ),
  ).toStrictEqual(["elevenlabs", "kling", "higgsfield"]);
  expect(
    lipsyncProviderNames(
      runOf({ input: {} }),
      { higgsfieldKeySecret: "a:b" },
      { LIPSYNC_PROVIDER: "kling" },
    ),
  ).toStrictEqual(["kling", "higgsfield"]);
  expect(
    lipsyncProviderNames(
      runOf({ provider: "higgsfield", provider_job_id: "h-1" }),
      { elevenLabsKey: "xi" },
      {},
    ),
  ).toStrictEqual(["higgsfield"]);
});
