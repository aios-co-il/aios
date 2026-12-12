// Characterization of parliament.ts: every entry point over 1,200 seeded
// scenarios, recording each result (or error) and every outbound request as
// a sorted set with timestamps masked. The digest was taken on the file before it was split into
// parliament/ and must not change. The OpenAI key is cached per process, so
// OpenAI always fails here and its calls are left out of the record.
import { assertEquals } from "jsr:@std/assert@1";
import {
  type Scenario,
  recordingFetch,
} from "./direct-network.test-fixture.ts";
import { scenario } from "./parliament-scenarios.test-fixture.ts";
import { stamped, withoutOpenAI } from "./parliament-network.test-fixture.ts";

const RUNS = 1200;
const EXPECTED =
  "c0fb3f709c8bb85574f764c6fe52316222d6b9a59dbf10f19b3e5e2256d5c12c";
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

Deno.test("parliament.ts entry points keep their behaviour", async () => {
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
  let uuid = 0;
  const RealDate = Date;
  const realFetch = globalThis.fetch;
  const realTimeout = globalThis.setTimeout;
  const realUuid = crypto.randomUUID.bind(crypto);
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
  crypto.randomUUID = () =>
    `00000000-0000-4000-8000-${String(++uuid).padStart(12, "0")}`;
  console.warn = (...a: Array<unknown>) => log.push(["warn", ...a.map(String)]);
  console.error = (...a: Array<unknown>) =>
    log.push(["error", ...a.map(String)]);
  try {
    const parliament = await import("./parliament.ts");
    const results: Array<string> = [];
    for (let i = 0; i < RUNS; i++) {
      current = scenario(i);
      clock = START;
      uuid = 0;
      log.length = 0;
      globalThis.fetch = withoutOpenAI(recordingFetch(() => current, log));
      const sc = current;
      // deno-lint-ignore no-explicit-any
      const ctx: any = structuredClone(sc.ctx);
      const envKeys = { ...sc.env };
      if (sc.options?.brainAsProject) {
        Object.assign(envKeys, ctx.env);
      }
      for (const [k, v] of Object.entries(envKeys)) {
        Deno.env.set(k, v);
      }
      let out: unknown;
      try {
        out = await run(parliament, sc, ctx);
      } catch (e) {
        out = { error: e instanceof Error ? e.message : String(e) };
      }
      for (const k of Object.keys(envKeys)) {
        Deno.env.delete(k);
      }
      const calls = log.map((entry) => stamped(JSON.stringify(entry))).sort();
      results.push(stamped(JSON.stringify({ i, out, calls })));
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
    crypto.randomUUID = realUuid;
    Object.assign(console, realConsole);
  }
});

// deno-lint-ignore no-explicit-any
function run(p: any, sc: Scenario, ctx: any): Promise<unknown> {
  const o = sc.options ?? {};
  switch (sc.fn) {
    case "start":
      return p.startParliament(ctx);
    case "callback":
      return p.onParliamentCallback({
        tenantId: "t1",
        conversationId: "c1",
        origin: sc.provider,
        content: sc.extraPrompt,
        parliamentRunId: o.parliamentRunId,
        round: o.round,
      });
    case "cancel":
      return p.cancelParliament("c1");
    case "continue":
      return p.forceContinueParliament("c1");
    case "synthesize":
      return p.forceSynthesizeParliament("c1");
    default:
      return p.clarifyParliamentSeat("c1", sc.provider, sc.extraPrompt);
  }
}
