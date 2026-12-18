/**
 * Pins what cron-sync-facebook-ecommerce answers, sends and logs over 300
 * seeded worlds (ecommerce-world.test-fixture.ts): tables with every mix of
 * sync markers, bodies, failing reads, sync answers and budgets. The digest
 * was taken on the single-file index.ts before it was split.
 */
import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import { SUPABASE_URL, world } from "./ecommerce-world.test-fixture.ts";

const DIGEST =
  "ae02220872f6db3cc2370eedc68862df2eebf87fa254931957c59020cec372b7";
const RUNS = 300;

async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

function show(value: unknown): string {
  return typeof value === "string" ? value : JSON.stringify(value);
}

/** Status, body, every outside call and every log line of one seed. */
async function run(seed: number): Promise<string> {
  const time = new FakeTime(new Date("2026-11-25T03:00:00Z"));
  const w = world(seed, (ms) => time.tick(ms));
  const logs: Array<string> = [];
  const saved = { log: console.log, error: console.error, warn: console.warn };
  for (const level of ["log", "error", "warn"] as const) {
    console[level] = (...args: Array<unknown>) => {
      logs.push(`${level}: ${args.map(show).join(" ")}`);
    };
  }
  try {
    const res = await withRuntime(
      {
        env: { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: "service-key" },
        fetch: w.fetch,
      },
      async () => {
        const handle = await servedHandler(
          new URL("./index.ts", import.meta.url),
        );
        return await handle(
          new Request(SUPABASE_URL, {
            method: "POST",
            headers: { Authorization: "Bearer service-key" },
            body: w.body,
          }),
        );
      },
    );
    const calls = w.http.calls.map((c) => [
      c.method,
      `${c.url.pathname}${c.url.search}`,
      c.body,
    ]);
    return JSON.stringify([res.status, await res.text(), calls, logs]);
  } finally {
    Object.assign(console, saved);
    time.restore();
  }
}

Deno.test({
  name: "cron-sync-facebook-ecommerce behaves as before the split",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const parts: Array<string> = [];
    for (let i = 0; i < RUNS; i++) {
      parts.push(await sha256(await run(i * 7919 + 1)));
    }
    const dump = Deno.env.get("CHAR_DUMP");
    if (dump) {
      await Deno.writeTextFile(dump, parts.join("\n"));
    }
    assertEquals(await sha256(parts.join("\n")), DIGEST);
  },
});
