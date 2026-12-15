/**
 * Pins what unified-calendar-proxy answers, reads, sends and logs over 2,000
 * seeded requests (ucal-world.test-fixture.ts, ucal-request.test-fixture.ts):
 * every action and its fields, callers with and without a session, the
 * tenant's integration rows, a missing API key, and every way Unified.to
 * answers. The digest was taken on index.ts before it was split, and
 * re-pinned when callers had to be members of the tenant holding the connection.
 */
import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import { world } from "./ucal-world.test-fixture.ts";

const DIGEST =
  "c57e0c8407600a3fd72fa7a07e04c365608889de85c4cd392415aaae1a35b73d";
const RUNS = 2000;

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

/** Status, content type, body, every request and every log line of one seed. */
async function run(seed: number): Promise<string> {
  const w = world(seed);
  const logs: Array<string> = [];
  const saved = {
    log: console.log,
    error: console.error,
    warn: console.warn,
    info: console.info,
  };
  for (const level of ["log", "error", "warn", "info"] as const) {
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
    return JSON.stringify([
      res.status,
      res.headers.get("content-type"),
      await res.text(),
      w.http.calls.map((c) => [c.method, `${c.url}`, c.body]),
      w.calls,
      logs,
    ]);
  } finally {
    time.restore();
    Reflect.set(crypto, "randomUUID", randomUUID);
    Object.assign(console, saved);
  }
}

Deno.test({
  name: "unified-calendar-proxy behaves as before the split",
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
