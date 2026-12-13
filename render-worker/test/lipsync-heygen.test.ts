import { expect, test } from "vitest";
import { generateLipsync } from "../src/jobs/lipsync.ts";
import { loadFilmSources } from "../src/jobs/film-sources.ts";
import { lipsyncCandidates } from "../src/providers/lipsync.ts";
import { LINE, RUN, fakeDb, talkingMeta } from "./lipsync.test-fixture.ts";
import { fakeOpenRouterFetch } from "./lipsync-openrouter.test-fixture.ts";
import type { PostedVideo } from "./lipsync-openrouter.test-fixture.ts";

test("HeyGen Avatar IV on OpenRouter lip-syncs the portrait to the supplied voice line", async () => {
  const { heygenLipsyncBody, heygenLipsyncProvider } =
    await import("../src/providers/lipsync-heygen.ts");
  const body = heygenLipsyncBody({
    imageUrl: "https://p.supabase.co/sign/still.png",
    audioUrl: "https://p.supabase.co/sign/voice.mp3",
    line: "שלום",
    motionPrompt: "She raises one eyebrow and smiles.",
    aspect: "9:16",
  });
  // The prompt is only the line, so even read as a script it says the right words; the
  // scene's own movement goes to Avatar IV's motion_prompt.
  expect(body).toStrictEqual({
    model: "heygen/avatar-iv",
    prompt: "שלום",
    resolution: "1080p",
    aspect_ratio: "9:16",
    input_references: [
      {
        type: "image_url",
        image_url: { url: "https://p.supabase.co/sign/still.png" },
      },
      {
        type: "audio_url",
        audio_url: { url: "https://p.supabase.co/sign/voice.mp3" },
      },
    ],
    provider: {
      options: {
        heygen: { motion_prompt: "She raises one eyebrow and smiles." },
      },
    },
  });
  // No movement written: no passthrough at all.
  expect(
    heygenLipsyncBody({ imageUrl: "a", audioUrl: "b", line: "שלום" }).provider,
  ).toBe(undefined);
  // Avatar IV renders 16:9, 9:16 and 1:1 only.
  expect(
    heygenLipsyncBody({ ...body, imageUrl: "a", audioUrl: "b", aspect: "4:5" })
      .aspect_ratio,
  ).toBe("9:16");
  expect(() => heygenLipsyncBody({ imageUrl: "a" })).toThrow(/voice line/);

  const posted: Array<PostedVideo> = [];
  const provider = heygenLipsyncProvider({
    apiKey: "or-key",
    fetchImpl: fakeOpenRouterFetch(0.2, posted),
  });
  expect(provider.name).toBe("heygen");
  expect(provider.needs).toBe("image");
  expect(provider.needsPublicMedia).toBe(true);
  // $0.05 per second of the line.
  expect(provider.estimate({ durationS: 3.2 }).usd).toBe(0.2);
  const { jobId } = await provider.submit({
    imageUrl: "https://p.supabase.co/sign/still.png",
    audioUrl: "https://p.supabase.co/sign/voice.mp3",
    line: "שלום",
    aspect: "9:16",
  });
  expect(jobId).toBe("hg-1");
  expect(posted[0].model).toBe("heygen/avatar-iv");
  const done = await provider.poll("hg-1");
  expect(done.status).toBe("succeeded");
  expect(done.costUsd).toBe(0.2);
  // A job OpenRouter has not priced yet (cost 0) reports no cost, so the estimate stands.
  const unpriced = heygenLipsyncProvider({
    apiKey: "or-key",
    fetchImpl: fakeOpenRouterFetch(0),
  });
  expect((await unpriced.poll("hg-1")).costUsd).toBe(undefined);
});

