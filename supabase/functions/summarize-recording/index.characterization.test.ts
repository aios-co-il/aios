// Characterization of summarize-recording: seeded callers, bodies and worlds
// (summarize-scenarios.test-fixture.ts) go through std's real serve loop at a
// fixed moment; the response, every database, auth, storage and model call
// (including the background summary, waited out) and each log line are hashed
// into one digest pinned on the handler before it was split.
import { assertEquals } from "jsr:@std/assert@1";

import { stdServedHandler } from "../create-org-for-client/std-served-handler.test-fixture.ts";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { scenario } from "./summarize-scenarios.test-fixture.ts";

const RUNS = Number(Deno.env.get("SUMREC_RUNS") ?? 600);
// Digest updated: internal aiChat runs on Gemini, then OpenRouter, not OpenAI (OpenAI exit).
// Retaken when it began reading whose keys the org runs on (org_ai_keys); nothing else differed.
// Digest updated: internal aiChat falls to OpenAI when Gemini and OpenRouter are missing.
const DIGEST =
  "cd441c109fb9a88b70d5b50f97ad300cecfbb729dcbcd0c5274c45cfef8f2160";
const NOW = Date.parse("2026-12-12T10:00:00Z");
const ENV: Record<string, string> = {
  SUPABASE_URL: "http://supabase.test",
  SUPABASE_ANON_KEY: "anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  OPENAI_API_KEY: "platform-key",
  // A delayed extras retry would outlast settle() and leak into the next run.
  MEETING_SUMMARY_EXTRAS_RETRY_DELAY_MS: "0",
};

/** Env the summary path reads that another test file may have left set. */
const CLEARED = [
  "MEETING_SUMMARY_MODEL",
  "MEETING_SUMMARY_OPENAI_MODEL",
  "CLAUDE_SESSION_WORKER",
  "CLAUDE_SESSION_IDLE_HOURS",
  "CURSOR_MCP_BEARER",
  "ELEVENLABS_API_KEY",
  "VITE_APP_ENV",
  "APP_ENV",
  "ENVIRONMENT",
  "APP_URL",
];

type Handler = (req: Request) => Promise<Response>;

async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Freezes "now" so stamps and file names are the same every run. */
function freeze(): () => void {
  const RealDate = Date;
  class FixedDate extends RealDate {
    constructor(...args: Array<unknown>) {
      if (args.length === 0) {
        super(NOW);
      } else {
        super(...(args as [string]));
      }
    }
    static override now(): number {
      return NOW;
    }
  }
  globalThis.Date = FixedDate as DateConstructor;
  return () => {
    globalThis.Date = RealDate;
  };
}

/** Waits until background summary network and console output go quiet. */
async function settle(
  calls: Array<unknown>,
  logCount: () => number,
): Promise<void> {
  let quiet = 0;
  let seenCalls = calls.length;
  let seenLogs = logCount();
  for (let tick = 0; tick < 30_000 && quiet < 200; tick++) {
    await new Promise((resolve) => setTimeout(resolve, 1));
    const stableCalls = calls.length === seenCalls;
    const stableLogs = logCount() === seenLogs;
    quiet = stableCalls && stableLogs ? quiet + 1 : 0;
    seenCalls = calls.length;
    seenLogs = logCount();
  }
}

function stableJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableJson).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${stableJson(record[k])}`)
    .join(",")}}`;
}

async function run(handler: Handler, seed: number): Promise<string> {
  const { request, routes } = scenario(seed);
  const logs: Array<string> = [];
  const saved = [console.log, console.error, console.warn];
  console.log =
    console.error =
    console.warn =
      (...args: Array<unknown>) => {
        logs.push(
          args
            .map((a) => (a instanceof Error ? a.message : JSON.stringify(a)))
            .join(" "),
        );
      };
  const thaw = freeze();
  const network = recordNetwork(routes);
  try {
    const response = await handler(request);
    const body = await response.text();
    await settle(network.calls, () => logs.length);
    return JSON.stringify({
      status: response.status,
      headers: [...response.headers].filter(([k]) => k !== "date"),
      body,
      calls: network.calls.map(stableJson).sort(),
      logs: logs.slice().sort(),
    });
  } finally {
    network.restore();
    thaw();
    [console.log, console.error, console.warn] = saved;
  }
}

Deno.test("summarize-recording keeps its behaviour", async () => {
  const before = Object.fromEntries(
    [...Object.keys(ENV), ...CLEARED].map((k) => [k, Deno.env.get(k)]),
  );
  for (const k of CLEARED) {
    Deno.env.delete(k);
  }
  for (const [k, v] of Object.entries(ENV)) {
    Deno.env.set(k, v);
  }
  try {
    const handler = await stdServedHandler(() => import("./index.ts"));
    const traces: Array<string> = [];
    for (let seed = 0; seed < RUNS; seed++) {
      traces.push(await sha(await run(handler, seed)));
    }
    assertEquals(await sha(traces.join("\n")), DIGEST);
  } finally {
    for (const [k, v] of Object.entries(before)) {
      if (v === undefined) {
        Deno.env.delete(k);
      } else {
        Deno.env.set(k, v);
      }
    }
  }
});
