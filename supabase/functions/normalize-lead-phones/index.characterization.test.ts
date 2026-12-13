// Characterization of normalize-lead-phones: seeded callers, bodies and leads
// (phone-scenarios.test-fixture.ts) go through the served handler; every
// response, database call and log line is hashed into one digest pinned on the
// handler before it was split.
import { assertEquals } from "jsr:@std/assert@1";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { world } from "./phone-scenarios.test-fixture.ts";

const RUNS = Number(Deno.env.get("PHONES_RUNS") ?? 1500);
const FROM = Number(Deno.env.get("PHONES_FROM") ?? 0);
const DIGEST =
  "6b9d91de40644f91c8fd1d0b86755a1cdae96773f3dd7bc47e4fc4c494de9301";
const ENV = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_ANON_KEY"];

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

function line(args: Array<unknown>): string {
  return args
    .map((a) => (a instanceof Error ? a.message : JSON.stringify(a)))
    .join(" ");
}

async function run(handler: Handler, seed: number): Promise<string> {
  const w = world(seed);
  const logs: Array<string> = [];
  const savedError = console.error;
  console.error = (...args: Array<unknown>) => logs.push(line(args));
  const network = recordNetwork(w.routes);
  try {
    const headers = new Headers({ "Content-Type": "application/json" });
    if (w.auth) {
      headers.set("Authorization", w.auth);
    }
    const response = await handler(
      new Request("http://fn.test/normalize-lead-phones", {
        method: w.method,
        headers,
        body: w.method === "POST" ? w.body : undefined,
      }),
    );
    return JSON.stringify({
      status: response.status,
      headers: [...response.headers],
      body: await response.text(),
      calls: network.calls,
      logs,
    });
  } finally {
    network.restore();
    console.error = savedError;
  }
}

Deno.test("normalize-lead-phones keeps its behaviour", async () => {
  const saved = ENV.map((k) => [k, Deno.env.get(k)] as const);
  Deno.env.set("SUPABASE_URL", "http://supabase.test");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  Deno.env.set("SUPABASE_ANON_KEY", "anon-key");
  try {
    const handler = await servedHandler();
    const traces: Array<string> = [];
    for (let i = FROM; i < FROM + RUNS; i++) {
      const trace = await run(handler, i);
      if (Deno.env.get("CHAR_DUMP")) {
        console.log(i, trace);
      }
      traces.push(await sha(trace));
    }
    const digest = await sha(traces.join("\n"));
    if (FROM === 0 && Deno.env.get("PHONES_RUNS") === undefined) {
      assertEquals(digest, DIGEST);
    } else {
      console.log("digest", digest);
    }
  } finally {
    for (const [k, v] of saved) {
      if (v === undefined) {
        Deno.env.delete(k);
      } else {
        Deno.env.set(k, v);
      }
    }
  }
});
