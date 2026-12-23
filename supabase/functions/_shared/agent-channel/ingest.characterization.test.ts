// Characterization of ingest.ts: ingestChannelReply over 2,000 seeded
// callback payloads and stored worlds, recording each result (or error),
// every outbound request (as a sorted set, timestamps masked) and the
// warnings it logs. The digest was taken on the file before it was split
// into ingest/ and must not change.
import { assertEquals } from "jsr:@std/assert@1";
import { isolateEnv } from "./char-env.test-fixture.ts";
import type { Scenario } from "./direct-network.test-fixture.ts";
import { stamped } from "./parliament-network.test-fixture.ts";
import { storeFetch } from "./store-network.test-fixture.ts";
import { scenario } from "./ingest-scenarios.test-fixture.ts";
import type { CallbackPayload } from "./types.ts";

const RUNS = 2000;
// Digest updated for Hebrew-first brain route labels and outbound formatting.
// Digest updated: internal aiChat runs on Gemini, then OpenRouter, not OpenAI (OpenAI exit).
const EXPECTED =
  "89ae0057917e7bdf1c4f72113124177520581dce6c14dff37f8e8daab1c88969";
const START = Date.parse("2026-12-12T01:00:00.000Z");

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test("ingestChannelReply keeps its behaviour", async () => {
  const restoreEnv = isolateEnv({
    SUPABASE_URL: "http://sb.test",
    SUPABASE_SERVICE_ROLE_KEY: "svc-key",
  });
  let current: Scenario = scenario(0);
  const log: Array<unknown> = [];
  const RealDate = Date;
  const realFetch = globalThis.fetch;
  const realTimeout = globalThis.setTimeout;
  const realConsole = { warn: console.warn, error: console.error };
  class FakeDate extends RealDate {
    constructor(...args: Array<unknown>) {
      // deno-lint-ignore no-explicit-any
      super(...((args.length ? args : [START]) as [any]));
    }
    static override now() {
      return START;
    }
  }
  globalThis.Date = FakeDate as DateConstructor;
  // deno-lint-ignore no-explicit-any
  (globalThis as any).setTimeout = (fn: () => void) => realTimeout(fn, 0);
  console.warn = (...a: Array<unknown>) => log.push(["warn", ...a.map(String)]);
  console.error = (...a: Array<unknown>) =>
    log.push(["error", ...a.map(String)]);
  try {
    const { ingestChannelReply } = await import("./ingest.ts");
    const results: Array<string> = [];
    for (let i = 0; i < RUNS; i++) {
      current = scenario(i);
      log.length = 0;
      globalThis.fetch = storeFetch(() => current, log);
      let out: unknown;
      try {
        out = await ingestChannelReply(
          current.options?.payload as CallbackPayload,
        );
      } catch (e) {
        out = { error: e instanceof Error ? e.message : String(e) };
      }
      // Let background work finish inside its scenario.
      for (let t = 0; t < 5; t++) {
        await new Promise((resolve) => realTimeout(resolve, 0));
      }
      const calls = log.map((entry) => stamped(JSON.stringify(entry))).sort();
      results.push(stamped(JSON.stringify({ i, out, calls })));
    }
    assertEquals(results.length, RUNS);
    const digest = await sha256(results.join("\n"));
    assertEquals(digest, EXPECTED);
  } finally {
    restoreEnv();
    globalThis.Date = RealDate;
    globalThis.fetch = realFetch;
    globalThis.setTimeout = realTimeout;
    Object.assign(console, realConsole);
  }
});
