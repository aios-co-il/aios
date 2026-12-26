// Run all 287 task scenarios through the served handler with fixed clock and
// UUIDs, recording responses, outbound calls and logs. Recovery intentionally
// normalizes malformed checkpoint/tool entries and logs defaults; response
// bodies, routing and all other request fields retain their previous behavior.
// deno-lint-ignore-file no-explicit-any
import { assertEquals } from "jsr:@std/assert@1";
import {
  recordingFetch,
  type Scenario,
} from "./characterization-network.test-fixture.ts";
import { scenarios } from "./characterization.test-fixture.ts";

const EXPECTED_DIGEST =
  "fd4d030f062367e0a8abb490d0224d938459cfae9566b8e4daf9c89ed4cee556";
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
  name: "run-agent-task: checkpoint normalization keeps responses and routing pinned",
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
