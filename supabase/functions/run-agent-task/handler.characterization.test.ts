// Characterization of run-agent-task: runs the 287 scenarios of
// characterization.test-fixture.ts through the served handler (fixed clock and
// uuids, recording fake network) and pins a SHA-256 of every response and every
// outbound call. The digest was taken from the handler before the split into
// steps/ (develop's index.ts) and the split gives the same one; a change in
// behaviour changes the digest.
// deno-lint-ignore-file no-explicit-any
import { assertEquals } from "jsr:@std/assert@1";
import {
  recordingFetch,
  type Scenario,
} from "./characterization-network.test-fixture.ts";
import { scenarios } from "./characterization.test-fixture.ts";

// Re-measured 2026-12-17: wa_flow JSON logging in Carmen send path.
const EXPECTED_DIGEST =
  "9f84ab8f132a5228440ec4a63c3317fb5682f558826a0f0fffdff7573120493a";
const FIXED = Date.parse("2026-12-11T10:00:00Z");
const ENV = {
  SUPABASE_URL: "http://sb.test",
  SUPABASE_SERVICE_ROLE_KEY: "svc-key",
  SUPABASE_ANON_KEY: "anon",
};

function format(a: Array<unknown>): string {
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

Deno.test({
  name: "run-agent-task: responses and calls match the pre-split handler",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const saved = {
      Date: globalThis.Date,
      fetch: globalThis.fetch,
      serve: Deno.serve,
      uuid: crypto.randomUUID,
    };
    const savedEnv = Object.fromEntries(
      Object.keys(ENV).map((k) => [k, Deno.env.get(k)]),
    );
    const RealDate = saved.Date;
    let handler: ((req: Request) => Promise<Response>) | undefined;
    let current: Scenario | undefined;
    let uuidN = 0;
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
      (crypto as any).randomUUID = () =>
        `00000000-0000-4000-8000-${String(++uuidN).padStart(12, "0")}`;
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
        uuidN = 0;
        const headers: Record<string, string> = {
          "content-type": "application/json",
        };
        if (!s.noAuth) {
          headers.Authorization = `Bearer ${s.user ? "jwt" : "svc-key"}`;
        }
        const body =
          s.rawBody ?? JSON.stringify(s.body ?? { task_id: "task1" });
        const errs: Array<string> = [];
        const orig = {
          error: console.error,
          log: console.log,
          warn: console.warn,
        };
        console.error =
          console.log =
          console.warn =
            (...a: Array<unknown>) => errs.push(format(a));
        let res: Response;
        try {
          res = await handler!(
            new Request(
              "http://fn.test/",
              s.options
                ? { method: "OPTIONS" }
                : { method: "POST", headers, body },
            ),
          );
        } finally {
          Object.assign(console, orig);
        }
        const text = await res.text();
        results.push(
          JSON.stringify({
            name: s.name,
            status: res.status,
            headers: [...res.headers],
            body: text,
            log,
            errs,
          }),
        );
      }
      const hash = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(results.join("\n")),
      );
      const digest = [...new Uint8Array(hash)]
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      assertEquals(results.length, 287);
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
});
