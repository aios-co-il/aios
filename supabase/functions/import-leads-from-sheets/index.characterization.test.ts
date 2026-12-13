/**
 * Pins what import-leads-from-sheets answers, writes and logs over 400 seeded
 * worlds (sheet-world.test-fixture.ts): both header modes, every cell shape,
 * matched and new leads, failing writes, and every refusal. The digest was
 * taken on the single-file index.ts before it was split.
 */
import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import { SUPABASE_URL, world } from "./sheet-world.test-fixture.ts";

const DIGEST =
  "33d9401a9711489bdd156acd7470de2132d25dae605b88d383b7990d24b40b44";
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

/** Status, body, every request and every log line of one seed. */
async function run(seed: number): Promise<string> {
  const time = new FakeTime(new Date("2026-11-25T09:00:00Z"));
  const w = world(seed);
  const logs: Array<string> = [];
  const saved = { log: console.log, error: console.error, warn: console.warn };
  const uuid = crypto.randomUUID;
  let ids = 0;
  Reflect.set(crypto, "randomUUID", () => `new-${++ids}`);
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
    const calls = w.http.calls.map((c) => [c.method, `${c.url}`, c.body]);
    return JSON.stringify([res.status, await res.text(), calls, logs]);
  } finally {
    Object.assign(console, saved);
    Reflect.set(crypto, "randomUUID", uuid);
    time.restore();
  }
}

Deno.test({
  name: "import-leads-from-sheets behaves as before the split",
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
