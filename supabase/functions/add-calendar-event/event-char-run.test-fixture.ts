/** Runs the seeded calendar-event worlds through a served handler and hashes every response, network call and log line. */
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { type EventKind, world } from "./event-world.test-fixture.ts";

type Handler = (req: Request) => Promise<Response>;

const NOW = "2026-12-12T10:30:00Z";
const ENV: Record<string, string> = {
  SUPABASE_URL: "http://supabase.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  SUPABASE_ANON_KEY: "anon-key",
  GOOGLE_CLIENT_ID: "gid",
  GOOGLE_CLIENT_SECRET: "gsecret",
};

/** Sets the test environment every run starts from. */
export function setEventEnv(): void {
  for (const [key, value] of Object.entries(ENV)) {
    Deno.env.set(key, value);
  }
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

/** Freezes the clock for the run. */
function freeze(): () => void {
  const RealDate = Date;
  const fixed = RealDate.parse(NOW);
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

function show(args: Array<unknown>): string {
  return args
    .map((a) => (a instanceof Error ? a.message : JSON.stringify(a)))
    .join(" ");
}

async function run(handler: Handler, seed: number, kind: EventKind) {
  const w = world(seed, kind);
  const logs: Array<string> = [];
  const saved = [console.log, console.warn, console.error];
  console.log = (...a: Array<unknown>) => logs.push(`log ${show(a)}`);
  console.warn = (...a: Array<unknown>) => logs.push(`warn ${show(a)}`);
  console.error = (...a: Array<unknown>) => logs.push(`error ${show(a)}`);
  const thaw = freeze();
  const network = recordNetwork(w.routes);
  // The recorder masks timestamps; event times and token expiry are behaviour, so keep raw bodies too.
  const recorded = globalThis.fetch;
  const raw: Array<string> = [];
  globalThis.fetch = async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    const request = new Request(input, init);
    raw.push(request.body ? await request.clone().text() : "");
    return recorded(request);
  };
  if (w.unsetGoogle) {
    Deno.env.delete("GOOGLE_CLIENT_SECRET");
  }
  try {
    const headers: Record<string, string> = {};
    if (w.auth) {
      headers.Authorization = w.auth;
    }
    const response = await handler(
      new Request(`http://fn.test/${kind}-calendar-event`, {
        method: w.method,
        headers,
        body: w.method === "POST" ? w.rawBody : undefined,
      }),
    );
    return JSON.stringify({
      status: response.status,
      headers: [...response.headers],
      body: await response.text(),
      calls: network.calls,
      raw,
      logs,
    });
  } finally {
    globalThis.fetch = recorded;
    network.restore();
    setEventEnv();
    thaw();
    [console.log, console.warn, console.error] = saved;
  }
}

/** The digest of `runs` seeded worlds; CHAR_DUMP prints each trace. */
export async function eventDigest(
  handler: Handler,
  kind: EventKind,
  runs: number,
): Promise<string> {
  const traces: Array<string> = [];
  for (let i = 0; i < runs; i++) {
    const trace = await run(handler, i, kind);
    if (Deno.env.get("CHAR_DUMP")) {
      console.log(i, trace);
    }
    traces.push(await sha(trace));
  }
  return await sha(traces.join("\n"));
}
