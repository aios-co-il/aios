// Pins what reference analysis sends to the model APIs and returns, over a grid of inputs,
// so moving its code between files cannot change behaviour unnoticed.
import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  describeShots,
  normalizeFrames,
  proposeStoryboard,
} from "../src/analysis.ts";
import { transcribe } from "../src/reference-transcribe.ts";
import { costOfUsage } from "../src/reference-chat.ts";

type Recorded = Array<unknown>;

/** Turns a request body into plain data: JSON text parsed, form fields listed. */
async function plainBody(body: unknown) {
  if (body instanceof FormData) {
    const fields: Array<unknown> = [];
    for (const [name, value] of body.entries()) {
      fields.push(
        typeof value === "string"
          ? [name, value]
          : [name, value.size, value.type],
      );
    }
    return fields;
  }
  return typeof body === "string" ? JSON.parse(body) : body;
}

/** Replaces fetch with one that records each call and answers with the next reply. */
function fakeFetch(log: Recorded, replies: Array<[number, unknown]>) {
  let next = 0;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    log.push([url, init.method, init.headers, await plainBody(init.body)]);
    const [status, body] = replies[next++] ?? [500, "none"];
    return new Response(
      typeof body === "string" ? body : JSON.stringify(body),
      { status },
    );
  });
}

/** Runs one call and records its result or error message. */
async function settle(log: Recorded, run: () => Promise<unknown>) {
  try {
    log.push(["ok", await run()]);
  } catch (error) {
    log.push(["error", (error as Error).message]);
  }
}

const shots = [
  { index: 1, start: 0, end: 2.5, duration: 2.5 },
  { index: 2, start: 2.5, end: 4, duration: 1.5, shot_type: "POV" },
  { index: 3, start: 4, end: 40, duration: 36, motion: "pan left" },
];
/** A chat completion whose message is `content` as JSON. */
function chat(content: unknown, usage?: unknown) {
  return {
    choices: [{ message: { content: JSON.stringify(content) } }],
    usage,
  };
}
const usage = { prompt_tokens: 1200, completion_tokens: 340 };
const words = [{ text: "שלום", start: 0, end: 0.4, type: "word" }];

/** Every scenario, recorded in order. */
async function recordAll() {
  const log: Recorded = [];
  const audio = new Uint8Array([1, 2, 3, 4]);
  const keySets = [
    { elevenLabsKey: "el", openaiKey: "oa" },
    { elevenLabsKey: null, openaiKey: "oa" },
    { elevenLabsKey: "el", openaiKey: null },
    {},
  ];
  const transcriptReplies: Array<Array<[number, unknown]>> = [
    [[200, { language_code: "he", text: "שלום", words }]],
    [
      [500, "down"],
      [200, { language: "en", text: "hi", words }],
    ],
    [[200, {}]],
    [
      [401, "no"],
      [500, "bad"],
    ],
  ];
  for (const keys of keySets) {
    for (const replies of transcriptReplies) {
      fakeFetch(log, replies);
      await settle(log, () => transcribe(audio, keys));
    }
  }
  const frames = [
    new Uint8Array([9]),
    new Uint8Array([8, 7]),
    new Uint8Array([]),
  ];
  const described = [
    chat(
      { shots: [{ index: 2, description: "a cup", motion: "zoom" }] },
      usage,
    ),
    chat({ shots: "nope" }),
    chat({
      shots: [{ description: "first" }, { index: "3", shot_type: "Wide shot" }],
    }),
  ];
  for (const reply of described) {
    fakeFetch(log, [[200, reply]]);
    await settle(log, () => describeShots("oa", shots, frames));
  }
  fakeFetch(log, [[429, "slow down ".repeat(50)]]);
  await settle(log, () => describeShots("oa", shots, frames));
  const plans = [
    chat(
      {
        concept: { name: "x" },
        frames: [{ title: " Pixar day ", voiceover: " קול " }],
      },
      usage,
    ),
    chat({ frames: null }),
    chat({}),
  ];
  for (const brief of ["מרפאת שיניים", ""]) {
    for (const reply of plans) {
      fakeFetch(log, [[200, reply]]);
      const withText = shots.map((shot, i) => ({
        ...shot,
        transcript: i ? "a b c" : undefined,
      }));
      await settle(log, () =>
        proposeStoryboard("oa", { shots: withText, brief }),
      );
    }
  }
  log.push(
    normalizeFrames([{ shot: "Disney castle", duration: 99 }, null], shots),
  );
  log.push([
    costOfUsage(usage),
    costOfUsage(null),
    costOfUsage({}),
    costOfUsage({ completion_tokens: 7 }),
  ]);
  return log;
}

describe("reference analysis (characterization)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends and returns exactly what it did before the split", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const log = await recordAll();
    const digest = createHash("sha256")
      .update(JSON.stringify(log))
      .digest("hex");
    expect(log.length).toBeGreaterThan(40);
    expect(digest).toBe(
      "478966d66c6933a2d01f24c02b691c809d397871a72a37b96a0c580ac04a749e",
    );
  });
});
