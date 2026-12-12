/**
 * Pins what resync-all-leads-to-manychat answers, writes, sleeps and logs
 * over 400 seeded worlds (resync-world.test-fixture.ts): resets, leads found
 * by phone, email or the phone_number field, created or in conflict, every
 * ManyChat answer, and every refusal. The digest was taken on index.ts
 * before it was split.
 */
import { assertEquals } from "jsr:@std/assert@1";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import { SUPABASE_URL, world } from "./resync-world.test-fixture.ts";

const DIGEST =
  "f35f405409d5e8545ad8a61ecc96a742cdab9e4a313e682690ad9520a4a4e47b";
const RUNS = 400;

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

/** The super admin read runs beside the membership read, so it is listed last; every other call keeps its place. */
function order(call: Array<unknown>): number {
  return `${call[1]}`.includes("is_super_admin") ? 1 : 0;
}

/** Status, body, every request and every log line of one seed. */
async function run(seed: number): Promise<string> {
  const w = world(seed);
  const logs: Array<string> = [];
  const saved = { log: console.log, error: console.error, warn: console.warn };
  const sleep = globalThis.setTimeout;
  Reflect.set(globalThis, "setTimeout", (fn: () => void, ms = 0) => {
    if (ms >= 250) {
      logs.push(`sleep ${ms}`);
    }
    return sleep(fn, 0);
  });
  for (const level of ["log", "error", "warn"] as const) {
    console[level] = (...args: Array<unknown>) => {
      logs.push(`${level}: ${args.map(show).join(" ")}`);
    };
  }
  try {
    const res = await withRuntime({ env: w.env, fetch: w.fetch }, async () => {
      const handle = await servedHandler(
        new URL("./index.ts", import.meta.url),
      );
      const headers: Record<string, string> = w.auth
        ? { Authorization: w.auth }
        : {};
      return await handle(
        new Request(SUPABASE_URL, {
          method: "POST",
          headers,
          body: JSON.stringify(w.body),
        }),
      );
    });
    // The gate reads membership and super admin at once; their order varies.
    const calls = w.http.calls
      .map((c) => [c.method, `${c.url}`, c.body])
      .sort((a, b) => order(a) - order(b));
    return JSON.stringify([res.status, await res.text(), calls, logs]);
  } finally {
    Object.assign(console, saved);
    Reflect.set(globalThis, "setTimeout", sleep);
  }
}

Deno.test({
  name: "resync-all-leads-to-manychat behaves as before the split",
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
