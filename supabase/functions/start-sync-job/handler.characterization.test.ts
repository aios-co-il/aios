// Characterization of start-sync-job: seeded requests (see
// start-scenarios.test-fixture.ts) go through the served handler with a
// recorded network, and every response, network call and log line, in order,
// is hashed into one digest. The digest was taken on the single-file
// index.ts before it was split; a refactor that keeps it keeps the behaviour.
// Re-pinned once when the caller had to belong to the tenant: other callers
// now get 403 before any write, and every other answer is unchanged.
import { assertEquals } from "jsr:@std/assert@1";

import { servedHandler } from "../_shared/testing/served-handler.ts";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { scenario } from "./start-scenarios.test-fixture.ts";

const DIGEST =
  "9e9d247b6dde7000f1f0195b920c92da20ce4056017f4b54ef9088fcdfacb394";
const SEEDS = 2000;
const ENV = {
  SUPABASE_URL: "http://supabase.test",
  SUPABASE_ANON_KEY: "anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
};

type Handler = (req: Request) => Promise<Response>;

function show(a: unknown): string {
  if (a instanceof Error) {
    return `${a.name}: ${a.message}`;
  }
  return typeof a === "string" ? a : JSON.stringify(a);
}

async function run(handler: Handler, seed: number): Promise<string> {
  const { request, routes } = scenario(seed);
  const logs: Array<string> = [];
  const methods = ["log", "warn", "error"] as const;
  const saved = methods.map((m) => console[m]);
  methods.forEach((m) => {
    console[m] = (...args: Array<unknown>) => {
      logs.push(`${m} ${args.map(show).join(" ")}`);
    };
  });
  const network = recordNetwork(routes);
  try {
    const response = await handler(request);
    const body = await response.text();
    // run-sync-job is started without waiting; let its call settle.
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    return JSON.stringify({
      status: response.status,
      headers: [...response.headers],
      body,
      calls: network.calls,
      logs,
    });
  } finally {
    network.restore();
    methods.forEach((m, i) => (console[m] = saved[i]));
  }
}

async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test({
  name: "start-sync-job keeps its responses, calls and logs",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const before = Object.keys(ENV).map((k) => [k, Deno.env.get(k)] as const);
    for (const [k, v] of Object.entries(ENV)) {
      Deno.env.set(k, v);
    }
    try {
      const handler = await servedHandler(
        new URL("./index.ts", import.meta.url),
      );
      const lines: Array<string> = [];
      for (let seed = 0; seed < SEEDS; seed++) {
        lines.push(await run(handler, seed));
      }
      assertEquals(await sha256(lines.join("\n")), DIGEST);
    } finally {
      for (const [k, v] of before) {
        if (v === undefined) {
          Deno.env.delete(k);
        } else {
          Deno.env.set(k, v);
        }
      }
    }
  },
});
