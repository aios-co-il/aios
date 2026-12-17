// Digest computation for dispatch-meeting-bot characterization (isolated import graph).
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { NOW, scenario } from "./dmb-world.test-fixture.ts";

export const DMB_CHARACTERIZATION_ENV: Record<string, string> = {
  SUPABASE_URL: "http://supabase.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  SUPABASE_ANON_KEY: "anon-key",
};

export const DMB_CHARACTERIZATION_CLEARED = [
  "RECALL_API_KEY",
  "APP_URL",
  "RECALL_ZOOM_BOT_EMAIL",
  "RECALL_REGION",
] as const;

type Handler = (req: Request) => Promise<Response>;

async function servedHandler(): Promise<Handler> {
  const deno = Deno as unknown as { serve: unknown };
  const realServe = deno.serve;
  let handler: Handler | undefined;
  deno.serve = (h: Handler) => {
    handler = h;
    return {};
  };
  try {
    await import(`./index.ts?dmb=${Date.now()}`);
  } finally {
    deno.serve = realServe;
  }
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

function freeze(fixedNow: number): () => void {
  const RealDate = Date;
  class FixedDate extends RealDate {
    constructor(...args: Array<unknown>) {
      if (args.length === 0) {
        super(fixedNow);
      } else {
        super(...(args as [string]));
      }
    }
    static override now(): number {
      return fixedNow;
    }
  }
  globalThis.Date = FixedDate as DateConstructor;
  return () => {
    globalThis.Date = RealDate;
  };
}

async function run(handler: Handler, seed: number): Promise<string> {
  const { request, routes, env } = scenario(seed);
  for (const [k, v] of Object.entries(env)) {
    if (v === undefined) {
      Deno.env.delete(k);
    } else {
      Deno.env.set(k, v);
    }
  }
  const logs: Array<string> = [];
  const saved = [console.log, console.error, console.warn];
  console.log =
    console.error =
    console.warn =
      (...args: Array<unknown>) => {
        logs.push(
          args
            .map((a) => (a instanceof Error ? a.message : JSON.stringify(a)))
            .join(" "),
        );
      };
  const thaw = freeze(NOW);
  const network = recordNetwork(routes);
  const recorded = globalThis.fetch;
  const raw: Array<string> = [];
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    raw.push(
      `${req.method} ${req.url} ${req.body ? await req.clone().text() : ""}`,
    );
    return recorded(input, init);
  };
  try {
    const response = await handler(request);
    return JSON.stringify({
      status: response.status,
      headers: [...response.headers],
      body: await response.text(),
      reads: network.calls
        .filter((c) => c.method === "GET")
        .map((c) => JSON.stringify(c))
        .sort(),
      writes: network.calls.filter((c) => c.method !== "GET"),
      raw: raw.slice().sort(),
      writeOrder: raw.filter((line) => !line.startsWith("GET ")),
      logs: logs.slice().sort(),
    });
  } finally {
    globalThis.fetch = recorded;
    network.restore();
    thaw();
    [console.log, console.error, console.warn] = saved;
  }
}

/** Hashes every seeded handler scenario; safe to call from a dedicated worker. */
export async function dispatchMeetingBotDigest(runs: number): Promise<string> {
  const before = Object.fromEntries(
    [
      ...Object.keys(DMB_CHARACTERIZATION_ENV),
      ...DMB_CHARACTERIZATION_CLEARED,
    ].map((k) => [k, Deno.env.get(k)]),
  );
  for (const k of DMB_CHARACTERIZATION_CLEARED) {
    Deno.env.delete(k);
  }
  for (const [k, v] of Object.entries(DMB_CHARACTERIZATION_ENV)) {
    Deno.env.set(k, v);
  }
  try {
    const handler = await servedHandler();
    const traces: Array<string> = [];
    for (let seed = 0; seed < runs; seed++) {
      traces.push(await sha(await run(handler, seed)));
    }
    return await sha(traces.join("\n"));
  } finally {
    for (const [k, v] of Object.entries(before)) {
      if (v === undefined) {
        Deno.env.delete(k);
      } else {
        Deno.env.set(k, v);
      }
    }
  }
}
