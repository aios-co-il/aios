// Characterization of carmen-fb-tools: runs the scenarios of
// characterization.test-fixture.ts through the served handler (fixed clock,
// recording fake Meta Graph and Supabase) and pins a SHA-256 of every
// response and every outbound call. The digest was measured under Deno 2 on
// develop's handler before the split into one file per Meta action.
// deno-lint-ignore-file no-explicit-any
import { assertEquals } from "jsr:@std/assert@1";
import {
  recordingFetch,
  type Scenario,
} from "./characterization-network.test-fixture.ts";
import { scenarios } from "./characterization.test-fixture.ts";

const EXPECTED_DIGEST =
  "6623bcb83b420d494d3a5eba88632d302423b6139532f746fbf238244de27b41";
const FIXED = Date.parse("2026-12-11T10:00:00Z");
const ENV = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"];

function text(a: Array<unknown>): string {
  return a
    .map((x) =>
      x instanceof Error
        ? x.message
        : typeof x === "object"
          ? JSON.stringify(x)
          : String(x),
    )
    .join(" ");
}

function request(s: Scenario): Request {
  if (s.options) {
    return new Request("http://fn.test/", { method: "OPTIONS" });
  }
  const headers: Record<string, string> = s.noAuth
    ? {}
    : { Authorization: "Bearer svc-key" };
  const body = s.raw ?? JSON.stringify(s.body);
  return new Request("http://fn.test/", { method: "POST", headers, body });
}

Deno.test(
  "carmen-fb-tools: responses and calls match the pre-split handler",
  async () => {
    const saved = {
      Date: globalThis.Date,
      fetch: globalThis.fetch,
      serve: Deno.serve,
    };
    const savedEnv = Object.fromEntries(ENV.map((k) => [k, Deno.env.get(k)]));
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
      (Deno as any).serve = (h: any) => {
        handler = h;
        return {};
      };
      globalThis.fetch = recordingFetch(() => current!, log);
      await import("./index.ts");

      const results: Array<string> = [];
      for (const s of scenarios()) {
        current = s;
        log.length = 0;
        const errs: Array<string> = [];
        const orig = {
          error: console.error,
          log: console.log,
          warn: console.warn,
        };
        console.error =
          console.log =
          console.warn =
            (...a: Array<unknown>) => errs.push(text(a));
        let res: Response;
        try {
          res = await handler!(request(s));
        } finally {
          Object.assign(console, orig);
        }
        const body = await res.text();
        results.push(
          JSON.stringify({
            status: res.status,
            headers: [...res.headers],
            body,
            log,
            errs,
          }),
        );
      }
      const bytes = new TextEncoder().encode(results.join("\n"));
      const hash = await crypto.subtle.digest("SHA-256", bytes);
      const digest = [...new Uint8Array(hash)]
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      assertEquals(results.length, 1408);
      assertEquals(digest, EXPECTED_DIGEST);
    } finally {
      globalThis.Date = saved.Date;
      globalThis.fetch = saved.fetch;
      (Deno as any).serve = saved.serve;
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
