// Characterization of backfill-meeting-details' served handler: seeded
// callers, bodies, summarized recordings and model answers
// (backfill-scenarios.test-fixture.ts); every response, call and log line is
// hashed into one digest pinned on the handler before it was split.
import { assertEquals } from "jsr:@std/assert@1";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { world } from "./backfill-scenarios.test-fixture.ts";

const RUNS = Number(Deno.env.get("BACKFILL_RUNS") ?? 500);
const DIGEST =
  "0309e18b8ddf0f125385c00e915a4359c21e7fdc0d28ef41440130f27b0172df";
const ENV: Record<string, string> = {
  SUPABASE_URL: "https://supabase.test",
  SUPABASE_ANON_KEY: "anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
};

type Handler = (req: Request) => Promise<Response>;

/** Imports index.ts with Deno.serve captured. */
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

/** Hex sha-256 of the text. */
async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** One seeded request through the handler, as a JSON trace. */
async function run(handler: Handler, seed: number): Promise<string> {
  const w = world(seed);
  const logs: Array<string> = [];
  const saved = [console.error, console.warn, console.log] as const;
  function keep(...args: Array<unknown>): void {
    logs.push(
      args
        .map((a) => (a instanceof Error ? a.message : JSON.stringify(a)))
        .join(" "),
    );
  }
  console.error = keep;
  console.warn = keep;
  console.log = keep;
  const network = recordNetwork(w.routes);
  try {
    const response = await handler(w.request);
    return JSON.stringify({
      status: response.status,
      headers: [...response.headers],
      body: await response.text(),
      calls: network.calls,
      logs,
    });
  } finally {
    network.restore();
    [console.error, console.warn, console.log] = saved;
  }
}

Deno.test({
  name: "backfill-meeting-details keeps its behaviour",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    for (const [key, value] of Object.entries(ENV)) {
      Deno.env.set(key, value);
    }
    const handler = await servedHandler();
    const traces: Array<string> = [];
    for (let i = 0; i < RUNS; i++) {
      const trace = await run(handler, i);
      if (Deno.env.get("CHAR_DUMP")) {
        console.log(i, trace);
      }
      traces.push(await sha(trace));
    }
    const digest = await sha(traces.join("\n"));
    if (Deno.env.get("BACKFILL_RUNS") === undefined) {
      assertEquals(digest, DIGEST);
    } else {
      console.log("digest", digest);
    }
  },
});
