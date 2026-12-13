// Characterization of sync-facebook-leads: runs seeded scenarios of
// characterization.test-fixture.ts through the served handler (std serve on
// an in-memory listener, fixed clock, recording fake network) and pins a
// SHA-256 of every response, outbound call and console line. The digest was
// taken from index.ts before its split into topic files; a change in
// behaviour changes the digest.
// deno-lint-ignore-file no-explicit-any
import { assertEquals } from "jsr:@std/assert@1";
import {
  inStableOrder,
  recordingFetch,
  type Scenario,
} from "./characterization-network.test-fixture.ts";
import { SERVICE_KEY, scenarios } from "./characterization.test-fixture.ts";
import { stdServedHandler } from "./std-serve.test-fixture.ts";

const EXPECTED_DIGEST =
  "067e9aa2f0144250f5cbd3c30185ade6de76db45b42a4187213455e346617343";
const COUNT = Number(Deno.env.get("CHAR_COUNT") ?? 400);
const FIXED = Date.parse("2026-12-11T10:00:00Z");
const ENV: Record<string, string> = {
  SUPABASE_URL: "http://sb.test",
  SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
  SUPABASE_ANON_KEY: "anon-key",
};

/** Console lines as text, so they can be hashed; returns the restorer. */
function captureConsole(out: Array<string>): () => void {
  const orig = { error: console.error, log: console.log, warn: console.warn };
  const text = (x: unknown) =>
    x instanceof Error
      ? x.message
      : typeof x === "object"
        ? JSON.stringify(x)
        : String(x);
  console.error =
    console.log =
    console.warn =
      (...a: Array<unknown>) => out.push(a.map(text).join(" "));
  return () => Object.assign(console, orig);
}

/** The request a scenario sends. */
function requestOf(s: Scenario): Request {
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (s.auth) {
    headers.Authorization = s.auth;
  }
  return new Request("http://fn.test/", {
    method: s.options ? "OPTIONS" : "POST",
    headers,
    body: s.options ? null : (s.rawBody ?? JSON.stringify(s.body ?? {})),
  });
}

/** SHA-256 of the text, as hex. */
async function sha256(text: string): Promise<string> {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test(
  "sync-facebook-leads: responses and calls match the pre-split handler",
  { sanitizeOps: false, sanitizeResources: false },
  async () => {
    const saved = {
      Date: globalThis.Date,
      fetch: globalThis.fetch,
      setTimeout: globalThis.setTimeout,
    };
    const savedEnv = Object.fromEntries(
      Object.keys(ENV).map((k) => [k, Deno.env.get(k)]),
    );
    for (const [k, v] of Object.entries(ENV)) {
      Deno.env.set(k, v);
    }
    const RealDate = saved.Date;
    let current: Scenario | undefined;
    const log: Array<unknown> = [];
    (globalThis as any).Date = class extends RealDate {
      constructor(...a: Array<any>) {
        super(...((a.length ? a : [FIXED]) as [number]));
      }
      static override now() {
        return FIXED;
      }
    };
    // supabase-js 2.1xx retries failed reads with back-off: no waiting here.
    (globalThis as any).setTimeout = (fn: () => void, _ms?: number) =>
      saved.setTimeout(fn, 0);
    globalThis.fetch = recordingFetch(() => current!, log);
    const served = await stdServedHandler(
      new URL("./index.ts", import.meta.url),
    );
    try {
      const results: Array<string> = [];
      for (const s of scenarios(COUNT)) {
        current = s;
        log.length = 0;
        const out: Array<string> = [];
        const restore = captureConsole(out);
        let res: Response;
        try {
          res = await served.send(requestOf(s));
        } finally {
          restore();
        }
        // The JSON parse message of a malformed body comes from the runtime.
        const body = s.rawBody
          ? `<${res.headers.get("content-type")}>`
          : await res.text();
        results.push(
          JSON.stringify({
            name: s.name,
            status: res.status,
            headers: [...res.headers],
            body,
            log: inStableOrder(log),
            out,
          }),
        );
      }
      const dump = Deno.env.get("CHAR_DUMP");
      if (dump) {
        await Deno.writeTextFile(dump, results.join("\n"));
      }
      assertEquals(results.length, COUNT);
      if (COUNT === 400) {
        assertEquals(await sha256(results.join("\n")), EXPECTED_DIGEST);
      }
    } finally {
      served.restore();
      globalThis.Date = saved.Date;
      globalThis.fetch = saved.fetch;
      globalThis.setTimeout = saved.setTimeout;
      for (const [k, v] of Object.entries(savedEnv)) {
        if (v === undefined) {
          Deno.env.delete(k);
        } else {
          Deno.env.set(k, v);
        }
      }
    }
  },
);
