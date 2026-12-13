// Characterization of sync-tasks-to-calendar: seeded callers, calendar tokens,
// profiles, tasks and Google answers (sync-scenarios.test-fixture.ts) at a
// fixed moment go through std's real serve loop; every response, database,
// OAuth and Calendar call and log line is hashed into one digest pinned on the
// handler before it was split.
import { assertEquals } from "jsr:@std/assert@1";
import { stdServedHandler } from "../create-org-for-client/std-served-handler.test-fixture.ts";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { scenario } from "./sync-scenarios.test-fixture.ts";

const RUNS = Number(Deno.env.get("SYNCCAL_RUNS") ?? 2400);
const FROM = Number(Deno.env.get("SYNCCAL_FROM") ?? 0);
const DIGEST =
  "6eaa14eeadf166ef9678fb3294f18bbed4c5190888d87aded1bddc0383460b04";
const NOW = Date.parse("2026-12-12T10:00:00Z");
const ENV: Record<string, string> = {
  SUPABASE_URL: "http://supabase.test",
  SUPABASE_ANON_KEY: "anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  GOOGLE_CLIENT_ID: "gid",
  GOOGLE_CLIENT_SECRET: "gsecret",
};

type Handler = (req: Request) => Promise<Response>;

async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Freezes the clock and makes the 100ms pause between tasks immediate, logging it. */
function freeze(logs: Array<string>): () => void {
  const RealDate = Date;
  const realTimeout = globalThis.setTimeout;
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
  globalThis.setTimeout = ((fn: () => void, ms?: number) => {
    if (ms === 100) {
      logs.push("pause 100");
      return realTimeout(fn, 0);
    }
    return realTimeout(fn, ms);
  }) as typeof setTimeout;
  return () => {
    globalThis.Date = RealDate;
    globalThis.setTimeout = realTimeout;
  };
}

async function run(handler: Handler, seed: number): Promise<string> {
  const { authorization, env, routes } = scenario(seed);
  if (env.clientId) {
    Deno.env.set("GOOGLE_CLIENT_ID", ENV.GOOGLE_CLIENT_ID);
  } else {
    Deno.env.delete("GOOGLE_CLIENT_ID");
  }
  const logs: Array<string> = [];
  const savedError = console.error;
  console.error = (...args: Array<unknown>) => {
    logs.push(
      args
        .map((a) => (a instanceof Error ? a.message : JSON.stringify(a)))
        .join(" "),
    );
  };
  const thaw = freeze(logs);
  const network = recordNetwork(routes);
  // The recorder masks timestamps; event times are behaviour, so keep raw bodies too.
  const recorded = globalThis.fetch;
  const raw: Array<string> = [];
  globalThis.fetch = async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    const request = new Request(input, init);
    raw.push(
      `${request.method} ${request.url} ${request.body ? await request.clone().text() : ""}`,
    );
    return recorded(input, init);
  };
  try {
    const method = seed % 9 === 0 ? "OPTIONS" : "POST";
    const response = await handler(
      new Request("http://fn.test/sync-tasks-to-calendar", {
        method,
        headers: authorization ? { Authorization: authorization } : {},
      }),
    );
    return JSON.stringify({
      status: response.status,
      headers: [...response.headers].filter(([k]) => k !== "date"),
      body: await response.text(),
      calls: network.calls,
      raw,
      logs,
    });
  } finally {
    globalThis.fetch = recorded;
    network.restore();
    thaw();
    console.error = savedError;
  }
}

Deno.test({
  name: "sync-tasks-to-calendar keeps its behaviour",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const saved = Object.fromEntries(
      Object.keys(ENV).map((k) => [k, Deno.env.get(k)]),
    );
    for (const [k, v] of Object.entries(ENV)) {
      Deno.env.set(k, v);
    }
    try {
      const handler = await stdServedHandler(() => import("./index.ts"));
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
      if (FROM === 0 && Deno.env.get("SYNCCAL_RUNS") === undefined && utc) {
        assertEquals(digest, DIGEST);
      } else {
        console.log("digest", digest);
      }
    } finally {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) {
          Deno.env.delete(k);
        } else {
          Deno.env.set(k, v);
        }
      }
    }
  },
});
