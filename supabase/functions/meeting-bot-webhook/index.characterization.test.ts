// Characterization of meeting-bot-webhook: seeded Recall deliveries, signed
// and unsigned, sessions, ingest claims and Recall bot answers
// (hook-scenarios.test-fixture.ts) go through the served handler at a fixed
// moment; every response, network call (raw bodies too, since the recorder
// masks times) and log line is hashed into one digest pinned on the handler
// before it was split.
import { assertEquals } from "jsr:@std/assert@1";

import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { NOW, scenario, SECRET } from "./hook-scenarios.test-fixture.ts";

const RUNS = Number(Deno.env.get("MBW_RUNS") ?? 2000);
const DIGEST =
  "6385cf0f81530fd1382a7a789ebc4b82a690067a84c4b9f7c460db4fbb53d10f";
const ENV: Record<string, string> = {
  SUPABASE_URL: "http://supabase.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  RECALL_API_KEY: "recall-key",
};
/** Env keys the handler reads that each run sets or clears itself. */
const CLEARED = [
  "RECALL_WORKSPACE_VERIFICATION_SECRET",
  "RECALL_SVIX_WEBHOOK_SECRET",
  "RECALL_REGION",
];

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

async function run(handler: Handler, seed: number): Promise<string> {
  const { request, routes, secret } = await scenario(seed);
  if (secret) {
    Deno.env.set("RECALL_WORKSPACE_VERIFICATION_SECRET", SECRET);
  } else {
    Deno.env.delete("RECALL_WORKSPACE_VERIFICATION_SECRET");
  }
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
      headers: [...response.headers],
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

Deno.test("meeting-bot-webhook keeps its behaviour", async () => {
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
