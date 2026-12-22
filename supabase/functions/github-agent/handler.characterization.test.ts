// Characterization of github-agent: runs the scenarios of
// characterization.test-fixture.ts through the served handler (fixed clock and
// UUID, recording fake network) and pins a SHA-256 of every response and every
// outbound call. The digest was measured under Deno 2 on develop's handler
// before the split into topic files, and the split gives the same one.
// supabase-js@2 resolves to 2.120.0 there, as in CI.
// The caller check (caller-access.ts) then changed the answers on purpose:
// user calls no longer end in "user is not defined", users outside the
// tenant get 403, approve/reject/fix need the tenant's owner, and the
// approval reads are scoped to the tenant.
// AIO-107: updated after comparing all 4,873 scenarios; only 40 chat-support
// audit statuses change from pending_approval to success when approval is false.
// AIO-102: all 4,873 scenarios compared; only 36 invalid approved-fix cases
// gain the validation diagnostic. Responses and outbound calls are unchanged.
// deno-lint-ignore-file no-explicit-any
import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";
import {
  ENV_KEYS,
  recordingFetch,
  type Scenario,
} from "./characterization-network.test-fixture.ts";
import { scenarios } from "./characterization.test-fixture.ts";

const EXPECTED_DIGEST =
  "3151aee4c5752d0b8b334dcbc6c8dd385a1315b114b2214e6af8ce245126233e";
const FIXED = Date.parse("2026-12-11T10:00:00Z");
const BASE_ENV = ENV_KEYS;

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
  const headers: Record<string, string> = {};
  if (s.auth) {
    headers.Authorization = s.auth;
  }
  const url = "http://fn.test/functions/v1/github-agent";
  if (s.method) {
    return new Request(url, { method: s.method, headers });
  }
  const body = s.raw ?? JSON.stringify(s.body);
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
  "github-agent: responses and calls match the reviewed contract",
  async () => {
    using time = new FakeTime();
    void time;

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
        if (s.globalUser === undefined) {
          delete (globalThis as any).user;
        } else {
          (globalThis as any).user = s.globalUser;
        }
        results.push(await run(handler!, s, log));
      }
      const bytes = new TextEncoder().encode(results.join("\n"));
      const hash = await crypto.subtle.digest("SHA-256", bytes);
      const digest = [...new Uint8Array(hash)]
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      assertEquals(results.length, 4873);
      assertEquals(digest, EXPECTED_DIGEST);
    } finally {
      globalThis.Date = saved.Date;
      globalThis.fetch = saved.fetch;
      (Deno as any).serve = saved.serve;
      (crypto as any).randomUUID = saved.uuid;
      delete (globalThis as any).user;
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
