// Characterization of client-follow-up-worker: seeded requests, moments
// (weekday, before the 08:30 slot, Shabbat), client rows, teams, managers,
// claims and trigger-automation answers (cfw-world.test-fixture.ts) go through the served
// handler; every response, network call (raw bodies too, since the recorder
// masks times; reads sorted, since the worker reads in parallel; writes in
// order) and log line is hashed into one digest pinned on the handler before
// it was split.
import { assertEquals } from "jsr:@std/assert@1";

import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { scenario } from "./cfw-world.test-fixture.ts";

const RUNS = Number(Deno.env.get("CFW_RUNS") ?? 2000);
const DIGEST =
  "74fb2e667b3b791519610f288a3d2d2b7c424609edc8086ac91aad8b44901a40";
const ENV: Record<string, string> = {
  SUPABASE_URL: "http://supabase.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
};

type Handler = (req: Request) => Promise<Response>;

async function servedHandler(): Promise<Handler> {
  const deno = Deno as unknown as { serve: unknown };
  const realServe = deno.serve;
  let handler: Handler | undefined;
  deno.serve = (h: Handler) => {
    handler = h;
    return {};
  };
  try {
    await import("./index.ts");
  } finally {
    deno.serve = realServe;
  }
  if (!handler) {
    throw new Error("index.ts did not call Deno.serve");
  }
  return handler;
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
function freeze(NOW: number): () => void {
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
  const { request, routes, now } = scenario(seed);
  const logs: Array<string> = [];
  const saved = [console.log, console.error];
  console.log = console.error = (...args: Array<unknown>) => {
    logs.push(
      args
        .map((a) => (a instanceof Error ? a.message : JSON.stringify(a)))
        .join(" "),
    );
  };
  const thaw = freeze(now);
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
      headers: [...response.headers],
      body: await response.text(),
      reads: network.calls
        .filter((c) => c.method === "GET")
        .map((c) => JSON.stringify(c))
        .sort(),
      writes: network.calls.filter((c) => c.method !== "GET"),
      raw: raw.slice().sort(),
      writeOrder: raw.filter((line) => !line.startsWith("GET ")),
      logs,
    });
  } finally {
    globalThis.fetch = recorded;
    network.restore();
    thaw();
    [console.log, console.error] = saved;
  }
}

Deno.test("client-follow-up-worker keeps its behaviour", async () => {
  const before = Object.fromEntries(
    Object.keys(ENV).map((k) => [k, Deno.env.get(k)]),
  );
  for (const [k, v] of Object.entries(ENV)) {
    Deno.env.set(k, v);
  }
  try {
    const handler = await servedHandler();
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
