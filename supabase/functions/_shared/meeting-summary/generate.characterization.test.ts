// Characterization of meeting-summary/generate.ts before its split: seeded
// keys, transcripts and provider answers (OpenRouter, OpenAI, gpt-4o-mini
// chunks) run through generateMeetingSummary, and every request, result and
// error is hashed into one digest.
import { assertEquals } from "jsr:@std/assert@1";
import { pick, rng } from "../testing/seeded.ts";
import * as generate from "./generate.ts";

const RUNS = 300;
const DIGEST =
  "b71ebd32af194b3b1a2d81ea0e3460e42c9cae6b55fa52f83a2bc2573a5d5abf";

async function sha(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function answer(r: () => number, n: number): Response {
  const status = pick(r, [200, 200, 200, 200, 429, 402, 500]);
  if (status !== 200) {
    return new Response("err " + n, { status });
  }
  const content = r() < 0.1 ? "" : `## סיכום ${n}`;
  return Response.json({
    choices: [{ message: { content }, finish_reason: "stop" }],
    usage: { prompt_tokens: 5, completion_tokens: 2 },
  });
}

function transcript(r: () => number): string {
  const size = pick(r, [40, 2_000, 20_000, 30_000]);
  const timed = r() < 0.4;
  const lines: Array<string> = [];
  let length = 0;
  while (length < size) {
    const words = "מילה ".repeat(1 + Math.floor(r() * (timed ? 3 : 60)));
    const speaker = pick(r, ["דנה", "Or", "איתי"]);
    const second = lines.length * 2;
    const line = timed
      ? `[${Math.floor(second / 60)}:${String(second % 60).padStart(2, "0")}] ${speaker}: ${words}`
      : pick(r, ["דנה: ", "Speaker: ", ""]) + words;
    lines.push(line);
    length += line.length + 1;
  }
  return lines.join("\n");
}

async function trace(seed: number): Promise<string> {
  const r = rng(seed * 6271 + 5);
  const log: Array<unknown> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (url, init) => {
    if (String(url).includes("/rest/v1/ai_usage_log")) {
      return Promise.resolve(new Response(null, { status: 201 }));
    }
    log.push([String(url), init?.headers, init?.body]);
    return Promise.resolve(answer(r, log.length));
  };
  const platform = r() < 0.7 ? "platform-" + seed : undefined;
  if (platform) {
    Deno.env.set("OPENAI_API_KEY", platform);
  } else {
    Deno.env.delete("OPENAI_API_KEY");
  }
  try {
    const result = await generate
      .generateMeetingSummary(
        {
          openaiKey: "tenant-oa-" + seed,
          openRouterKey: r() < 0.5 ? "or-" + seed : "",
          tenantId: "tenant-" + (seed % 4),
        },
        transcript(r),
        pick(r, ["", "פגישה עם Acme"]),
        pick(r, ["", "\nהתמקד בתקציב"]),
      )
      .catch((e: Error) => [
        e.name,
        e.message,
        e instanceof generate.AiHttpError ? e.status : null,
      ]);
    return JSON.stringify([generate.FALLBACK_SUMMARY_MODEL, result, log]);
  } finally {
    globalThis.fetch = realFetch;
  }
}

/** Env keys the summary models read; cleared for the test and put back after it. */
const MODEL_ENV = [
  "OPENAI_API_KEY",
  "MEETING_SUMMARY_MODEL",
  "MEETING_SUMMARY_OPENAI_MODEL",
];

function isolateEnv(): Map<string, string | undefined> {
  const saved = new Map(MODEL_ENV.map((k) => [k, Deno.env.get(k)]));
  for (const key of MODEL_ENV) {
    Deno.env.delete(key);
  }
  return saved;
}

function restoreEnv(saved: Map<string, string | undefined>): void {
  for (const [key, value] of saved) {
    if (value === undefined) {
      Deno.env.delete(key);
    } else {
      Deno.env.set(key, value);
    }
  }
}

Deno.test("generateMeetingSummary keeps its behaviour", async () => {
  const savedEnv = isolateEnv();
  const quiet = [console.error, console.warn, console.log];
  console.error = console.warn = console.log = () => {};
  try {
    const traces: Array<string> = [];
    for (let i = 0; i < RUNS; i++) {
      traces.push(await sha(await trace(i)));
    }
    assertEquals(await sha(traces.join("\n")), DIGEST);
  } finally {
    restoreEnv(savedEnv);
    [console.error, console.warn, console.log] = quiet;
  }
});
