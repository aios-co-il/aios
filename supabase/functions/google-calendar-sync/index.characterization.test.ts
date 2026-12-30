/**
 * Pins what google-calendar-sync answers, reads, writes, asks Google and logs
 * over 400 seeded worlds (gcal-world.test-fixture.ts,
 * gcal-google.test-fixture.ts): every kind of caller, missing and expiring
 * tokens, refresh failures, expired sync tokens, paged and failed event
 * lists, and the tasks each event moves, renames or completes. The digest
 * was taken again when linked tasks were first read in batches (#2706).
 */
import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";
import { stdServedHandler } from "../create-org-for-client/std-served-handler.test-fixture.ts";
import { world } from "./gcal-world.test-fixture.ts";

const DIGEST =
  "123c5fbc39cea5f80802722519ed6e460e3fd8fd0698f9bbefc258724a7db3ee";
const RUNS = 400;

type Handler = (req: Request) => Promise<Response>;

let served: Handler | undefined;

/** The handler, loaded once. */
async function servedHandler(): Promise<Handler> {
  served ??= await stdServedHandler(() => import("./index.ts"));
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

/** Sets the world's environment; the returned function puts the old one back. */
function applyEnv(env: Record<string, string>): () => void {
  const keys = [
    ...Object.keys(env),
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
  ];
  const before = new Map(keys.map((k) => [k, Deno.env.get(k)]));
  for (const key of keys) {
    if (key in env) {
      Deno.env.set(key, env[key]);
    } else {
      Deno.env.delete(key);
    }
  }
  return () => {
    for (const [key, value] of before) {
      if (value === undefined) {
        Deno.env.delete(key);
      } else {
        Deno.env.set(key, value);
      }
    }
  };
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
  const restoreEnv = applyEnv(w.env);
  const realFetch = globalThis.fetch;
  globalThis.fetch = w.fetch;
  const time = new FakeTime(new Date("2026-11-25T09:00:00Z"));
  try {
    const res = await handler(w.request());
    const calls = w.http.calls.map((c) => [c.method, `${c.url}`, c.body]);
    return JSON.stringify([res.status, await res.text(), calls, logs]);
  } finally {
    time.restore();
    globalThis.fetch = realFetch;
    restoreEnv();
    Object.assign(console, saved);
  }
}

Deno.test({
  name: "google-calendar-sync behaves as recorded",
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
