/**
 * Pins what webhook-meta-leads answers, reads, inserts and logs over 400
 * seeded requests (meta-world.test-fixture.ts, meta-payloads.test-fixture.ts):
 * Meta's verification GET, every payload shape, tenant and agency taken from
 * the URL or looked up, duplicates by phone or email, and failed inserts.
 * The digest was taken on index.ts before it changed.
 */
import { assertEquals } from "jsr:@std/assert@1";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import { world } from "./meta-world.test-fixture.ts";

const DIGEST =
  "04b6a4701512bed867b057ec65e678dd2376205d921a848cdb9a1442ddb5d9de";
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
  if (value instanceof Error) {
    return `${value.name}: ${value.message}`;
  }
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
  try {
    const res = await withRuntime({ env: w.env, fetch: w.fetch }, async () => {
      const handle = await servedHandler(
        new URL("./index.ts", import.meta.url),
      );
      return await handle(w.req);
    });
    return JSON.stringify([res.status, await res.text(), w.calls, logs]);
  } finally {
    Object.assign(console, saved);
  }
}

Deno.test({
  name: "webhook-meta-leads answers as pinned",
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
