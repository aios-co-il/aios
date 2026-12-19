// Characterization of sync-manychat-subscribers: runs seeded scenarios of
// characterization.test-fixture.ts through the handler index.ts serves
// (fixed clock, recording fake network) and pins a SHA-256 of every
// response, outbound call and console line. The digest was taken from
// develop's index.ts before its split into topic files; a change in
// behaviour changes the digest. Re-pinned when the chat message and lead
// lookups were limited to the tenants in scope (responses unchanged; the
// REST calls gained a tenant_id filter).
// Re-pinned in AIO-90 when finite numeric provider phones/ids became text before matching.
// deno-lint-ignore-file no-explicit-any
import { assertEquals } from "jsr:@std/assert@1";
import {
  recordingFetch,
  type Scenario,
} from "./characterization-network.test-fixture.ts";
import { scenarios } from "./characterization.test-fixture.ts";

const EXPECTED_DIGEST =
  "2aafb7942414aa67c872d16e9d15482b502d1db36c4c60a703a58ab24da3d189";
const COUNT = Number(Deno.env.get("CHAR_COUNT") ?? 400);
const FIXED = Date.parse("2026-12-11T10:00:00Z");
const ENV: Record<string, string> = {
  SUPABASE_URL: "http://sb.test",
  SUPABASE_SERVICE_ROLE_KEY: "svc-key",
  SUPABASE_ANON_KEY: "anon-key",
};

/** Console lines as text, so they can be hashed; returns the restorer. */
function captureConsole(out: Array<string>): () => void {
  const orig = { error: console.error, log: console.log, warn: console.warn };
  function text(x: unknown): string {
    if (x instanceof Error) {
      return x.message;
    }
    return typeof x === "object" ? JSON.stringify(x) : String(x);
  }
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
  return new Request("http://fn.test/sync-manychat-subscribers", {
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
  "sync-manychat-subscribers: responses and calls match the pre-split handler",
  async () => {
    const saved = {
      Date: globalThis.Date,
      fetch: globalThis.fetch,
      serve: Deno.serve,
      setTimeout: globalThis.setTimeout,
    };
    const savedEnv = Object.keys(ENV).map((k) => [k, Deno.env.get(k)] as const);
    const RealDate = saved.Date;
    let handler: ((req: Request) => Promise<Response>) | undefined;
    let current: Scenario | undefined;
    const log: Array<unknown> = [];
    try {
      for (const [k, v] of Object.entries(ENV)) {
        Deno.env.set(k, v);
      }
      (globalThis as any).Date = class extends RealDate {
        constructor(...a: Array<any>) {
          super(...((a.length ? a : [FIXED]) as [number]));
        }
        static override now() {
          return FIXED;
        }
      };
      // supabase-js 2.1xx retries failed reads with back-off: no waiting here.
      (globalThis as any).setTimeout = (fn: () => void) =>
        saved.setTimeout(fn, 0);
      (Deno as any).serve = (h: any) => {
        handler = h;
        return {};
      };
      globalThis.fetch = recordingFetch(() => current as Scenario, log);
      await import("./index.ts");

      const results: Array<string> = [];
      for (const s of scenarios(COUNT)) {
        current = s;
        log.length = 0;
        const out: Array<string> = [];
        const restore = captureConsole(out);
        let res: Response;
        try {
          res = await (handler as (req: Request) => Promise<Response>)(
            requestOf(s),
          );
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
      const dump = Deno.env.get("CHAR_DUMP");
      if (dump) {
        await Deno.writeTextFile(dump, results.join("\n"));
      }
      assertEquals(results.length, COUNT);
      if (COUNT === 400) {
        assertEquals(await sha256(results.join("\n")), EXPECTED_DIGEST);
      }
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
