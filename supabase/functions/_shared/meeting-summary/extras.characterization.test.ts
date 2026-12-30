// Characterization of meeting-summary/extras.ts before its split: seeded
// summaries, dates, provider answers and recording rows run through both
// exports, and the requests, results and errors are hashed into one digest.
import { assertEquals } from "jsr:@std/assert@1";
import { pick, rng } from "../testing/seeded.ts";
import type { DbClient } from "../supabase-clients.ts";
import * as extras from "./extras.ts";

const RUNS = 300;
const DIGEST =
  "8a3a78230eedfb22c75629ba774125aba3bbea61d085b386ed74f9f58fc8f231";

async function sha(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function answer(r: () => number): Response {
  const kind = pick(r, ["ok", "ok", "bad-json", "no-content", "500"]);
  if (kind === "500") {
    return new Response("boom " + "x".repeat(400), { status: 500 });
  }
  if (kind === "no-content") {
    return Response.json({ choices: [{ message: {} }] });
  }
  const tasks = pick(r, [
    [],
    [{ title: "לשלוח הצעה", owner: "דנה", due_date: null, due_text: null }],
    [{ title: "x", owner: null, due_date: "2026-12-20", due_text: "רביעי" }],
  ]);
  const content =
    kind === "bad-json" ? "{" : JSON.stringify({ short: "• קצר", tasks });
  return Response.json({
    choices: [{ message: { content } }],
    usage: pick(r, [undefined, { prompt_tokens: 10, completion_tokens: 3 }]),
  });
}

function db(r: () => number, log: Array<unknown>): DbClient {
  const row = pick(r, [null, { start_time: "2026-12-09T22:30:00Z" }, {}]);
  const error = r() < 0.2 ? { message: "db down" } : null;
  const query = {
    select: (...a: Array<unknown>) => (log.push(["select", a]), query),
    eq: (...a: Array<unknown>) => (log.push(["eq", a]), query),
    maybeSingle: () => Promise.resolve({ data: row, error }),
  };
  // No org chose its keys, so each runs on the platform key.
  const noChoice = {
    select: () => noChoice,
    eq: () => noChoice,
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
  };
  return {
    from: (t: string) =>
      t === "org_ai_keys" ? noChoice : (log.push(["from", t]), query),
  } as unknown as DbClient;
}

async function trace(seed: number): Promise<string> {
  const r = rng(seed * 4219 + 11);
  const log: Array<unknown> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (url, init) => {
    if (String(url).includes("/rest/v1/ai_usage_log")) {
      return Promise.resolve(new Response(null, { status: 201 }));
    }
    log.push(["fetch", String(url), init?.headers, init?.body]);
    return Promise.resolve(answer(r));
  };
  const key = r() < 0.15 ? undefined : "oa-" + seed;
  if (key) {
    Deno.env.set("OPENAI_API_KEY", key);
  } else {
    Deno.env.delete("OPENAI_API_KEY");
  }
  const summary = "## סיכום " + "א".repeat(Math.floor(r() * 50));
  try {
    const viaRecording = await extras.summaryExtrasForRecording(
      db(r, log),
      "tenant-" + (seed % 3),
      "rec-" + seed,
      summary,
    );
    const direct = await extras
      .deriveSummaryExtras({
        apiKey: "k",
        tenantId: "t",
        summary,
        meetingDate: pick(r, [null, "2026-01-02"]),
      })
      .catch((e: Error) => "error: " + e.message);
    return JSON.stringify([
      extras.SUMMARY_EXTRAS_SYSTEM_PROMPT,
      viaRecording,
      direct,
      log,
    ]);
  } finally {
    globalThis.fetch = realFetch;
  }
}

/** Env keys the summary models read; cleared for the test and put back after it. */
const MODEL_ENV = [
  "OPENAI_API_KEY",
  "MEETING_SUMMARY_MODEL",
  "MEETING_SUMMARY_OPENAI_MODEL",
  "MEETING_SUMMARY_EXTRAS_MODEL",
  "MEETING_SUMMARY_EXTRAS_RETRY_DELAY_MS",
];

function isolateEnv(): Map<string, string | undefined> {
  const saved = new Map(MODEL_ENV.map((k) => [k, Deno.env.get(k)]));
  for (const key of MODEL_ENV) {
    Deno.env.delete(key);
  }
  Deno.env.set("MEETING_SUMMARY_EXTRAS_RETRY_DELAY_MS", "0");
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

Deno.test("meeting-summary extras keeps its behaviour", async () => {
  const savedEnv = isolateEnv();
  const errorLog = console.error;
  console.error = () => {};
  try {
    const traces: Array<string> = [];
    for (let i = 0; i < RUNS; i++) {
      traces.push(await sha(await trace(i)));
    }
    assertEquals(await sha(traces.join("\n")), DIGEST);
  } finally {
    restoreEnv(savedEnv);
    console.error = errorLog;
  }
});
