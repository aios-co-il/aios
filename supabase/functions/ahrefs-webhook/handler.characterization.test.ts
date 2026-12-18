// Characterization of ahrefs-webhook: runs 500 seeded scenarios of
// characterization.test-fixture.ts through the served handler (fixed clock,
// recording fake network) and pins a SHA-256 of every response, every
// outbound call and every console line. The digest was taken from the
// single-file index.ts (after the caller gate of #1990) before the split into
// topic files; a change in behaviour changes the digest.
// deno-lint-ignore-file no-explicit-any
import { assertEquals } from "jsr:@std/assert@1";
import {
  recordingFetch,
  type Scenario,
} from "./characterization-network.test-fixture.ts";
import { scenarios } from "./characterization.test-fixture.ts";

// Measured under Deno 2 with supabase-js 2.120 on the pre-split index.ts.
const EXPECTED_DIGEST =
  "e08c123ef255b88f947e9271b16359e2f137541d8220f70eb0d6eeecaa4d08cd";
const COUNT = 500;
const FIXED = Date.parse("2026-12-11T10:00:00Z");
const ENV = [
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_SECRET_KEYS",
];

/** Console lines as text, so they can be hashed. */
function captureConsole(out: Array<string>) {
  const orig = { error: console.error, log: console.log, warn: console.warn };
  console.error =
    console.log =
    console.warn =
      (...a: Array<unknown>) =>
        out.push(
          a
            .map((x) =>
              x instanceof Error
                ? x.message
                : typeof x === "object"
                  ? JSON.stringify(x)
                  : String(x),
            )
            .join(" "),
        );
  return () => Object.assign(console, orig);
}

/** The request a scenario sends. */
function requestOf(s: Scenario): Request {
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (s.token) {
    headers.Authorization = `Bearer ${s.token}`;
  }
  const method = s.options ? "OPTIONS" : (s.method ?? "POST");
  const hasBody = method === "POST";
  return new Request("http://fn.test/", {
    method,
    headers,
    body: hasBody ? (s.rawBody ?? JSON.stringify(s.body ?? {})) : null,
  });
}

Deno.test(
  "ahrefs-webhook: responses and calls match the pre-split handler",
  async () => {
    const saved = {
      Date: globalThis.Date,
      fetch: globalThis.fetch,
      serve: Deno.serve,
      setTimeout: globalThis.setTimeout,
    };
    const savedEnv = ENV.map((k) => [k, Deno.env.get(k)] as const);
    const RealDate = saved.Date;
    let handler: ((req: Request) => Promise<Response>) | undefined;
    let current: Scenario | undefined;
    const log: Array<unknown> = [];
    try {
      Deno.env.set("SUPABASE_URL", "http://sb.test");
      Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "svc-key");
      Deno.env.delete("SUPABASE_SECRET_KEYS");
      (globalThis as any).Date = class extends RealDate {
        constructor(...a: Array<any>) {
          super(...((a.length ? a : [FIXED]) as [number]));
        }
        static override now() {
          return FIXED;
        }
      };
      // supabase-js retries a failed request after a back-off: run it at once.
      (globalThis as any).setTimeout = (fn: any, _ms?: number, ...a: any) =>
        saved.setTimeout(fn, 0, ...a);
      (Deno as any).serve = (h: any) => {
        handler = h;
        return {};
      };
      globalThis.fetch = recordingFetch(() => current!, log);
      await import("./index.ts");

      const results: Array<string> = [];
      for (const s of scenarios(COUNT)) {
        current = s;
        log.length = 0;
        const out: Array<string> = [];
        const restore = captureConsole(out);
        let res: Response;
        try {
          res = await handler!(requestOf(s));
        } finally {
          restore();
        }
        // The JSON parse message of a malformed body comes from the runtime.
        const text = await res.text();
        const body = s.rawBody && res.status === 500 ? "<parse error>" : text;
        results.push(
          JSON.stringify({
            name: s.name,
            status: res.status,
            headers: [...res.headers],
            body,
            log,
            out: s.rawBody ? out.length : out,
          }),
        );
      }
      const bytes = new TextEncoder().encode(results.join("\n"));
      const hash = await crypto.subtle.digest("SHA-256", bytes);
      const digest = [...new Uint8Array(hash)]
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      if (Deno.env.get("CHAR_DUMP")) {
        await Deno.writeTextFile(
          Deno.env.get("CHAR_DUMP")!,
          results.join("\n"),
        );
      }
      assertEquals(results.length, COUNT);
      assertEquals(digest, EXPECTED_DIGEST);
    } finally {
      globalThis.Date = saved.Date;
      globalThis.fetch = saved.fetch;
      globalThis.setTimeout = saved.setTimeout;
      (Deno as any).serve = saved.serve;
      for (const [k, v] of savedEnv) {
        if (v === undefined) {
          Deno.env.delete(k);
        } else {
          Deno.env.set(k, v);
        }
      }
    }
  },
);
