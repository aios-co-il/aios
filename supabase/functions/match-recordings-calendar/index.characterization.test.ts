// Characterization of match-recordings-calendar: seeded callers, bodies,
// recordings, calendar tokens and Google answers (match-scenarios.test-fixture.ts)
// go through the served handler; every response, network call and log line is
// hashed into one digest pinned on the handler before it was split.
import { assertEquals } from "jsr:@std/assert@1";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { scenario } from "./match-scenarios.test-fixture.ts";

const RUNS = Number(Deno.env.get("MATCH_RUNS") ?? 600);
const DIGEST =
  "e6381ed42e6396ba44d6a9bd6a099d5cc1dca418bdf052b0fd5167756f2b6739";

type Handler = (req: Request) => Promise<Response>;

const ENV: Record<string, string> = {
  SUPABASE_URL: "http://supabase.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  SUPABASE_ANON_KEY: "anon-key",
  GOOGLE_CLIENT_ID: "gid",
  GOOGLE_CLIENT_SECRET: "gsecret",
};

async function servedHandler(): Promise<Handler> {
  const deno = Deno as unknown as { serve: unknown };
  const realServe = deno.serve;
  let handler: Handler | undefined;
  deno.serve = (h: Handler) => {
    handler = h;
    return {};
  };
  for (const [k, v] of Object.entries(ENV)) {
    Deno.env.set(k, v);
  }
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

const PARALLEL =
  /\/rest\/v1\/(clients|campaigners|tenant_users)\?select=(id|user_id)/;

/** The context's clients read runs beside the token reads; their order depends on supabase-js, not on this function. */
function canonical<T>(list: Array<T>, url: (item: T) => string): Array<T> {
  const out: Array<T> = [];
  let run: Array<T> = [];
  function flush(): void {
    out.push(...run.sort((a, b) => url(a).localeCompare(url(b))));
    run = [];
  }
  for (const item of list) {
    if (PARALLEL.test(url(item))) {
      run.push(item);
    } else {
      flush();
      out.push(item);
    }
  }
  flush();
  return out;
}

function text(args: Array<unknown>): string {
  return args
    .map((a) => (a instanceof Error ? a.message : JSON.stringify(a)))
    .join(" ");
}

async function run(handler: Handler, seed: number): Promise<string> {
  const s = scenario(seed);
  const logs: Array<string> = [];
  const saved = [console.log, console.warn, console.error];
  console.log = (...a: Array<unknown>) => logs.push(`log ${text(a)}`);
  console.warn = (...a: Array<unknown>) => logs.push(`warn ${text(a)}`);
  console.error = (...a: Array<unknown>) => logs.push(`error ${text(a)}`);
  const thaw = freeze(s.now);
  const network = recordNetwork(s.routes);
  // The recorder masks timestamps; the query windows are behaviour, so keep the raw URLs too.
  const recorded = globalThis.fetch;
  const urls: Array<string> = [];
  globalThis.fetch = (input: string | URL | Request, init?: RequestInit) => {
    urls.push(decodeURIComponent(new Request(input, init).url));
    return recorded(input, init);
  };
  if (s.unsetGoogle) {
    Deno.env.delete("GOOGLE_CLIENT_SECRET");
  }
  if (seed % 17 === 4) {
    Deno.env.delete("SUPABASE_URL");
  }
  try {
    const headers: Record<string, string> = {};
    if (s.auth) {
      headers.Authorization = s.auth;
    }
    const hasBody = s.method === "POST";
    const response = await handler(
      new Request("http://fn.test/match-recordings-calendar", {
        method: s.method,
        headers,
        body: hasBody
          ? seed % 13 === 5
            ? "not json"
            : JSON.stringify(s.body)
          : undefined,
      }),
    );
    return JSON.stringify({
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
    for (const [k, v] of Object.entries(ENV)) {
      Deno.env.set(k, v);
    }
    thaw();
    [console.log, console.warn, console.error] = saved;
  }
}

Deno.test("match-recordings-calendar keeps its behaviour", async () => {
  const handler = await servedHandler();
  const traces: Array<string> = [];
  for (let i = 0; i < RUNS; i++) {
    const trace = await run(handler, i);
    if (Deno.env.get("CHAR_DUMP")) {
      console.log(i, trace);
    }
    traces.push(await sha(trace));
  }
  const digest = await sha(traces.join("\n"));
  if (Deno.env.get("MATCH_RUNS") === undefined) {
    assertEquals(digest, DIGEST);
  } else {
    console.log("digest", digest);
  }
});
