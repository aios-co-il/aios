// Characterization of direct.ts: every launcher over 1,500 seeded scenarios,
// recording each result (or error) and every outbound request
// (as a sorted set: concurrent reads may leave in either order). The digest was
// taken on the file before it was split into direct/ and must not change.
import { assertEquals } from "jsr:@std/assert@1";
import {
  type Scenario,
  recordingFetch,
} from "./direct-network.test-fixture.ts";
import { scenario } from "./direct-scenarios.test-fixture.ts";

const RUNS = 1500;
const EXPECTED =
  "2d550519f7ed365513bb684a8ee89630912352e032a4bd05ddf29cb92b5335fc";
const BASE_ENV = {
  SUPABASE_URL: "http://sb.test",
  SUPABASE_SERVICE_ROLE_KEY: "svc-key",
  GITHUB_REPO: "acme/app",
};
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

Deno.test("direct.ts launchers keep their behaviour", async () => {
  // Restored afterwards: later test files read these at call time.
  const savedEnv = Object.keys(BASE_ENV).map(
    (k) => [k, Deno.env.get(k)] as const,
  );
  for (const [k, v] of Object.entries(BASE_ENV)) {
    Deno.env.set(k, v);
  }
  let current: Scenario = scenario(0);
  const log: Array<unknown> = [];
  let clock = START;
  const RealDate = Date;
  const realFetch = globalThis.fetch;
  const realTimeout = globalThis.setTimeout;
  const realConsole = { warn: console.warn, error: console.error };
  class FakeDate extends RealDate {
    constructor(...args: Array<unknown>) {
      // deno-lint-ignore no-explicit-any
      super(...((args.length ? args : [clock]) as [any]));
    }
    static override now() {
      return clock;
    }
  }
  globalThis.Date = FakeDate as DateConstructor;
  // deno-lint-ignore no-explicit-any
  (globalThis as any).setTimeout = (fn: () => void, ms = 0) => {
    clock += Number(ms) || 0;
    return realTimeout(fn, 0);
  };
  console.warn = (...a: Array<unknown>) => log.push(["warn", ...a.map(String)]);
  console.error = (...a: Array<unknown>) =>
    log.push(["error", ...a.map(String)]);
  try {
    const direct = await import("./direct.ts");
    const results: Array<string> = [];
    for (let i = 0; i < RUNS; i++) {
      current = scenario(i);
      clock = START;
      log.length = 0;
      globalThis.fetch = recordingFetch(() => current, log);
      for (const k of Object.keys(current.env)) {
        Deno.env.set(k, current.env[k]);
      }
      // deno-lint-ignore no-explicit-any
      const ctx: any = structuredClone(current.ctx);
      const sc = current;
      let out: unknown;
      try {
        out = await run(direct, sc, ctx);
      } catch (e) {
        out = { error: e instanceof Error ? e.message : String(e) };
      }
      for (const k of Object.keys(sc.env)) {
        Deno.env.delete(k);
      }
      // Concurrent reads (Carmen identity) may leave in either order, so
      // the requests are compared as a sorted set.
      const calls = log.map((entry) => JSON.stringify(entry)).sort();
      results.push(JSON.stringify({ i, out, calls }));
    }
    assertEquals(results.length, RUNS);
    assertEquals(await sha256(results.join("\n")), EXPECTED);
  } finally {
    for (const [k, v] of savedEnv) {
      if (v === undefined) {
        Deno.env.delete(k);
      } else {
        Deno.env.set(k, v);
      }
    }
    globalThis.Date = RealDate;
    globalThis.fetch = realFetch;
    globalThis.setTimeout = realTimeout;
    Object.assign(console, realConsole);
  }
});

// deno-lint-ignore no-explicit-any
function run(direct: any, sc: Scenario, ctx: any): Promise<unknown> {
  switch (sc.fn) {
    case "cloud":
      return direct.launchCloudDirect(
        ctx,
        sc.provider,
        sc.extraPrompt,
        sc.parliament,
        sc.options,
      );
    case "seat":
      return direct.launchParliamentSeat(
        ctx,
        sc.provider,
        sc.extraPrompt ?? "Seat prompt.",
        sc.parliament ?? { runId: "pr-0", round: 1 },
      );
    case "claude":
      return direct.launchClaude(ctx, sc.extraPrompt, sc.options);
    case "chatgpt":
      return direct.launchChatgpt(ctx);
    default:
      return direct.launchWorkspaceAgent(
        ctx,
        sc.provider,
        sc.extraPrompt,
        sc.parliament,
      );
  }
}
