// Characterization of run-sync-job: seeded jobs (see
// run-scenarios.test-fixture.ts) go through the served handler with a
// stateful fake database and ManyChat, and every response, network call and
// log line, in order, is hashed into one digest. The digest was taken on the
// single-file index.ts before it was split; a refactor that keeps it keeps
// the behaviour. Re-pinned once when runs became service-role only (callers
// without the service key now get 401). Date.now is pinned and long waits
// (throttle, 429 back-off) run at once.
import { assertEquals } from "jsr:@std/assert@1";

import { servedHandler } from "../_shared/testing/served-handler.ts";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { NOW, scenario } from "./run-scenarios.test-fixture.ts";

const DIGEST =
  "7def7ded6e9c0f4214b4842b63a10d4e5d6c74dbfac8dc20332003bda9eed23f";

const SEEDS = 3000;

type Handler = (req: Request) => Promise<Response>;

const ISO_TIME = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g;

/** A log argument as text. */
function show(a: unknown): string {
  if (a instanceof Error) {
    return `${a.name}: ${a.message}`;
  }
  return typeof a === "string" ? a : JSON.stringify(a);
}

/** One seed's response, calls and logs as a JSON line. */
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
    const body = (await response.text()).replace(ISO_TIME, "<time>");
    // The next batch is started without waiting; let its call be recorded.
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

/** Hex SHA-256 of the text. */
async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test({
  name: "run-sync-job keeps its responses, calls and logs",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    Deno.env.set("SUPABASE_URL", "http://supabase.test");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
    const handler = await servedHandler(new URL("./index.ts", import.meta.url));
    const realNow = Date.now;
    const realTimeout = globalThis.setTimeout;
    Date.now = () => NOW;
    // Waits of 1ms or more (throttle, 429 back-off) run at once.
    globalThis.setTimeout = ((fn: () => void, ms?: number) =>
      realTimeout(fn, ms && ms >= 1 ? 0 : ms)) as typeof setTimeout;
    const outputs: Array<string> = [];
    try {
      for (let i = 1; i <= SEEDS; i++) {
        outputs.push(await run(handler, i * 7919));
      }
    } finally {
      Date.now = realNow;
      globalThis.setTimeout = realTimeout;
    }

    if (Deno.env.get("PRINT_CHARACTERIZATION")) {
      const tally: Record<string, number> = {};
      for (const o of outputs) {
        const { status, body } = JSON.parse(o);
        const key = `${status} ${body.slice(0, 50)}`;
        tally[key] = (tally[key] ?? 0) + 1;
      }
      console.log(tally);
    }
    assertEquals(await sha256(outputs.join("\n")), DIGEST);
  },
});
