// Characterization of ahrefs-auth: runs seeded scenarios of
// characterization-world.test-fixture.ts through the served handler (std
// serve on an in-memory listener, fixed clock, sync-ahrefs-data's recording
// fake network) and pins a SHA-256 of every response, outbound call and
// console line. The digest was taken on index.ts before the split into topic
// files; a change in behaviour changes the digest.
// deno-lint-ignore-file no-explicit-any
import { assertEquals } from "jsr:@std/assert@1";
import {
  inStableOrder,
  recordingFetch,
} from "../sync-ahrefs-data/characterization-network.test-fixture.ts";
import { stdServedHandler } from "../sync-ahrefs-data/std-serve.test-fixture.ts";
import {
  type AuthScenario,
  scenarios,
} from "./characterization-world.test-fixture.ts";

const EXPECTED_DIGEST =
  "6580f025d29ab7b05e1eb4742aa380f21607e9c4bfa4fea0859edf2460218b29";
const COUNT = Number(Deno.env.get("CHAR_COUNT") ?? 1000);
const FIXED = Date.parse("2026-12-11T10:00:00Z");
const ENV_KEYS = [
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_ANON_KEY",
  "AHREFS_API_KEY",
];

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
function requestOf(s: AuthScenario): Request {
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (s.auth) {
    headers.Authorization = s.auth;
  }
  const query = s.action === null ? "" : `?action=${s.action}`;
  return new Request(`http://fn.test/${query}`, {
    method: s.options ? "OPTIONS" : "POST",
    headers,
    body: s.options ? null : (s.rawBody ?? JSON.stringify(s.body ?? {})),
  });
}

/** Sets the scenario's env (null: unset). */
function applyEnv(env: Record<string, string | null>): void {
  for (const [k, v] of Object.entries(env)) {
    if (v === null) {
      Deno.env.delete(k);
    } else {
      Deno.env.set(k, v);
    }
  }
}

Deno.test(
  "ahrefs-auth: responses and calls match the pre-split handler",
  { sanitizeOps: false, sanitizeResources: false },
  async () => {
    const saved = { Date: globalThis.Date, fetch: globalThis.fetch };
    const savedEnv = Object.fromEntries(
      ENV_KEYS.map((k) => [k, Deno.env.get(k) ?? null]),
    );
    const RealDate = saved.Date;
    let current: AuthScenario | undefined;
    const log: Array<unknown> = [];
    (globalThis as any).Date = class extends RealDate {
      constructor(...a: Array<any>) {
        super(...((a.length ? a : [FIXED]) as [number]));
      }
      static override now() {
        return FIXED;
      }
    };
    globalThis.fetch = recordingFetch(() => current!, log);
    const served = await stdServedHandler(
      new URL("./index.ts", import.meta.url),
    );
    try {
      const results: Array<string> = [];
      for (const s of scenarios(COUNT)) {
        current = s;
        log.length = 0;
        applyEnv(s.env);
        const out: Array<string> = [];
        const restore = captureConsole(out);
        let res: Response;
        try {
          res = await served.send(requestOf(s));
        } finally {
          restore();
        }
        const { status, headers } = res;
        const body = await res.text();
        results.push(
          JSON.stringify({
            name: s.name,
            status,
            headers: [...headers],
            body,
            log: inStableOrder(log),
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
      served.restore();
      globalThis.Date = saved.Date;
      globalThis.fetch = saved.fetch;
      applyEnv(savedEnv);
    }
  },
);
