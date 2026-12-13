// Characterization of google-calendar-watch: seeded callers (cron and
// signed-in users), stored tokens, refresh answers and Google watch answers
// (watch-scenarios.test-fixture.ts) go through std's serve loop at a fixed
// moment; every response, network call (raw bodies too, since the recorder
// masks times) and log line is hashed into one digest pinned on the handler
// before it was split.
import { assertEquals } from "jsr:@std/assert@1";

import { stdServedHandler } from "../create-org-for-client/std-served-handler.test-fixture.ts";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { NOW, scenario } from "./watch-scenarios.test-fixture.ts";

const RUNS = Number(Deno.env.get("GCW_RUNS") ?? 1500);
const DIGEST =
  "eaaeeb0ac981deee65a21e7bbb5f8f64c8eb8f64f64320f5b257a300111d2fcf";
const ENV: Record<string, string> = {
  SUPABASE_URL: "http://supabase.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  SUPABASE_ANON_KEY: "anon-key",
  GOOGLE_CLIENT_ID: "gid",
  GOOGLE_CLIENT_SECRET: "gsecret",
};

/** Env the watch reads that another test file may have left set. */
const CLEARED = ["PUBLIC_API_URL"];

type Handler = (req: Request) => Promise<Response>;

/** Waits until the fire-and-forget sync trigger has been sent. */
async function settle(calls: Array<unknown>): Promise<void> {
  let quiet = 0;
  let seen = calls.length;
  for (let tick = 0; tick < 200 && quiet < 10; tick++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    quiet = calls.length === seen ? quiet + 1 : 0;
    seen = calls.length;
  }
}

async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Freezes "now" for the run. */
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
  const realUuid = crypto.randomUUID;
  let uuids = 0;
  crypto.randomUUID = () =>
    `00000000-0000-4000-8000-${String(seed * 10 + uuids++).padStart(12, "0")}`;
  const network = recordNetwork(routes);
  const recorded = globalThis.fetch;
  const raw: Array<string> = [];
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    raw.push(
      `${req.method} ${req.url} ${req.body ? await req.clone().text() : ""}`,
    );
    return recorded(input, init);
  };
  try {
    const response = await handler(request);
    const body = await response.text();
    await settle(network.calls);
    return JSON.stringify({
      status: response.status,
      headers: [...response.headers].filter(([k]) => k !== "date"),
      body,
      calls: network.calls,
      raw,
      logs,
    });
  } finally {
    globalThis.fetch = recorded;
    network.restore();
    thaw();
    crypto.randomUUID = realUuid;
    [console.log, console.error, console.warn] = saved;
  }
}

Deno.test("google-calendar-watch keeps its behaviour", async () => {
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