test("HeyGen comes before the Veo fallback, and a refused plan moves the line on to it", async () => {
  const { elevenLabsLipsyncProvider } =
    await import("../src/providers/lipsync-elevenlabs.ts");
  const { heygenLipsyncProvider } =
    await import("../src/providers/lipsync-heygen.ts");
  expect(
    lipsyncCandidates({ elevenLabsKey: "e", openRouterKey: "o" }, {}),
  ).toStrictEqual(["elevenlabs", "heygen", "openrouter"]);
  // A line in the chosen voice (Yael): never Veo, which speaks in its own voice.
  const db = fakeDb({
    scene: {
      meta: { ...talkingMeta, chosen_voice: true },
      motion_prompt: "She leans toward the camera and raises one eyebrow.",
    },
  });
  const sent: Array<PostedVideo> = [];
  const result = await generateLipsync({
    db,
    run: RUN,
    keys: { elevenLabsKey: "xi", openRouterKey: "or" },
    providerFor: (name, keys) =>
      name === "elevenlabs"
        ? elevenLabsLipsyncProvider({
            apiKey: keys.elevenLabsKey,
            fetchImpl: async () =>
              Response.json(
                { detail: { code: "paid_plan_required" } },
                { status: 402 },
              ),
          })
        : heygenLipsyncProvider({
            apiKey: keys.openRouterKey,
            fetchImpl: fakeOpenRouterFetch(0.21, sent),
          }),
    env: {},
    log: () => {},
  });
  expect(result.provider).toBe("heygen");
  expect(sent.length).toBe(1);
  const [image, audio] = sent[0].input_references;
  expect(image.image_url?.url).toMatch(
    /^https:\/\/p\.supabase\.co\/sign\/t1\/c1\/i1\/s1\/lipsync-still-r1\.png$/,
  );
  // The voice copy is named by its real type, so a provider that reads the extension takes it.
  expect(audio.audio_url?.url).toMatch(
    /^https:\/\/p\.supabase\.co\/sign\/t1\/c1\/i1\/s1\/lipsync-audio-r1\.mp3$/,
  );
  expect(sent[0].prompt).toBe(LINE);
  expect(sent[0].provider?.options.heygen.motion_prompt).toBe(
    "She leans toward the camera and raises one eyebrow.",
  );
  // The run records what OpenRouter charged, not the estimate.
  expect(result.costUsd).toBe(0.21);
  const attach = db.calls.rpcs.find(
    (call) => call.name === "attach_video_scene_asset",
  );
  expect(attach?.args.p_meta?.provider).toBe("heygen");
  expect(attach?.args.p_meta?.generation_cost?.usd).toBe(0.21);
});

test("a HeyGen lip sync keeps the voice line's word timings for the captions; a Veo clip does not", async () => {
  const alignment = { characters: ["ש"], character_start_times_seconds: [0] };
  async function sourcesWith(provider: string) {
    const scene = {
      id: "b",
      position: 1,
      overlay_text: "",
      voiceover_text: "",
      duration_s: 3,
      clip_asset_id: "cb",
      voice_asset_id: "vb",
      still_asset_id: null,
      meta: talkingMeta,
    };
    const assets = [
      {
        id: "cb",
        type: "video_clip",
        url: "t1/c1/i1/b/lipsync-v1.mp4",
        meta: {
          provider,
          lipsync: true,
          dialogue: LINE,
          source_kind: "still",
          voice_asset_id: "vb",
        },
      },
      {
        id: "vb",
        type: "voiceover",
        url: "t1/c1/i1/b/voice.audio",
        meta: { text: LINE, alignment },
      },
    ];
    const db = {
      select: async (table: string, query: string) =>
        table === "marketing_video_scenes"
          ? [scene]
          : table === "marketing_assets" && query.startsWith("id=in.")
            ? assets
            : [],
    };
    return (await loadFilmSources(db, { item_id: "i1", tenant_id: "t1" }))
      .scenes[0];
  }
  const heygen = await sourcesWith("heygen");
  const veo = await sourcesWith("openrouter");
  expect(heygen.spokenAlignment).toStrictEqual(alignment);
  expect(veo.spokenAlignment).toBe(null);
});
