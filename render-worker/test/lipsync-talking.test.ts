import { expect, test } from "vitest";
import { buildWorkshopManifest } from "../src/compose/workshop-manifest.ts";
import { generateClip } from "../src/jobs/clip.ts";
import { loadFilmSources } from "../src/jobs/film-sources.ts";
import { talkingPrompt } from "../src/providers/index.ts";
import { fakeFetch, jsonBodyOf, runOf } from "./fakes.ts";
import type { MediaInput, VideoProvider } from "../src/providers/types.ts";
import { buildTimeline } from "../src/compose/timeline.ts";
import { LINE, RUN, fakeDb, talkingMeta } from "./lipsync.test-fixture.ts";

test("on an engine that speaks, a talking scene is one clip with the line in the prompt", async () => {
  const db = fakeDb();
  const submits: Array<MediaInput> = [];
  const provider: VideoProvider = {
    name: "elevenlabs",
    model: "veo-3.1-fast-generate-001",
    nativeSpeech: true,
    estimate: () => ({ usd: 0.6, credits: 0 }),
    submit: async (input) => {
      submits.push(input);
      return { jobId: "v-1" };
    },
    poll: async () => ({ status: "succeeded", bytes: new Uint8Array([1]) }),
  };
  await generateClip({
    db,
    run: runOf({
      ...RUN,
      kind: "clip",
      input: { motion_prompt: "Camera holds", duration_s: 4 },
    }),
    provider,
    log: () => {},
  });
  expect(submits[0].generateAudio).toBe(true);
  expect(submits[0].talking).toBe(true);
  expect(submits[0].prompt?.includes(LINE)).toBeTruthy();
  expect(
    submits[0].prompt?.startsWith("Camera holds Carmen looks at the camera"),
  ).toBeTruthy();
  expect(
    submits[0].prompt?.endsWith("No text, no letters, no logos."),
  ).toBeTruthy();
  const attach = db.calls.rpcs.find(
    (call) => call.name === "attach_video_scene_asset",
  );
  expect(attach?.args.p_meta?.lipsync).toBe(true);
  expect(attach?.args.p_meta?.native_speech).toBe(true);
  expect(attach?.args.p_meta?.dialogue).toBe(LINE);
  expect(
    talkingPrompt("", { line: "x" }).startsWith("Subtle natural motion"),
  ).toBe(true);
});

test("a talking scene's motion never asks the engine for text", () => {
  const prompt = talkingPrompt(
    "She smiles at the camera. A Hebrew title floats beside her.",
    { line: "שלום", speaker: "Carmen" },
  );
  expect(prompt.startsWith("She smiles at the camera. Carmen looks")).toBe(
    true,
  );
  expect(prompt).not.toMatch(/title floats/);
  expect(prompt).toMatch(/No text, no letters, no logos\.$/);
});

test("a silent engine leaves the clip silent for the lip-sync pass", async () => {
  const db = fakeDb();
  const submits: Array<MediaInput> = [];
  const provider: VideoProvider = {
    name: "kling",
    model: "kling-v3",
    estimate: () => ({ usd: 0.85, credits: 5100 }),
    submit: async (input) => {
      submits.push(input);
      return { jobId: "k-1" };
    },
    poll: async () => ({ status: "succeeded", bytes: new Uint8Array([1]) }),
  };
  await generateClip({
    db,
    run: runOf({ ...RUN, kind: "clip", input: {} }),
    provider,
    log: () => {},
  });
  expect(submits[0].generateAudio).toBe(false);
  expect(!submits[0].prompt?.includes(LINE)).toBeTruthy();
  const attach = db.calls.rpcs.find(
    (call) => call.name === "attach_video_scene_asset",
  );
  expect(attach?.args.p_meta?.lipsync).toBe(undefined);
});

