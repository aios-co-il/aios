// Characterization of collaboration-mcp: runs the scenarios of
// characterization.test-fixture.ts through the served handler (fixed clock and
// UUID, recording fake network) and pins a SHA-256 of every response and every
// outbound call. The digest was measured under Deno 2 on develop's handler
// before the split into topic files, and the split gives the same one.
// deno-lint-ignore-file no-explicit-any
import { assertEquals } from "jsr:@std/assert@1";
import {
  ENV_KEYS,
  recordingFetch,
  type Scenario,
} from "./characterization-network.test-fixture.ts";
import { scenarios } from "./characterization.test-fixture.ts";

const EXPECTED_DIGEST =
  "fc043a29144a879713da430ecaf63646470884a1ea2836a52b0726b42f2b2018";
const FIXED = Date.parse("2026-12-11T10:00:00Z");
const BASE_ENV = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", ...ENV_KEYS];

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
  const headers: Record<string, string> = { ...(s.headers ?? {}) };
  if (s.bearer !== null && s.bearer !== undefined) {
    headers.Authorization = `Bearer ${s.bearer}`;
  }
  const url = `http://fn.test/functions/v1/collaboration-mcp${s.path ?? ""}`;
  if (s.method) {
    return new Request(url, { method: s.method, headers });
  }
  const body = s.raw ?? JSON.stringify(s.rpc);
  return new Request(url, { method: "POST", headers, body });
}

async function run(
  handler: (req: Request) => Promise<Response>,
  s: Scenario,
  log: Array<unknown>,
): Promise<string> {
  const errs: Array<string> = [];
  const orig = { error: console.error, log: console.log, warn: console.warn };
  console.error =
    console.log =
    console.warn =
      (...a: Array<unknown>) => errs.push(text(a));
  try {
    const res = await handler(request(s));
    const body = await res.text();
    const headers = [...res.headers];
    return JSON.stringify({ status: res.status, headers, body, log, errs });
  } catch (e) {
    return JSON.stringify({ thrown: text([e]), log, errs });
  } finally {
    Object.assign(console, orig);
  }
}

Deno.test(
  "collaboration-mcp: responses and calls match the pre-split handler",
  async () => {
    const saved = {
      Date: globalThis.Date,
      fetch: globalThis.fetch,
      serve: Deno.serve,
      uuid: crypto.randomUUID,
    };
    const savedEnv = Object.fromEntries(
      BASE_ENV.map((k) => [k, Deno.env.get(k)]),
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
      (crypto as any).randomUUID = () => "00000000-0000-4000-8000-000000000000";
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
        for (const k of ENV_KEYS) {
          Deno.env.delete(k);
        }
        for (const [k, v] of Object.entries(s.env)) {
          Deno.env.set(k, v);
        }
        results.push(await run(handler!, s, log));
      }
      const bytes = new TextEncoder().encode(results.join("\n"));
      const hash = await crypto.subtle.digest("SHA-256", bytes);
      const digest = [...new Uint8Array(hash)]
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      assertEquals(results.length, 828);
      assertEquals(digest, EXPECTED_DIGEST);
    } finally {
      globalThis.Date = saved.Date;
      globalThis.fetch = saved.fetch;
      (Deno as any).serve = saved.serve;
      (crypto as any).randomUUID = saved.uuid;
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
