// Characterization of scheduled-report-worker: seeded worlds (due schedules,
// shares, report lines, outside answers) go through the served handler with
// a fixed clock and ids, and the digest of every response, outbound call and
// console line is pinned on index.ts before the split, and recaptured when a
// Manus line's report first queues its picture (report_shot): only the 26
// seeds that send from a Manus line changed, by that insert and its warning.
// deno-lint-ignore-file no-explicit-any
/* eslint-disable @typescript-eslint/no-explicit-any, func-style */
import { assertEquals } from "jsr:@std/assert@1";
import { recordingFetch } from "./characterization-network.test-fixture.ts";
import {
  type WorkerWorld,
  workerWorld,
} from "./characterization-world.test-fixture.ts";

const COUNT = Number(Deno.env.get("CHAR_COUNT") ?? 1000);
// Re-taken when the worker stopped accepting REPORT_WORKER_SECRET (the gateway
// now verifies a service_role JWT): only the "Bearer worker" worlds changed, to 401.
const DIGEST =
  "a792868d81cb1865f0651eaa599dfbc10bb326016642e2610493f4f8674aa5bb";
const FIXED = Date.parse("2026-12-12T06:00:00Z");

type Handler = (req: Request) => Promise<Response>;
const denoServe = Deno as unknown as { serve: unknown };
const realServe = denoServe.serve;
let handler: Handler | undefined;
denoServe.serve = (h: Handler) => {
  handler = h;
  return {};
};
Deno.env.set("SUPABASE_URL", "http://sb.test");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "svc");
await import("./index.ts");
denoServe.serve = realServe;

/** Sets the world's env (null: unset). */
function applyEnv(env: Record<string, string | null>): void {
  for (const [k, v] of Object.entries(env)) {
    if (v === null) {
      Deno.env.delete(k);
    } else {
      Deno.env.set(k, v);
    }
  }
}

/** Console lines as text; returns the restorer. */
function captureConsole(out: Array<string>): () => void {
  const orig = { error: console.error, log: console.log, warn: console.warn };
  const text = (x: unknown) =>
    x instanceof Error
      ? `Error: ${x.message}`
      : typeof x === "object"
        ? JSON.stringify(x)
        : String(x);
  console.error =
    console.log =
    console.warn =
      (...a: Array<unknown>) => out.push(a.map(text).join(" "));
  return () => Object.assign(console, orig);
}

/** One seed: response, calls and console lines as one line. */
async function runSeed(
  seed: number,
  log: Array<unknown>,
  set: (w: WorkerWorld) => void,
) {
  const world = workerWorld(seed);
  set(world);
  log.length = 0;
  applyEnv(world.env);
  let uuid = 0;
  const realUuid = crypto.randomUUID;
  crypto.randomUUID = () =>
    `0000000${uuid++}-0000-4000-8000-000000000000` as any;
  const out: Array<string> = [];
  const restore = captureConsole(out);
  try {
    const headers: Record<string, string> = {};
    if (world.auth) {
      headers.Authorization = world.auth;
    }
    const res = await handler!(
      new Request("http://fn.test/", { method: "POST", headers }),
    );
    const body = await res.text();
    return JSON.stringify({ seed, status: res.status, body, log, out });
  } finally {
    restore();
    crypto.randomUUID = realUuid;
  }
}

Deno.test(
  "scheduled-report-worker answers seeded worlds as before",
  { sanitizeOps: false, sanitizeResources: false },
  async () => {
    const RealDate = globalThis.Date;
    const realFetch = globalThis.fetch;
    (globalThis as any).Date = class extends RealDate {
      constructor(...a: Array<any>) {
        super(...((a.length ? a : [FIXED]) as [number]));
      }
      static override now() {
        return FIXED;
      }
    };
    let current: WorkerWorld | undefined;
    const log: Array<unknown> = [];
    globalThis.fetch = recordingFetch(() => current!, log);
    try {
      const lines: Array<string> = [];
      for (let seed = 1; seed <= COUNT; seed++) {
        lines.push(await runSeed(seed, log, (w) => (current = w)));
      }
      const dump = Deno.env.get("CHAR_DUMP");
      if (dump) {
        Deno.writeTextFileSync(dump, lines.join("\n"));
      }
      const bytes = new TextEncoder().encode(lines.join("\n"));
      const hash = await crypto.subtle.digest("SHA-256", bytes);
      const hex = [...new Uint8Array(hash)]
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      assertEquals(hex, DIGEST);
    } finally {
      globalThis.Date = RealDate;
      globalThis.fetch = realFetch;
    }
  },
);
