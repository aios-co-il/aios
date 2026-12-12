// Characterization of check-meeting-reminders: seeded leads, integrations and
// replies (reminder-scenarios.test-fixture.ts) at fixed moments go through the
// served handler; every response, database/API call and log line is hashed
// into one digest pinned on the handler before it was split.
import { assertEquals } from "jsr:@std/assert@1";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { scenario } from "./reminder-scenarios.test-fixture.ts";

const RUNS = Number(Deno.env.get("REMINDERS_RUNS") ?? 600);
const FROM = Number(Deno.env.get("REMINDERS_FROM") ?? 0);
const DIGEST =
  "977e31a0c7a6df02ebd276da16225732911afbf48dbf1afc0ce02b47efc9aa86";

type Handler = (req: Request) => Promise<Response>;

async function servedHandler(): Promise<Handler> {
  const deno = Deno as unknown as { serve: unknown };
  const realServe = deno.serve;
  let handler: Handler | undefined;
  deno.serve = (h: Handler) => {
    handler = h;
    return {};
  };
  Deno.env.set("SUPABASE_URL", "http://supabase.test");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  await import("./index.ts");
  deno.serve = realServe;
  if (!handler) {
    throw new Error("index.ts did not call Deno.serve");
  }
  return handler;
}

async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Freezes the clock at `iso` for the run. */
function freeze(iso: string): () => void {
  const RealDate = Date;
  const fixed = RealDate.parse(iso);
  class FixedDate extends RealDate {
    constructor(...args: Array<unknown>) {
      if (args.length === 0) {
        super(fixed);
      } else {
        super(...(args as [string]));
      }
    }
    static override now(): number {
      return fixed;
    }
  }
  globalThis.Date = FixedDate as DateConstructor;
  return () => {
    globalThis.Date = RealDate;
  };
}

/** The two integration reads run in parallel; their order depends on supabase-js, not on this function. */
function canonical<T>(list: Array<T>, url: (item: T) => string): Array<T> {
  const out = [...list];
  for (let i = 1; i < out.length; i++) {
    if (
      url(out[i]).includes("/integration_tenant_access?") &&
      url(out[i - 1]).includes("/tenant_integrations?") &&
      url(out[i - 1]).includes("tenant_id=eq.")
    ) {
      [out[i - 1], out[i]] = [out[i], out[i - 1]];
    }
  }
  return out;
}

async function run(handler: Handler, seed: number): Promise<string> {
  const { now, routes } = scenario(seed);
  const logs: Array<string> = [];
  const savedError = console.error;
  console.error = (...args: Array<unknown>) => {
    logs.push(
      args
        .map((a) => (a instanceof Error ? a.message : JSON.stringify(a)))
        .join(" "),
    );
  };
  const thaw = freeze(now);
  const network = recordNetwork(routes);
  // The recorder masks timestamps; the query's day window is behaviour, so keep the raw URLs too.
  const recorded = globalThis.fetch;
  const urls: Array<string> = [];
  globalThis.fetch = (input: string | URL | Request, init?: RequestInit) => {
    urls.push(decodeURIComponent(new Request(input, init).url));
    return recorded(input, init);
  };
  if (seed % 11 === 3) {
    Deno.env.delete("SUPABASE_URL");
  }
  try {
    const method = seed % 7 === 0 ? "OPTIONS" : "POST";
    const response = await handler(
      new Request("http://fn.test/check-meeting-reminders", {
        method,
        headers: { Authorization: "Bearer service-key" },
      }),
    );
    return JSON.stringify({
      now,
      status: response.status,
      headers: [...response.headers],
      body: await response.text(),
      calls: canonical(network.calls, (c) => c.url),
      urls: canonical(urls, (u) => u),
      logs,
    });
  } finally {
    globalThis.fetch = recorded;
    network.restore();
    Deno.env.set("SUPABASE_URL", "http://supabase.test");
    thaw();
    console.error = savedError;
  }
}

Deno.test("check-meeting-reminders keeps its behaviour", async () => {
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
  const utc = new Date().getTimezoneOffset() === 0;
  if (FROM === 0 && Deno.env.get("REMINDERS_RUNS") === undefined && utc) {
    assertEquals(digest, DIGEST);
  } else {
    console.log("digest", digest);
  }
});
