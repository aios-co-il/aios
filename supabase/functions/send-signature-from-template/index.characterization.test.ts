// Characterization of send-signature-from-template's served handler: seeded
// callers, bodies and templates (template-send-scenarios.test-fixture.ts) at a
// frozen moment; every response, call and log line is hashed into one digest
// pinned on the handler before it was split.
import { assertEquals } from "jsr:@std/assert@1";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { world } from "./template-send-scenarios.test-fixture.ts";

const RUNS = Number(Deno.env.get("SIG_TPL_RUNS") ?? 1200);
const FROM = Number(Deno.env.get("SIG_TPL_FROM") ?? 0);
const DIGEST =
  "9d2e0dc27e6a4d6da867b370729822ebcc8b8a68432079742c8633b890c9b7a6";
const NOW = Date.parse("2026-12-12T10:00:00Z");
const ENV: Record<string, string> = {
  SUPABASE_URL: "https://supabase.test",
  SUPABASE_ANON_KEY: "anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  RESEND_API_KEY: "resend-key",
  RESEND_FROM_EMAIL: "sign@aios.test",
  RESEND_FROM_NAME: "AIOS",
};

type Handler = (req: Request) => Promise<Response>;

/** Imports index.ts with Deno.serve captured. */
async function servedHandler(): Promise<Handler> {
  const deno = Deno as unknown as { serve: unknown };
  const realServe = deno.serve;
  let handler: Handler | undefined;
  deno.serve = (h: Handler) => {
    handler = h;
    return {};
  };
  try {
    await import("./index.ts");
  } finally {
    deno.serve = realServe;
  }
  if (!handler) {
    throw new Error("index.ts did not call Deno.serve");
  }
  return handler;
}

/** Hex sha-256 of the text. */
async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Freezes Date at NOW; returns the undo. */
function freeze(): () => void {
  const RealDate = Date;
  class FixedDate extends RealDate {
    constructor(...args: Array<unknown>) {
      if (args.length === 0) {
        super(NOW);
      } else {
        super(...(args as [string]));
      }
    }
    static override now(): number {
      return NOW;
    }
  }
  globalThis.Date = FixedDate as DateConstructor;
  return () => {
    globalThis.Date = RealDate;
  };
}

/** One seeded request through the handler, as a JSON trace. */
async function run(handler: Handler, seed: number): Promise<string> {
  const w = world(seed);
  const logs: Array<string> = [];
  const saved = [console.error, console.warn, console.log] as const;
  function keep(...args: Array<unknown>): void {
    logs.push(
      args
        .map((a) => (a instanceof Error ? a.message : JSON.stringify(a)))
        .join(" "),
    );
  }
  console.error = keep;
  console.warn = keep;
  console.log = keep;
  if (!w.resendKey) {
    Deno.env.delete("RESEND_API_KEY");
  }
  let uuid = 0;
  const realUuid = crypto.randomUUID;
  crypto.randomUUID = () =>
    `00000000-0000-4000-8000-${String(++uuid).padStart(12, "0")}`;
  const thaw = freeze();
  const network = recordNetwork(w.routes);
  try {
    const response = await handler(w.request);
    return JSON.stringify({
      status: response.status,
      headers: [...response.headers],
      body: await response.text(),
      calls: network.calls,
      logs,
    });
  } finally {
    network.restore();
    thaw();
    crypto.randomUUID = realUuid;
    Deno.env.set("RESEND_API_KEY", ENV.RESEND_API_KEY);
    [console.error, console.warn, console.log] = saved;
  }
}

Deno.test("send-signature-from-template keeps its behaviour", async () => {
  const saved = Object.keys(ENV).map((k) => [k, Deno.env.get(k)] as const);
  for (const [k, v] of Object.entries(ENV)) {
    Deno.env.set(k, v);
  }
  try {
    const handler = await servedHandler();
    const traces: Array<string> = [];
    for (let i = FROM; i < FROM + RUNS; i++) {
      const trace = await run(handler, i);
      if (Deno.env.get("CHAR_DUMP")) {
        console.log(i, trace);
      }
      traces.push(await sha(trace));
    }
    const digest = await sha(traces.join("\n"));
    if (FROM === 0 && Deno.env.get("SIG_TPL_RUNS") === undefined) {
      assertEquals(digest, DIGEST);
    } else {
      console.log("digest", digest);
    }
  } finally {
    for (const [k, v] of saved) {
      if (v === undefined) {
        Deno.env.delete(k);
      } else {
        Deno.env.set(k, v);
      }
    }
  }
});