test("a film with a talking scene plays its clip audio and narrates the other scenes one by one", async () => {
  const scenes = [
    {
      id: "a",
      position: 1,
      overlay_text: "",
      voiceover_text: "קריינות",
      duration_s: 3,
      clip_asset_id: "ca",
      voice_asset_id: "va",
      still_asset_id: null,
      meta: {},
    },
    {
      id: "b",
      position: 2,
      overlay_text: "",
      voiceover_text: "",
      duration_s: 3,
      clip_asset_id: "cb",
      voice_asset_id: "vb",
      still_asset_id: null,
      meta: talkingMeta,
    },
  ];
  const assets = [
    {
      id: "ca",
      type: "video_clip",
      url: "t1/c1/i1/a/clip-v1.mp4",
      meta: { provider: "kling" },
    },
    {
      id: "va",
      type: "voiceover",
      url: "t1/c1/i1/a/voice.audio",
      meta: { text: "קריינות" },
    },
    {
      id: "cb",
      type: "video_clip",
      url: "t1/c1/i1/b/lipsync-v1.mp4",
      meta: {
        provider: "elevenlabs",
        lipsync: true,
        dialogue: LINE,
        duration_s: 5.5,
      },
    },
    {
      id: "vb",
      type: "voiceover",
      url: "t1/c1/i1/b/voice.audio",
      meta: { text: LINE },
    },
  ];
  const db = {
    select: async (table: string, query: string) => {
      if (table === "marketing_video_scenes") {
        return scenes;
      }
      if (table === "marketing_assets" && query.startsWith("id=in.")) {
        return assets;
      }
      if (query.includes("type=eq.narration")) {
        return [{ url: "t1/c1/i1/narration.audio", meta: { text: "קריינות" } }];
      }
      return [];
    },
  };
  const sources = await loadFilmSources(db, { item_id: "i1", tenant_id: "t1" });
  expect(sources.narrationPath).toBe(null);
  const [narrated, talking] = sources.scenes;
  expect(narrated.voicePath).toBe("t1/c1/i1/a/voice.audio");
  expect(narrated.lipsync).toBe(false);
  expect(talking.voicePath).toBe(null);
  expect(talking.lipsync).toBe(true);
  const timeline = buildTimeline(
    sources.scenes.map((scene) => ({
      ...scene,
      clipPath: `/tmp/${scene.id}.mp4`,
      voicePath: scene.voicePath && `/tmp/${scene.id}.mp3`,
    })),
    { aspect: "9:16" },
  );
  const { manifest, files } = buildWorkshopManifest({
    ...timeline,
    scenes: timeline.scenes.map((scene) => ({
      ...scene,
      // remotion.ts probes the files; the talking clip runs 5.5 s.
      clipDurationS: scene.id === "b" ? 5.5 : 3,
      clipHasAudio: true,
    })),
  });
  expect(manifest.scenes[0].voice).toBe("voice-0.mp3");
  expect(manifest.scenes[0].lipsync).toBe(false);
  expect(manifest.scenes[1].lipsync).toBe(true);
  expect(manifest.scenes[1].clipVolume).toBe(1);
  expect(manifest.scenes[1].move).toBe("static");
  expect(manifest.scenes[1].voice).toBe(null);
  // The talking scene stretches to its whole line.
  expect(manifest.scenes[1].frameCount >= Math.floor(5.5 * 30)).toBeTruthy();
  expect(files.some((file) => file.to === "voice-0.mp3")).toBeTruthy();
});

test("OpenRouter is the last lip-sync option and says the line itself with audio", async () => {
  const { lipsyncCandidates, openRouterLipsyncProvider } =
    await import("../src/providers/lipsync.ts");
  expect(
    lipsyncCandidates({ elevenLabsKey: "e", openRouterKey: "o" }, {}).at(-1),
  ).toBe("openrouter");
  const sent: Array<{
    generate_audio?: boolean;
    model?: string;
    prompt?: string;
  }> = [];
  const provider = openRouterLipsyncProvider({
    apiKey: "or-key",
    fetchImpl: fakeFetch(async (_url, init) => {
      sent.push(jsonBodyOf(init));
      return Response.json({ id: "job-1" });
    }),
  });
  const { jobId } = await provider.submit({
    imageUrl: "https://x.supabase.co/s.png",
    prompt: 'She says "שלום".',
    durationS: 5,
    aspect: "9:16",
  });
  expect(jobId).toBe("job-1");
  expect(sent[0].generate_audio).toBe(true);
  expect(sent[0].model).toBe(provider.model);
  expect(sent[0].prompt).toMatch(/שלום/);
});
