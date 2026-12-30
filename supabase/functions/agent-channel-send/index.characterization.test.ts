// Characterization of agent-channel-send: the served handler over 4,000
// seeded requests and stored worlds, recording each response and every
// outbound request (as a sorted set, timestamps masked). The digest was
// taken before the split. Replay now refuses 50 incomplete stored receipts;
// all other seeded responses and every outbound request are unchanged.
import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";
import { StoredDispatchError } from "../_shared/agent-channel/dispatch-contract.ts";
import { isolateEnv } from "../_shared/agent-channel/char-env.test-fixture.ts";
import {
  recordingFetch,
  type Scenario,
} from "../_shared/agent-channel/direct-network.test-fixture.ts";
import { prng } from "../_shared/agent-channel/direct-worlds.test-fixture.ts";
import {
  stamped,
  withoutOpenAI,
} from "../_shared/agent-channel/parliament-network.test-fixture.ts";
import {
  handlerAnswers,
  handlerEnv,
  handlerFailures,
  handlerRows,
} from "./handler-world.test-fixture.ts";
import { request } from "./handler-request.test-fixture.ts";

const RUNS = 4000;
// Digest updated for Hebrew-first default brain route seeds.
// Digest updated: internal aiChat runs on Gemini, then OpenRouter, not OpenAI (OpenAI exit).
// Digest updated: internal aiChat falls to OpenAI when Gemini and OpenRouter are missing.
const EXPECTED =
  "5554787680a57ba8d6e107927373490a24d4cf0e5052df7d3dcd8384f445a544";
const START = Date.parse("2026-12-12T01:00:00.000Z");

const BASE_ENV = {
  SUPABASE_URL: "http://sb.test",
  SUPABASE_SERVICE_ROLE_KEY: "svc-key",
  SUPABASE_ANON_KEY: "anon-key",
};

type Handler = (req: Request) => Response | Promise<Response>;

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Scenario number `seed`: the stored world and the request to serve. */
function scenario(seed: number) {
  const r = prng(seed + 31);
  const world: Scenario = {
    fn: "serve",
    provider: "cursor",
    ctx: {},
    env: handlerEnv(r),
    rows: handlerRows(r),
    answers: handlerAnswers(r),
    fail: handlerFailures(r),
  };
  return { world, req: request(r) };
}

Deno.test("agent-channel-send keeps its behaviour", async () => {
  const restoreEnv = isolateEnv(BASE_ENV);
  const log: Array<unknown> = [];
  const RealDate = Date;
  const realFetch = globalThis.fetch;
  const realTimeout = globalThis.setTimeout;
  const realServe = Deno.serve;
  const realUuid = crypto.randomUUID;
  const realConsole = {
    warn: console.warn,
    error: console.error,
    log: console.log,
  };
  using time = new FakeTime();
  void time;

  class FakeDate extends RealDate {
    constructor(...args: Array<unknown>) {
      super(...((args.length ? args : [START]) as [number]));
    }
    static override now() {
      return START;
    }
  }
  let handler: Handler | null = null;
  globalThis.Date = FakeDate as DateConstructor;
  Reflect.set(globalThis, "setTimeout", (fn: () => void) => realTimeout(fn, 0));
  Reflect.set(Deno, "serve", (h: Handler) => {
    handler = h;
    return { finished: Promise.resolve(), shutdown: () => Promise.resolve() };
  });
  console.warn = (...a: Array<unknown>) => log.push(["warn", ...a.map(String)]);
  console.error = (...a: Array<unknown>) =>
    log.push(["error", ...a.map(String)]);
  console.log = (...a: Array<unknown>) => log.push(["log", ...a.map(String)]);
  try {
    await import("./index.ts");
    const serve = handler as Handler | null;
    if (!serve) {
      throw new Error("index.ts did not call Deno.serve");
    }

    const results: Array<string> = [];
    let replayRefusals = 0;

    for (let i = 0; i < RUNS; i++) {
      const { world, req } = scenario(i);
      const restoreRun = isolateEnv({ ...BASE_ENV, ...world.env });
      let uuid = 0;
      crypto.randomUUID = () =>
        `00000000-0000-4000-8000-${String(++uuid).padStart(12, "0")}` as `${string}-${string}-${string}-${string}-${string}`;
      log.length = 0;
      globalThis.fetch = withoutOpenAI(recordingFetch(() => world, log));
      let out: unknown;
      try {
        const headers: Record<string, string> = {
          "content-type": "application/json",
        };
        if (req.auth) {
          headers.authorization = req.auth;
        }
        const res = await serve(
          new Request("http://fn.test/agent-channel-send", {
            method: req.method,
            headers,
            body: req.method === "POST" ? req.raw : undefined,
          }),
        );
        const body = await res.text();
        out = { status: res.status, body };

        if (
          res.status === 409 &&
          JSON.parse(body).code === StoredDispatchError.code
        ) {
          assertEquals(JSON.parse(body), {
            error: new StoredDispatchError().message,
            code: StoredDispatchError.code,
          });
          replayRefusals++;
        }
      } catch (e) {
        out = { error: e instanceof Error ? e.message : String(e) };
      }
      for (let t = 0; t < 5; t++) {
        await new Promise((resolve) => realTimeout(resolve, 0));
      }
      restoreRun();
      const calls = log.map((entry) => stamped(JSON.stringify(entry))).sort();
      results.push(stamped(JSON.stringify({ i, out, calls })));
    }

    const digest = await sha256(results.join("\n"));

    assertEquals(replayRefusals, 50);
    assertEquals(digest, EXPECTED);
  } finally {
    restoreEnv();
    globalThis.Date = RealDate;
    globalThis.fetch = realFetch;
    globalThis.setTimeout = realTimeout;
    Reflect.set(Deno, "serve", realServe);
    crypto.randomUUID = realUuid;
    Object.assign(console, realConsole);
  }
});
