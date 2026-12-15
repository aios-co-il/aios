/**
 * Pins what merge-duplicate-leads answers, reads, moves, deletes and logs over
 * 300 seeded worlds (merge-world.test-fixture.ts, merge-rows.test-fixture.ts): refused callers and
 * bodies, dry runs, groups of duplicates by phone, the surviving lead's
 * status and name, and failed reads, moves and deletes. The digest was taken
 * on index.ts before it was split.
 */
import { assertEquals } from "jsr:@std/assert@1";
import { stdServedHandler } from "../create-org-for-client/std-served-handler.test-fixture.ts";
import { SUPABASE_URL, world } from "./merge-world.test-fixture.ts";

const DIGEST =
  "be1346511135e939e09e2bd8b33a06b9ae35b9101d6c320cac8fc7be460ef060";
const RUNS = 300;

type Handler = (req: Request) => Promise<Response>;

let served: Handler | undefined;

/** The handler, loaded once with the test environment. */
async function servedHandler(): Promise<Handler> {
  if (!served) {
    Deno.env.set("SUPABASE_URL", SUPABASE_URL);
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
    Deno.env.set("SUPABASE_ANON_KEY", "anon-key");
    served = await stdServedHandler(() => import("./index.ts"));
  }
  return served;
}

/** Hex SHA-256 of a text. */
async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/** A log argument as text. */
function show(value: unknown): string {
  if (value instanceof Error) {
    return `${value.name}: ${value.message}`;
  }
  return typeof value === "string" ? value : JSON.stringify(value);
}

/** The role reads run side by side, so is_super_admin is listed last. */
function order(call: Array<unknown>): number {
  return `${call[1]}`.includes("is_super_admin") ? 1 : 0;
}

/** Status, body, every request and every log line of one seed. */
async function run(handler: Handler, seed: number): Promise<string> {
  const w = world(seed);
  const logs: Array<string> = [];
  const saved = { log: console.log, error: console.error, warn: console.warn };
  for (const level of ["log", "error", "warn"] as const) {
    console[level] = (...args: Array<unknown>) => {
      logs.push(`${level}: ${args.map(show).join(" ")}`);
    };
  }
  const realFetch = globalThis.fetch;
  globalThis.fetch = w.fetch;
  try {
    const res = await handler(w.request());
    const calls = w.http.calls
      .map((c) => [c.method, `${c.url}`, c.body])
      .sort((a, b) => order(a) - order(b));
    return JSON.stringify([res.status, await res.text(), calls, logs]);
  } finally {
    globalThis.fetch = realFetch;
    Object.assign(console, saved);
  }
}

Deno.test({
  name: "merge-duplicate-leads behaves as before the split",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const handler = await servedHandler();
    const parts: Array<string> = [];
    for (let i = 0; i < RUNS; i++) {
      parts.push(await sha256(await run(handler, i * 7919 + 1)));
    }
    const dump = Deno.env.get("CHAR_DUMP");
    if (dump) {
      await Deno.writeTextFile(dump, parts.join("\n"));
    }
    assertEquals(await sha256(parts.join("\n")), DIGEST);
  },
});
