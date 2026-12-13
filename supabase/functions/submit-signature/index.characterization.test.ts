// Characterization of submit-signature's served handler: seeded signer
// requests, RPC answers and signed-PDF answers, with and without the edge
// runtime's waitUntil (submit-scenarios.test-fixture.ts); every response,
// call and log line is hashed into one digest pinned on the handler before
// it was split.
import { assertEquals } from "jsr:@std/assert@1";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { world } from "./submit-scenarios.test-fixture.ts";

const RUNS = Number(Deno.env.get("SUBMIT_RUNS") ?? 600);
const DIGEST =
  "7ecab4f03d08202002a3b6c9a26cf31ac73e1afa212e3c515f368fe4b16ddffd";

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
  const pending: Array<Promise<unknown>> = [];
  const global = globalThis as { EdgeRuntime?: unknown };
  if (w.background) {
    global.EdgeRuntime = {
      waitUntil: (p: Promise<unknown>) => pending.push(p),
    };
  }
  const network = recordNetwork(w.routes);
  try {
    const response = await handler(w.request);
    const answer = {
      status: response.status,
      headers: [...response.headers],
      body: await response.text(),
    };
    await Promise.all(pending);
    return JSON.stringify({
      ...answer,
      background: pending.length,
      calls: network.calls,
      logs,
    });
  } finally {
    network.restore();
    delete global.EdgeRuntime;
    [console.error, console.warn, console.log] = saved;
  }
}

Deno.test("submit-signature keeps its behaviour", async () => {
  Deno.env.set("SUPABASE_URL", "https://supabase.test");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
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
  if (Deno.env.get("SUBMIT_RUNS") === undefined) {
    assertEquals(digest, DIGEST);
  } else {
    console.log("digest", digest);
  }
});
