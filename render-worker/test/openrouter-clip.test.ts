// Characterization of how an OpenRouter clip is shaped and priced: lengths and aspects per
// model family, the request body, estimates and the fallback order on submit. The digest
// pins 600 seeded runs, so moving this code cannot change it.
import { createHash } from "node:crypto";
import { afterEach, expect, test, vi } from "vitest";
import { openRouterProvider } from "../src/providers/openrouter.ts";
import {
  openRouterAspect,
  openRouterClipBody,
  openRouterClipSeconds,
} from "../src/providers/openrouter-clip.ts";

const DIGEST =
  "c86cc85a66ed9315fbf04c99f7ca00a1f4c5bf12c69eab667beb1f3f4d3162a4";
const MODELS = [
  "google/veo-3.1",
  "google/veo-3.1-fast",
  "google/veo-3.1-lite",
  "kwaivgi/kling-v3.0-std",
  "bytedance/seedance-2.5",
  "x-ai/grok-imagine-video",
  "Google/VEO-x",
  "",
  undefined,
] as const;
const SECONDS = [0, 1, 2, 3, 4, 4.2, 5, 6, 7, 8, 9, 14.5, 16, 31, -3, "6", "x"];
const ASPECTS = ["16:9", "9:16", "1:1", "4:5", undefined] as const;

function rng(seed: number) {
  let state = Math.imul(seed + 1, 2654435761) >>> 0;
  return <T>(list: ReadonlyArray<T>): T => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return list[state % list.length];
  };
}

function outcome<T>(run: () => T) {
  try {
    return { ok: run() };
  } catch (error) {
    return { error: (error as Error).message };
  }
}

afterEach(() => {
  vi.unstubAllEnvs();
});

async function runSeed(seed: number) {
  const pick = rng(seed);
  const envModel = pick(["", "kwaivgi/kling-v3.0-std", "google/veo-3.1"]);
  vi.stubEnv("OPENROUTER_VIDEO_MODEL", envModel);
  vi.stubEnv("OPENROUTER_TALKING_USD_PER_SECOND", pick(["", "0.5", "x"]));
  vi.stubEnv("OPENROUTER_VIDEO_USD_PER_SECOND", pick(["", "", "0.2"]));
  const model = pick(MODELS);
  const seconds = pick(SECONDS);
  const aspect = pick(ASPECTS);
  const talking = pick([true, false, false]);
  const refused = new Set(MODELS.filter(() => pick([true, false, false])));
  const broken = pick([...MODELS, "none"]);
  const calls: Array<unknown> = [];
  async function fetchImpl(url: string | URL | Request, init?: RequestInit) {
    const body = JSON.parse(String(init?.body ?? "{}"));
    calls.push([url, body]);
    if (body.model === broken) {
      return new Response(JSON.stringify({ error: "busy" }), { status: 500 });
    }
    if (refused.has(body.model)) {
      return new Response(
        JSON.stringify({
          error: { message: `No endpoints found for ${body.model}` },
        }),
        { status: 404 },
      );
    }
    return new Response(JSON.stringify({ id: `job-${body.model}` }));
  }
  const provider = openRouterProvider({
    apiKey: pick(["sk", "sk", null]),
    model: model ?? null,
    fetchImpl,
  });
  let submitted: unknown;
  try {
    submitted = await provider.submit({
      prompt: "p",
      imageUrl: pick(["https://x/a.png", undefined]),
      durationS: seconds as number,
      aspect,
      talking,
    });
  } catch (error) {
    submitted = { error: (error as Error).message };
  }
  return [
    seed,
    openRouterClipSeconds(seconds),
    openRouterClipSeconds(seconds, model as string),
    openRouterAspect(aspect),
    openRouterAspect(aspect, model as string),
    outcome(() =>
      openRouterClipBody({
        prompt: "p",
        imageUrl: pick(["https://x/b.png", undefined]),
        durationS: seconds as number,
        aspect,
        model: model as string,
        generateAudio: pick([
          true,
          false,
          undefined,
          "yes" as unknown as boolean,
        ]),
      }),
    ),
    provider.model,
    provider.talkingModel,
    provider.estimate({ durationS: seconds as number, talking }),
    submitted,
    calls,
  ];
}

test("OpenRouter clips keep their seeded shapes and prices", async () => {
  const lines: Array<string> = [];
  for (let seed = 0; seed < 600; seed++) {
    lines.push(JSON.stringify(await runSeed(seed)));
    vi.unstubAllEnvs();
  }
  const digest = createHash("sha256").update(lines.join("\n")).digest("hex");
  expect(digest).toBe(DIGEST);
});

const POLL_DIGEST =
  "06fbdb88a849d1edd973d6242e2a21de0d84cc0ef12dd29ccc7dbfbcb5414754";

async function pollSeed(seed: number) {
  const pick = rng(seed);
  vi.stubEnv("OPENROUTER_API_BASE", pick(["", "https://or.test/v1/"]));
  const status = pick([200, 200, 200, 429]);
  const job = pick([
    "completed",
    "completed",
    "failed",
    "cancelled",
    "canceled",
    "expired",
    "queued",
    undefined,
  ]);
  const error = pick([
    undefined,
    "boom",
    { message: "bad prompt" },
    { code: 1 },
    "e".repeat(300),
  ]);
  const cost = pick([undefined, 0, 0.42, "1.5", "x", -1, "1e999"]);
  const download = pick([200, 200, 404]);
  const calls: Array<unknown> = [];
  async function fetchImpl(url: string | URL | Request, init?: RequestInit) {
    calls.push([String(url), new Headers(init?.headers).get("Authorization")]);
    if (String(url).includes("/content")) {
      return new Response(new Uint8Array([seed % 256, 7]), {
        status: download,
      });
    }
    return new Response(
      JSON.stringify({ status: job, error, usage: { cost } }),
      { status },
    );
  }
  const provider = openRouterProvider({
    apiKey: pick(["sk", "sk", null]),
    fetchImpl,
  });
  try {
    const result = await provider.poll(pick(["job 1", "j/2", "j3"]));
    return [
      seed,
      { ...result, bytes: result.bytes && [...result.bytes] },
      calls,
    ];
  } catch (thrown) {
    return [seed, { error: (thrown as Error).message }, calls];
  }
}

test("OpenRouter polls keep their seeded outcomes", async () => {
  const lines: Array<string> = [];
  for (let seed = 0; seed < 600; seed++) {
    lines.push(JSON.stringify(await pollSeed(seed)));
    vi.unstubAllEnvs();
  }
  const digest = createHash("sha256").update(lines.join("\n")).digest("hex");
  expect(digest).toBe(POLL_DIGEST);
});
