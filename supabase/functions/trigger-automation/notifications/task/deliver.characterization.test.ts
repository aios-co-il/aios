// Characterization of deliverTaskNotification, pinned on the code before the
// split: 3,000 seeded deliveries against a fake client and fetch, hashing the
// result (or error), every query, every send and every console line.
import { assertEquals } from "jsr:@std/assert@1";
import { deliverTaskNotification } from "./deliver.ts";
import { delivery, fakeFetch, rng } from "./deliver-cases.test-fixture.ts";
import { fakeClient } from "./deliver-world.test-fixture.ts";

// Re-measured 2026-12-17: Carmen reply dispatch logs wa_flow JSON instead of console tuple.
const DIGEST =
  "19a0f58053d2afa85e00c40033c277cf7f4d6daee772877495998de8d80ad1dd";
const ENV = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "APP_URL"];

async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function play(seed: number, log: Array<unknown>): Promise<void> {
  const r = rng(seed);
  const input = delivery(r);
  globalThis.fetch = fakeFetch(r, log) as unknown as typeof fetch;
  try {
    log.push([
      "result",
      await deliverTaskNotification(fakeClient(r, log), input),
    ]);
  } catch (error) {
    log.push(["error", String((error as Error)?.message ?? error)]);
  }
}

Deno.test("deliverTaskNotification keeps its behaviour", async () => {
  const saved = ENV.map((name) => Deno.env.get(name));
  const realFetch = globalThis.fetch;
  const realConsole = {
    log: console.log,
    warn: console.warn,
    error: console.error,
  };
  const lines: Array<string> = [];
  try {
    Deno.env.set("SUPABASE_URL", "https://example.test");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
    Deno.env.delete("APP_URL");
    for (let seed = 0; seed < 3000; seed++) {
      const log: Array<unknown> = [];
      for (const level of ["log", "warn", "error"] as const) {
        console[level] = (...args: Array<unknown>) =>
          log.push([level, ...args]);
      }
      await play(seed, log);
      lines.push(JSON.stringify(log));
    }
  } finally {
    Object.assign(console, realConsole);
    globalThis.fetch = realFetch;
    ENV.forEach((name, i) => {
      const value = saved[i];
      if (value === undefined) {
        Deno.env.delete(name);
      } else {
        Deno.env.set(name, value);
      }
    });
  }
  assertEquals(await sha256(lines.join("\n")), DIGEST);
});
