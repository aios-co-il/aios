/**
 * Pins what webhook-maskyoo-intake answers, writes, triggers and logs over 400
 * seeded calls (maskyoo-world.test-fixture.ts): every way Maskyoo passes its
 * parameters, missing or unknown tenants and phones, the missed-call filter,
 * returning and new leads, and failed writes. The digest was taken on
 * index.ts before it was split.
 */
import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import { world } from "./maskyoo-world.test-fixture.ts";

// Re-pinned for lead pipeline follow-up (#2397): new leads use first active stage.
const DIGEST =
  "f2e07a5e23d27dcc96823de8c403d0dfa9cdd0107d10713e8d87cc4a51ba6cd7";
const RUNS = 400;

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
  return typeof value === "string" ? value : JSON.stringify(value);
}

/** Status, body, every request and every log line of one seed. */
async function run(seed: number): Promise<string> {
  const w = world(seed);
  const logs: Array<string> = [];
  const saved = { log: console.log, error: console.error, warn: console.warn };
  for (const level of ["log", "error", "warn"] as const) {
    console[level] = (...args: Array<unknown>) => {
      logs.push(`${level}: ${args.map(show).join(" ")}`);
    };
  }
  const time = new FakeTime(new Date("2026-11-25T09:00:00Z"));
  const randomUUID = crypto.randomUUID;
  let ids = 0;
  Reflect.set(crypto, "randomUUID", () => `new-${++ids}`);
  try {
    const res = await withRuntime({ env: w.env, fetch: w.fetch }, async () => {
      const handle = await servedHandler(
        new URL("./index.ts", import.meta.url),
      );
      return await handle(w.req);
    });
    const calls = w.http.calls.map((c) => [c.method, `${c.url}`, c.body]);
    return JSON.stringify([res.status, await res.text(), calls, logs]);
  } finally {
    time.restore();
    Reflect.set(crypto, "randomUUID", randomUUID);
    Object.assign(console, saved);
  }
}

Deno.test({
  name: "webhook-maskyoo-intake behaves as before the split",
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
