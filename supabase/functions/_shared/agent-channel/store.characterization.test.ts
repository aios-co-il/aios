// Characterization of store.ts: every exported helper over 1,500 seeded
// scenarios against a real supabase-js client, recording each result (or
// error) and every outbound request as a sorted set with timestamps masked.
// The digest was taken on the file before it was split into store/ and
// must not change.
import { assertEquals } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { isolateEnv } from "./char-env.test-fixture.ts";
import type { Scenario } from "./direct-network.test-fixture.ts";
import { stamped } from "./parliament-network.test-fixture.ts";
import { storeFetch } from "./store-network.test-fixture.ts";
import { scenario } from "./store-scenarios.test-fixture.ts";
import { runStore } from "./store-runs.test-fixture.ts";

const RUNS = 1500;
// Digest updated: internal aiChat runs on Gemini, then OpenRouter, not OpenAI (OpenAI exit).
const EXPECTED =
  "85a0d56bd2547f3db2a21147653a77275f0c4a00a094b953603ed88129e022d7";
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

Deno.test("store.ts helpers keep their behaviour", async () => {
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
    const store = await import("./store.ts");
    const results: Array<string> = [];
    for (let i = 0; i < RUNS; i++) {
      current = scenario(i);
      log.length = 0;
      globalThis.fetch = storeFetch(() => current, log);
      const sb = createClient("http://sb.test", "svc-key", {
        auth: { persistSession: false },
      });
      let out: unknown;
      try {
        out = await runStore(store, sb, current);
      } catch (e) {
        out = { error: e instanceof Error ? e.message : String(e) };
      }
      // Let background work (chat topic naming) finish inside its scenario.
      for (let t = 0; t < 5; t++) {
        await new Promise((resolve) => realTimeout(resolve, 0));
      }
      const calls = log.map((entry) => stamped(JSON.stringify(entry))).sort();
      results.push(stamped(JSON.stringify({ i, out, calls })));
    }
    assertEquals(results.length, RUNS);
    assertEquals(await sha256(results.join("\n")), EXPECTED);
  } finally {
    restoreEnv();
    globalThis.Date = RealDate;
    globalThis.fetch = realFetch;
    globalThis.setTimeout = realTimeout;
    Object.assign(console, realConsole);
  }
});
