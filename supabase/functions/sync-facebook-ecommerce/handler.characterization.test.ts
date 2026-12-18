// Characterizes the served handler end to end: seeded requests and databases
// go through index.ts, and each response, every network call and the console
// output are hashed. The digest was pinned on the handler before its split.
// Date ranges use the runner's time zone, UTC in CI.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { assertEquals } from "jsr:@std/assert@1";

import {
  ecommerceWorld,
  type EcommerceWorld,
} from "./characterization-world.test-fixture.ts";
import { recordingFetch } from "./characterization-network.test-fixture.ts";
import { pinDate, plain } from "./characterization-time.test-fixture.ts";

const DIGEST =
  "cbf983dfd0b1dfc62b4931efdf3052f3f23d7df6b1571b7fa54ce3828e451a8d";
const COUNT = Number(Deno.env.get("CHAR_COUNT") || 3000);
const NOW = Date.parse("2026-12-10T09:00:00Z");

/** The handler index.ts serves, captured instead of listening. */
async function servedHandler(): Promise<(req: Request) => Promise<Response>> {
  Deno.env.set("SUPABASE_URL", "http://db.test");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  Deno.env.set("SUPABASE_ANON_KEY", "anon-key");
  let handler: any;
  const realServe = Deno.serve;
  (Deno as any).serve = (h: any) => {
    handler = h;
    return { finished: Promise.resolve() };
  };
  try {
    await import("./index.ts");
  } finally {
    (Deno as any).serve = realServe;
  }
  return handler;
}

/** Everything one world shows: the response, the calls and the console. */
async function observe(handler: any, world: EcommerceWorld) {
  const calls: Array<unknown> = [];
  const out: Array<unknown> = [];
  const real = {
    fetch: globalThis.fetch,
    log: console.log,
    warn: console.warn,
    error: console.error,
  };
  globalThis.fetch = recordingFetch(() => world, calls);
  console.log = (...a) => out.push(["log", plain(a)]);
  console.warn = (...a) => out.push(["warn", plain(a)]);
  console.error = (...a) => out.push(["error", plain(a)]);
  const restoreDate = pinDate(NOW);
  try {
    const headers: Record<string, string> = {
      "content-type": "application/json",
    };
    if (world.auth) {
      headers.authorization = world.auth;
    }
    const res = await handler(
      new Request("http://fn.test/sync-facebook-ecommerce", {
        method: world.method,
        headers,
        body: world.method === "POST" ? world.rawBody : undefined,
      }),
    );
    return {
      status: res.status,
      headers: [...res.headers],
      body: await res.text(),
      calls,
      out,
    };
  } catch (error) {
    return { threw: String(error), calls, out };
  } finally {
    restoreDate();
    globalThis.fetch = real.fetch;
    Object.assign(console, {
      log: real.log,
      warn: real.warn,
      error: real.error,
    });
  }
}

/** The SHA-256 hex digest of `text`. */
async function sha256(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(bytes)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test("sync-facebook-ecommerce handler keeps its behaviour", async () => {
  const handler = await servedHandler();
  const seen: Array<unknown> = [];
  for (let seed = 1; seed <= COUNT; seed++) {
    seen.push(await observe(handler, ecommerceWorld(seed)));
  }

  const text = JSON.stringify(seen);
  const dump = Deno.env.get("CHAR_DUMP");
  if (dump) {
    await Deno.writeTextFile(dump, text);
  }

  if (!Deno.env.get("CHAR_COUNT")) {
    assertEquals(await sha256(text), DIGEST);
  }
});
