// Characterization of serpapi-search: runs 300 seeded scenarios of
// characterization.test-fixture.ts through the served handler (fixed clock,
// immediate rate-limit sleeps, recording fake network) and pins a SHA-256 of
// every response, every outbound call and every console line. The digest was
// taken from develop's index.ts before the split into topic files; a change
// in behaviour changes the digest.
// deno-lint-ignore-file no-explicit-any
import { assertEquals } from "jsr:@std/assert@1";
import {
  recordingFetch,
  type Scenario,
} from "./characterization-network.test-fixture.ts";
import { scenarios } from "./characterization.test-fixture.ts";

// Measured under Deno 2 on develop's pre-split index.ts (the CI runtime).
const EXPECTED_DIGEST =
  "1aec13eb306cc067b3297ec5758267b57f090245f7c2eb811d1cb8d392be876b";
const COUNT = 400;
const FIXED = Date.parse("2026-12-11T10:00:00Z");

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
  return new Request("http://fn.test/", {
    method: s.options ? "OPTIONS" : "POST",
    headers,
    body: s.options ? null : (s.rawBody ?? JSON.stringify(s.body ?? {})),
  });
}

Deno.test(
  "serpapi-search: responses and calls match the pre-split handler",
  async () => {
    const saved = {
      Date: globalThis.Date,
      fetch: globalThis.fetch,
      serve: Deno.serve,
      setTimeout: globalThis.setTimeout,
    };
    const savedEnv = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].map(
      (k) => [k, Deno.env.get(k)] as const,
    );
    const RealDate = saved.Date;
    let handler: ((req: Request) => Promise<Response>) | undefined;
    let current: Scenario | undefined;
    const log: Array<unknown> = [];
    try {
      Deno.env.set("SUPABASE_URL", "http://sb.test");
      Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "svc-key");
      (globalThis as any).Date = class extends RealDate {
        constructor(...a: Array<any>) {
          super(...((a.length ? a : [FIXED]) as [number]));
        }
        static override now() {
          return FIXED;
        }
      };
      (globalThis as any).setTimeout = (fn: any, ms?: number, ...a: any) =>
        saved.setTimeout(fn, (ms ?? 0) >= 1000 ? 0 : ms, ...a);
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
        results.push(
          JSON.stringify({
            name: s.name,
            status: res.status,
            headers: [...res.headers],
            body: await res.text(),
            log,
            out,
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
