// Characterization of carmen-health-probe: runs the 65 scenarios of
// characterization.test-fixture.ts through the served handler (service-role
// caller, fixed clock, recording fake network) and pins a SHA-256 of every
// response and every outbound call. The digest was taken from the handler
// before the split into probes/ (develop's index.ts) and the split gives the
// same one; a change in behaviour changes the digest. Re-measured 2026-12-13
// for one health digest per recipient (all digests built, then sent).
// deno-lint-ignore-file no-explicit-any
import { assertEquals } from "jsr:@std/assert@1";
import {
  ENV_KEYS,
  recordingFetch,
  type Scenario,
} from "./characterization-network.test-fixture.ts";
import { scenarios } from "./characterization.test-fixture.ts";

// Measured under Deno 2 (CI runtime). Re-pinned after wa-gateway line probe selects id
// and records gateway_url refused rows (release-freeze WA host allowlist fix).
// Re-pinned 2026-12-28 for the line probe reading the line's own status instead of HTTP 200.
// Re-pinned 2026-12-28 for the added read of failed recurring agent tasks.
// Re-pinned 2026-12-30: one credit alert, only when no AI provider answers; Claude always checked.
// Re-pinned 2026-12-30: the last chain link reads the OpenAI secret per call, so it is tried here too.
// Re-pinned 2027-01-01: the budget guard reads the settings of AIOS's own org only.
const EXPECTED_DIGEST =
  "538789466f97d2a12de80d5b11aff304306f1406d5d4f817707029a0dc6f0358";
const FIXED = Date.parse("2026-12-11T10:00:00Z");

Deno.test(
  "carmen-health-probe: responses and calls match the pre-split handler",
  async () => {
    const saved = {
      Date: globalThis.Date,
      fetch: globalThis.fetch,
      serve: Deno.serve,
      now: performance.now,
    };
    const savedEnv = Object.fromEntries(
      [...ENV_KEYS, "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].map((k) => [
        k,
        Deno.env.get(k),
      ]),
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
      performance.now = () => 1000;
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
        const errs: Array<string> = [];
        const orig = {
          error: console.error,
          log: console.log,
          warn: console.warn,
        };
        console.error =
          console.log =
          console.warn =
            (...a: Array<unknown>) =>
              errs.push(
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
        let res: Response;
        try {
          res = await handler!(
            new Request("http://fn.test/", {
              method: s.options ? "OPTIONS" : "POST",
              headers: { Authorization: "Bearer svc-key" },
            }),
          );
        } finally {
          Object.assign(console, orig);
        }
        results.push(
          JSON.stringify({
            name: s.name,
            status: res.status,
            headers: [...res.headers],
            body: await res.text(),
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
      assertEquals(results.length, 65);
      assertEquals(digest, EXPECTED_DIGEST);
    } finally {
      globalThis.Date = saved.Date;
      globalThis.fetch = saved.fetch;
      (Deno as any).serve = saved.serve;
      performance.now = saved.now;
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
