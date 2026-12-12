import { spawnSync } from "node:child_process";
import { expect, test } from "vitest";
import { generateClip, failClip } from "../src/jobs/clip.ts";
import { withinApprovedPrice } from "../src/jobs/clip-price.ts";
import { getVideoProvider } from "../src/providers/index.ts";
import { mockProvider } from "../src/providers/mock.ts";
import type { VideoProvider } from "../src/providers/types.ts";
import { clipRun, fakeDb, stillPng } from "./clip.test-fixture.ts";

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;

test.skipIf(!hasFfmpeg)(
  "seven clips run in parallel and one failure leaves the other six",
  async () => {
    const db = fakeDb({ still: stillPng() });
    const mock = mockProvider();
    const failing: VideoProvider = {
      ...mock,
      submit: async (input) => {
        if (input.prompt?.startsWith("BROKEN")) {
          throw new Error("provider rejected the image");
        }
        return mock.submit(input);
      },
    };
    const runs = Array.from({ length: 7 }, (_, index) =>
      clipRun(
        `s${index}`,
        index === 3
          ? { input: { ...clipRun("x").input, motion_prompt: "BROKEN" } }
          : {},
      ),
    );
    const results = await Promise.allSettled(
      runs.map((run) =>
        generateClip({ db, run, provider: failing, log: () => {} }),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled").length).toBe(6);
    const broken = results[3];
    expect(broken.status === "rejected" && broken.reason.message).toMatch(
      /rejected the image/,
    );
    expect(db.calls.uploads.length).toBe(6);
    expect(
      db.calls.uploads.every(
        (u) =>
          u.bucket === "creative-video" &&
          /^t1\/c1\/i1\/s\d\/clip-v1\.mp4$/.test(u.path),
      ),
    ).toBeTruthy();
    const attach = db.calls.rpcs.find((call) => call.args.p_scene_id === "s0");
    expect(attach?.name).toBe("attach_video_scene_asset");
    expect(attach?.args.p_kind).toBe("clip");
    expect(attach?.args.p_meta?.provider).toBe("mock");
    expect(attach?.args.p_run_id).toBe("run-s0");

    await failClip({ db, run: runs[3] });
    expect(db.calls.updates.at(-1)).toStrictEqual({
      table: "marketing_video_scenes",
      query: "id=eq.s3&tenant_id=eq.t1&status=eq.clip_generating",
      patch: { status: "failed" },
    });
  },
);

test("a fallback engine is priced as it would make this scene: a talking clip at its talking price", async () => {
  const talking = fakeDb({
    still: new Uint8Array([1]),
    scene: {
      voiceover_text: "",
      meta: { lipsync: true, dialogue: "שלום, אני כרמן", speaker: "Carmen" },
    },
  });
  const silent = fakeDb({ still: new Uint8Array([1]) });
  const run = clipRun("s1", {
    input: { ...clipRun("s1").input, duration_s: 4 },
  });
  // ElevenLabs Veo was approved; OpenRouter's talking model (Veo 3.1 with audio) costs more.
  const approved = getVideoProvider("elevenlabs", { elevenLabsKey: "xi" });
  const replacement = getVideoProvider("openrouter", { openRouterKey: "or" });
  expect(
    await withinApprovedPrice({ db: talking, run, approved, replacement }),
  ).toBe(false);
  // A silent scene on OpenRouter's default model stays under the approved price.
  expect(
    await withinApprovedPrice({ db: silent, run, approved, replacement }),
  ).toBe(true);
});

test("a retried run resumes its provider job instead of paying twice", async () => {
  const db = fakeDb({ still: new Uint8Array([1]) });
  let submits = 0;
  const provider: VideoProvider = {
    name: "kling",
    model: "kling-v3",
    estimate: () => ({ credits: 5100, usd: 0.85 }),
    submit: async () => (submits++, { jobId: "new" }),
    poll: async () => ({
      status: "succeeded",
      bytes: new Uint8Array([0, 0, 0, 0]),
    }),
  };
  const result = await generateClip({
    db,
    run: clipRun("s1", { provider: "kling", provider_job_id: "task-42" }),
    provider,
    log: () => {},
  });
  expect(submits).toBe(0);
  expect(result.output.job_id).toBe("task-42");
  expect(result.costUsd).toBe(0.85);
  expect(result.credits).toBe(5100);
});

test("a fallback model is saved with its job and recorded again when the run resumes", async () => {
  const provider: VideoProvider = {
    name: "openrouter",
    model: "google/veo-3.1-fast",
    estimate: () => ({ credits: 0, usd: 0.48 }),
    submit: async () => ({ jobId: "or-1", model: "x-ai/grok-imagine-video" }),
    poll: async () => ({
      status: "succeeded",
      bytes: new Uint8Array([0, 0, 0, 0]),
    }),
  };
  const first = fakeDb({ still: new Uint8Array([1]) });
  await generateClip({
    db: first,
    run: clipRun("s1"),
    provider: { ...provider, poll: async () => ({ status: "failed" }) },
    log: () => {},
  }).catch(() => {});
  expect(first.calls.updates[0].patch.output?.provider_model).toBe(
    "x-ai/grok-imagine-video",
  );

  const resumed = await generateClip({
    db: fakeDb({ still: new Uint8Array([1]) }),
    run: clipRun("s1", {
      provider: "openrouter",
      provider_job_id: "or-1",
      output: { provider_model: "x-ai/grok-imagine-video" },
    }),
    provider,
    log: () => {},
  });
  expect(resumed.output.model).toBe("x-ai/grok-imagine-video");
});

test("worker guards keep paths in the tenant folder and fetches on media hosts", async () => {
  const { assertTenantPath, safeSegment } = await import("../src/guard.ts");
  const { assertMediaUrl } = await import("../src/media-source.ts");
  expect(assertTenantPath("t1", "t1/c1/i1/clip.mp4")).toBe("t1/c1/i1/clip.mp4");
  expect(() => assertTenantPath("t1", "t1/../t2/clip.mp4")).toThrow(
    /outside the tenant/,
  );
  expect(() => assertTenantPath("t1", "t2/c/i/clip.mp4")).toThrow(
    /outside the tenant/,
  );
  expect(() => assertTenantPath("t1", "t1//x")).toThrow(/outside the tenant/);
  expect(safeSegment("../../t2")).toBe("general");
  expect(safeSegment("c1-ab_9")).toBe("c1-ab_9");
  expect(assertMediaUrl("https://abc.supabase.co/storage/v1/x")).toBe(
    "https://abc.supabase.co/storage/v1/x",
  );
  expect(() => assertMediaUrl("http://abc.supabase.co/x")).toThrow(
    /not allowed/,
  );
  expect(() => assertMediaUrl("https://169.254.169.254/latest")).toThrow(
    /not allowed/,
  );
});

test("media links on the project's custom API domain are allowed over https only", async () => {
  const { assertMediaUrl } = await import("../src/media-source.ts");
  const before = process.env.PUBLIC_API_URL;
  process.env.PUBLIC_API_URL = "https://api.aios.co.il";

  try {
    expect(assertMediaUrl("https://api.aios.co.il/storage/v1/x")).toBe(
      "https://api.aios.co.il/storage/v1/x",
    );
    expect(() => assertMediaUrl("http://api.aios.co.il/storage/v1/x")).toThrow(
      /not allowed/,
    );
    expect(() => assertMediaUrl("https://evil.aios.co.il/x")).toThrow(
      /not allowed/,
    );
  } finally {
    if (before === undefined) {
      delete process.env.PUBLIC_API_URL;
    } else {
      process.env.PUBLIC_API_URL = before;
    }
  }
});

test("a clip run for a scene outside the run's tenant is refused before any provider call", async () => {
  const db = fakeDb({ still: new Uint8Array([1]) });
  let submitted = false;
  const provider: VideoProvider = {
    name: "kling",
    model: "m",
    estimate: () => ({ credits: 0, usd: 0 }),
    submit: async () => ((submitted = true), { jobId: "x" }),
    poll: async () => ({ status: "succeeded", bytes: new Uint8Array([0]) }),
  };
  await expect(
    generateClip({
      db,
      run: clipRun("s1", { tenant_id: "t2" }),
      provider,
      log: () => {},
    }),
  ).rejects.toThrow(/not in the run's tenant/);
  expect(submitted).toBe(false);
});
