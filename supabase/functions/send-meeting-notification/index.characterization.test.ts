// Characterization of send-meeting-notification: seeded callers, bodies,
// ManyChat integrations and settings, subscribers and ManyChat answers
// (notify-world.test-fixture.ts) go through the served handler at a fixed
// moment; every response, network call (raw bodies too) and log line is
// hashed into one digest pinned on the handler before it was split. The
// tenant gate's own lookups are left out: that handler had no gate.
import { assertEquals } from "jsr:@std/assert@1";

import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { scenario } from "./notify-world.test-fixture.ts";

const NOW = Date.parse("2026-12-10T10:00:00Z");

const RUNS = Number(Deno.env.get("SMN_RUNS") ?? 1500);
const DIGEST =
  "cb5f878e6b5b3e267ea0ec43464b5042843cce27622a5bdf170d0c84be3e452c";
const ENV: Record<string, string> = {
  SUPABASE_URL: "http://supabase.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  SUPABASE_ANON_KEY: "anon-key",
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

/** Whether a request is one of the tenant gate's lookups. */
function isGateLookup(url: string): boolean {
  return /\/rest\/v1\/(tenant_users|rpc\/is_super_admin)\b/.test(url);
}

async function run(handler: Handler, seed: number): Promise<string> {
  const { request, routes } = scenario(seed);
  const logs: Array<string> = [];
  const saved = [console.log, console.error];
  console.log = console.error = (...args: Array<unknown>) => {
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
    if (!isGateLookup(req.url)) {
      raw.push(
        `${req.method} ${req.url} ${req.body ? await req.clone().text() : ""}`,
      );
    }
    return recorded(input, init);
  };
  try {
    const response = await handler(request);
    return JSON.stringify({
      status: response.status,
      headers: [...response.headers],
      body: await response.text(),
      calls: network.calls.filter((call) => !isGateLookup(call.url)),
      raw,
      logs,
    });
  } finally {
    globalThis.fetch = recorded;
    network.restore();
    thaw();
    [console.log, console.error] = saved;
  }
}

Deno.test("send-meeting-notification keeps its behaviour", async () => {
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
