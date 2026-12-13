// Characterization of get-calendar-events: seeded callers, shared-calendar
// access, stored tokens, refresh answers, calendar lists and events
// (events-scenarios.test-fixture.ts) go through std's serve loop at a fixed
// moment; every response, network call (raw bodies too, since the recorder
// masks times) and log line is hashed into one digest pinned on the handler
// before it was split.
import { assertEquals } from "jsr:@std/assert@1";

import { stdServedHandler } from "../create-org-for-client/std-served-handler.test-fixture.ts";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { NOW, scenario } from "./events-scenarios.test-fixture.ts";

const RUNS = Number(Deno.env.get("GCE_RUNS") ?? 1500);
const DIGEST =
  "6a8204f52895b52b87947000afe4f209c2476890f5d433f7ecefca9f8c012539";
const ENV: Record<string, string> = {
  SUPABASE_URL: "http://supabase.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  SUPABASE_ANON_KEY: "anon-key",
  GOOGLE_CLIENT_ID: "gid",
  GOOGLE_CLIENT_SECRET: "gsecret",
};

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
    return JSON.stringify({
      status: response.status,
      headers: [...response.headers].filter(([k]) => k !== "date"),
      body: await response.text(),
      calls: network.calls,
      raw,
      logs,
    });
  } finally {
    globalThis.fetch = recorded;
    network.restore();
    thaw();
    [console.log, console.error, console.warn] = saved;
  }
}

Deno.test("get-calendar-events keeps its behaviour", async () => {
  const before = Object.fromEntries(
    Object.keys(ENV).map((k) => [k, Deno.env.get(k)]),
  );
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
